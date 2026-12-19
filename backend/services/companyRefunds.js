const mongoose = require('mongoose');
const { Refund, Delivery, states } = require('../models/CompanyRefund');
const { Order } = require('../models/CompanyOrder');
const Subscription = require('../models/SchoolSubscription');
const { Receipt } = require('./companyBilling');
const { wrap, reject, text } = require('./companyAccess');
const provider = require('./companyRefundProvider');

const open = ['requested', 'submitting', 'unknown', 'pending'];
const final = ['processed', 'failed', 'withdrawn'];
const record = (item, status, source, actor) => {
  item.status = status;
  item.history.push({ status, source, actor });
};
function id(value) {
  if (!mongoose.isObjectIdOrHexString(value)) reject(400, 'Invalid record ID.');
  return value;
}
async function original(orderId, tx) {
  const order = await Order.findById(id(orderId)).session(tx);
  if (!order) reject(404, 'Payment order not found.');
  if (order.status !== 'paid' || order.issue || !order.invoice || !/^pay_[A-Za-z0-9]+$/.test(order.payment)) {
    reject(409, 'Choose a paid order without unresolved payment issues.');
  }
  const ref = order.payment.toUpperCase();
  const receipt = await Receipt.findOne({ _id: ref, school: order.school, method: 'razorpay',
    amountPaise: order.amountPaise }).session(tx);
  const sub = receipt && await Subscription.findOne({ _id: order.subscription, school: order.school,
    invoices: { $elemMatch: { _id: receipt.invoice, invoiceNumber: order.invoice, paymentMethod: 'razorpay',
      paymentReference: ref, currency: 'INR', status: 'paid', amount: order.amountPaise / 100 } }
  }).select('_id').session(tx);
  if (!sub) reject(409, 'Reconcile the original receipt and invoice first.');
  return order;
}

async function balance(order, tx) {
  const items = await Refund.find({ order: order._id, status: { $in: [...open, 'processed'] } })
    .select('status amountPaise').session(tx).lean();
  const sum = rows => rows.reduce((total, item) => total + item.amountPaise, 0);
  const active = items.filter(item => open.includes(item.status));
  const reserved = sum(active);
  const processed = sum(items) - reserved;
  return { reserved, processed, remaining: order.amountPaise - processed - reserved };
}
function sameOrder(item, order) {
  return String(order._id) === String(item.order) && order.invoice === item.invoice &&
    order.payment === item.payment && String(order.school) === String(item.school);
}
function compatible(item, requestId, actor, order, reason, amountPaise) {
  if (item.requestId !== requestId || String(item.requester) !== String(actor) || !sameOrder(item, order) ||
    item.amountPaise !== amountPaise || item.reason !== reason) reject(409, 'The request key has already been used.');
}

const create = wrap(async (req, res) => {
  const actor = req.user._id;
  const { requestId, amountPaise } = req.body;
  const reason = text(req.body.reason, 360, 'a refund reason');
  if (typeof requestId !== 'string' || !/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(requestId) ||
      !Number.isSafeInteger(amountPaise) || amountPaise < 1) reject(400, 'Check the amount in paise and request key.');
  let item, replay;
  await mongoose.connection.transaction(async tx => {
    const order = await original(req.params.order, tx);
    if (req.body.invoice !== order.invoice) reject(409, 'Review the invoice before requesting a refund.');
    // Serialize reservations for this order, including concurrent partial requests.
    // The payment amount and its ledger timestamp must remain unchanged.
    await Order.updateOne({ _id: order._id }, { $inc: { __v: 1 } }, { session: tx, timestamps: false });
    item = await Refund.findOne({ requestId }).session(tx);
    replay = !!item;
    if (item) return compatible(item, requestId, actor, order, reason, amountPaise);
    const funds = await balance(order, tx);
    if (funds.reserved) reject(409, 'Resolve the open refund before another request.');
    if (amountPaise > funds.remaining) reject(409, 'Amount exceeds the remaining payment.');
    item = new Refund({ requestId, requester: actor, order: order._id, school: order.school, invoice: order.invoice,
      payment: order.payment, amountPaise, reason });
    record(item, 'requested', 'request', actor);
    await item.save({ session: tx });
  });
  res.status(replay ? 200 : 201).json({ success: true, replay, id: item._id });
});

const list = wrap(async (req, res) => {
  const { school, order, status } = req.query;
  const page = Number(req.query.page || 1);
  if (!Number.isSafeInteger(page) || page < 1 || page > 100000 || (status && !states.includes(status))) {
    reject(400, 'Invalid refund filters.');
  }
  const query = { ...(school && { school: id(school) }), ...(order && { order: id(order) }), ...(status && { status }) };
  const payment = order && await Order.findOne({ _id: order, status: 'paid', ...(school && { school }) });
  if (order && !payment) reject(404, 'Paid order not found.');
  const [items, total] = await Promise.all([
    Refund.find(query).sort({ updatedAt: -1, _id: -1 }).skip((page - 1) * 20).limit(20)
      .select('-requestId -requester -__v').populate('order', 'account providerId').populate('school', 'name code')
      .populate('history.actor', 'name').lean(),
    Refund.countDocuments(query)
  ]);
  const data = items.map(({ order: linked, ...item }) => ({ ...item, order: linked?._id, orderNumber: linked?.providerId,
    receipt: provider.receipt(item), enabled: !!linked && provider.enabled(linked) }));
  res.json({ success: true, data, total, pages: Math.ceil(total / 20), ...(payment && { balance: await balance(payment) }) });
});

const withdraw = wrap(async (req, res) => {
  const item = await Refund.findOneAndUpdate({ _id: id(req.params.id), status: 'requested' },
    { $set: { status: 'withdrawn' }, $inc: { __v: 1 },
      $push: { history: { status: 'withdrawn', source: 'withdrawal', actor: req.user._id, at: new Date() } } });
  if (!item) reject(409, 'Only an unsubmitted request can be withdrawn.');
  res.json({ success: true, status: 'withdrawn' });
});

function validate(item, entity, event) {
  if (!entity || typeof entity.id !== 'string' || !/^rfnd_[A-Za-z0-9]+$/.test(entity.id) ||
    (item.providerId && entity.id !== item.providerId) || entity.payment_id !== item.payment ||
    entity.amount !== item.amountPaise || entity.currency !== 'INR' || entity.receipt !== provider.receipt(item) ||
    !['processed', 'pending', 'failed'].includes(entity.status) ||
    (event && event !== 'refund.created' && event !== 'refund.' + entity.status)) {
    reject(409, 'The provider refund does not match this request.');
  }
}

// The provider can notify us before the initiating HTTP response arrives.
// Only an authenticated provider observation can complete a submitted request.
async function observe(refundId, entity, source, actor, eventId, event) {
  let result;
  await mongoose.connection.transaction(async tx => {
    const item = await Refund.findById(refundId).session(tx);
    if (!item) { result = 'ignored'; return; }
    validate(item, entity, event);
    const order = await Order.findOne({ _id: item.order, account: process.env.COMPANY_RAZORPAY_ACCOUNT_ID }).session(tx);
    if (!order || !sameOrder(item, order) || !item.submittedAt) reject(409, 'No matching submitted refund.');
    if (eventId) {
      const prior = await Delivery.findById(eventId).session(tx);
      if (prior) {
        if (String(prior.refund) !== item.id || prior.providerId !== entity.id ||
            prior.status !== entity.status || prior.event !== event) reject(409, 'Conflicting refund delivery.');
        result = 'replay';
        return;
      }
      await new Delivery({ _id: eventId, refund: item._id, providerId: entity.id, status: entity.status, event }).save({ session: tx });
    }
    if (item.status === entity.status || (final.includes(item.status) && entity.status === 'pending')) {
      result = eventId ? 'replay' : item.status;
      return;
    }
    if (final.includes(item.status)) reject(409, 'Conflicting terminal status. Review the merchant record.');
    item.providerId = entity.id;
    record(item, entity.status, source, actor);
    await item.save({ session: tx });
    result = item.status;
  });
  return result;
}
async function webhook(entity, event, eventId) {
  if (typeof entity?.receipt !== 'string' || !/^arion_[a-f0-9]{24}$/.test(entity.receipt)) return 'ignored';
  return observe(entity.receipt.slice(6), entity, 'webhook', null, eventId, event);
}

const action = submit => wrap(async (req, res) => {
  const actor = req.user._id;
  let item = await Refund.findById(id(req.params.id));
  if (!item) reject(404, 'Refund not found.');
  if (submit && (req.body.amountPaise !== item.amountPaise || req.body.invoice !== item.invoice)) {
    reject(409, 'Confirm the exact refund amount and invoice.');
  }
  if (submit ? !['requested', 'unknown'].includes(item.status) : !item.submittedAt || final.includes(item.status)) {
    reject(409, 'Refresh the refund before proceeding.');
  }
  const order = await original(item.order);
  if (!sameOrder(item, order)) reject(409, 'The payment has changed.');
  if (!provider.enabled(order)) return res.status(503).json({ success: false, message: 'Dedicated test merchant unavailable.' });
  const unavailable = () => res.status(502).json({ success: false, message: 'No provider confirmation. Check the refund status before retrying.' });
  if (item.submittedAt) {
    let match;
    try { match = await provider.lookup(order, item); }
    catch (err) { if (err.statusCode) throw err; return unavailable(); }
    if (match) return res.json({ success: true, status: await observe(item.id, match, 'lookup', actor) });
    if (!submit) {
      // Recover a process interrupted after reservation but before recording a response.
      await markUnknown(item, actor, new Date(Date.now() - 120000));
      return unavailable();
    }
  }
  const funds = await balance(order);
  if (funds.reserved !== item.amountPaise || funds.remaining < 0) reject(409, 'Check outstanding refunds.');
  try { await provider.checkPayment(order, funds.processed); }
  catch (err) { if (err.statusCode) throw err; return unavailable(); }
  const now = new Date();
  item = await Refund.findOneAndUpdate({ _id: item._id, __v: item.__v, status: item.status },
    { $set: { submittedAt: now, status: 'submitting' }, $inc: { __v: 1 },
      $push: { history: { status: 'submitting', source: 'owner', actor, at: now } } }, { new: true });
  if (!item) reject(409, 'The request was changed or submitted.');
  // Keep all provider writes outside retryable MongoDB transactions.
  try {
    const entity = await provider.submit(order, item);
    const status = await observe(item.id, entity, 'provider', actor);
    res.json({ success: true, status });
  } catch {
    await markUnknown(item, actor, new Date());
    return unavailable();
  }
});
async function markUnknown(item, actor, cutoff) {
  await Refund.updateOne({ _id: item._id, status: 'submitting', __v: item.__v, submittedAt: { $lte: cutoff } },
    { $set: { status: 'unknown' }, $inc: { __v: 1 },
      $push: { history: { status: 'unknown', source: 'unconfirmed', actor, at: new Date() } } });
}
module.exports = { create, list, withdraw, webhook, submit: action(true), reconcile: action(false), validate };
