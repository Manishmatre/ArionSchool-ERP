const mongoose = require('mongoose');
const crypto = require('node:crypto');
const Razorpay = require('razorpay');
const { Order, Event } = require('../models/CompanyOrder');
const Subscription = require('../models/SchoolSubscription');
const { due } = require('./companyPromotions');
const { settle } = require('./companyBilling');
const { reject, wrap: handler } = require('./companyAccess');

const unavailable = (status, message) => { throw Object.assign(new Error(message), { providerStatus: status }); };
const wrap = fn => handler(async (req, res) => {
  try { return await fn(req, res); }
  catch (error) {
    if (!error.providerStatus) throw error;
    return res.status(error.providerStatus).json({ success: false, message: error.message });
  }
});

const account = process.env.COMPANY_RAZORPAY_ACCOUNT_ID;
const keyId = process.env.COMPANY_RAZORPAY_KEY_ID;
const secret = process.env.COMPANY_RAZORPAY_KEY_SECRET;
const webhookKey = process.env.COMPANY_RAZORPAY_WEBHOOK_SECRET;
const mode = process.env.COMPANY_RAZORPAY_MODE || 'test';
const webhookReady = !!(account && webhookKey && webhookKey !== process.env.RAZORPAY_WEBHOOK_SECRET);
const configured = !!(webhookReady && keyId && secret && ['test','live'].includes(mode) &&
  keyId.startsWith('rzp_' + mode + '_') && keyId !== process.env.RAZORPAY_KEY_ID && secret !== process.env.RAZORPAY_KEY_SECRET);
exports.displayMode = configured ? (mode === 'test' ? 'Test mode' : 'Live mode') : 'Not configured';
function client() {
  if (!configured) unavailable(503, 'Company payment gateway is not configured.');
  return new Razorpay({ key_id: keyId, key_secret: secret });
}
const payable = s => s?.plan && s.plan.currency === 'INR' && s.plan.price > 0 &&
  !s.cancelledAt && !['cancelled','suspended'].includes(s.status) &&
  !(s.plan.billingCycle === 'lifetime' && s.status === 'active');
const keyFor = s => ({ subscription: s._id, version: s.updatedAt, account });
const matches = (s, order) => payable(s) && +s.updatedAt === +order.version &&
  String(s.plan._id) === String(order.plan) && due(s) === order.amountPaise;

exports.list = wrap(async (req, res) => {
  const filter = {};
  if (req.query.school) {
    if (!mongoose.isObjectIdOrHexString(req.query.school)) reject(400, 'Invalid school.');
    filter.school = req.query.school;
  }
  const page = Number(req.query.page || 1);
  if (!Number.isSafeInteger(page) || page < 1 || page > 100000) reject(400, 'Invalid page.');
  const [orders, total] = await Promise.all([
    Order.find(filter).select('-account -actor').populate('school','name code')
      .sort({ updatedAt: -1, _id: -1 }).skip((page - 1) * 20).limit(20).lean(),
    Order.countDocuments(filter)
  ]);
  res.json({ success: true, configured, mode: configured ? mode : null, data: orders, pages: Math.ceil(total / 20) });
});

exports.create = wrap(async (req, res) => {
  const api = client();
  const school = req.params.schoolId;
  const sub = await Subscription.findOne({ school }).populate('plan');
  if (!payable(sub)) reject(409, 'Review the subscription before requesting payment.');
  if (req.body.version !== sub.updatedAt.toISOString()) reject(409, 'Reload the changed subscription.');
  const scope = keyFor(sub);
  const existing = await Order.findOne(scope);
  if (existing) {
    if (!matches(sub, existing) || !['pending','failed'].includes(existing.status)) reject(409, 'Reconcile the existing order first.');
    return res.json({ success: true, providerId: existing.providerId });
  }
  const amount = due(sub);
  if (!(amount > 0)) reject(409, 'Check the reserved discount and price.');
  if (req.body.amountPaise !== undefined && req.body.amountPaise !== amount) reject(409, 'Price changed. Reload the subscription.');
  const receipt = 'company_' + new mongoose.Types.ObjectId().toString();
  let remote;
  try { remote = await api.orders.create({ amount, currency: 'INR', receipt, partial_payment: false }); }
  catch { unavailable(502, 'Provider could not create the payment order. Check the merchant account.'); }
  if (!/^order_[a-zA-Z0-9]+$/.test(remote?.id) || remote.amount !== amount || remote.currency !== 'INR' ||
      remote.receipt !== receipt) unavailable(502, 'Provider order does not match this subscription.');
  // No external request runs in a retryable MongoDB transaction. Only persisted
  // orders for the current revision can be opened by a school.
  const created = await Order.create({ ...scope, school, plan: sub.plan._id, planName: sub.plan.name, actor: req.user._id,
    amountPaise: amount, providerId: remote.id });
  res.status(201).json({ success: true, providerId: created.providerId });
});

exports.checkout = wrap(async (req, res) => {
  if (!req.customer || !['school_admin','school_owner'].includes(req.user.role)) reject(403, 'School billing access required.');
  const sub = await Subscription.findOne({ school: req.user.franchise }).populate('plan');
  const order = sub && account && await Order.findOne({ ...keyFor(sub), school: req.user.franchise });
  if (!order || !matches(sub, order) || !['pending','failed'].includes(order.status)) {
    return res.json({ success: true, data: null });
  }
  res.json({ success: true, data: { plan: order.planName, status: order.status, amount: order.amountPaise,
    key: configured ? keyId : null, mode: configured ? mode : null, order: order.providerId } });
});

// Both a signed callback and an explicit provider lookup use this transaction.
// Only exact, still-current orders can grant access. Browser events never can.
async function applyPayment(entity, state, eventId, actor, expectedOrder) {
  if (!entity || typeof entity.id !== 'string' || typeof entity.order_id !== 'string' || !/^pay_[a-zA-Z0-9]+$/.test(entity.id) || !/^order_[a-zA-Z0-9]+$/.test(entity.order_id) ||
      entity.status !== state || (expectedOrder && entity.order_id !== expectedOrder)) reject(400, 'Invalid payment metadata.');
  const query = { providerId: entity.order_id, account };
  let outcome;
  try {
    await mongoose.connection.transaction(async tx => {
      const order = await Order.findOne(query).session(tx);
      if (!order) { outcome = 'ignored'; return; }
      const prior = await Event.findById(eventId).session(tx);
      if (prior && (String(prior.order) !== order.id || prior.payment !== entity.id || prior.state !== state)) reject(409, 'Conflicting delivery ID.');
      const duplicate = prior || await Event.exists({ order: order._id, payment: entity.id, state }).session(tx);
      if (duplicate) { outcome = 'replay'; return; }
      const sub = await Subscription.findOne({ _id: order.subscription, school: order.school }).populate('plan').session(tx);
      const exact = entity.amount === order.amountPaise && entity.currency === 'INR';
      if (order.status === 'paid') {
        outcome = state === 'captured' && entity.id !== order.payment ? 'additional_capture' : 'ignored';
        if (outcome === 'additional_capture') order.issue = 'Additional capture ' + entity.id + ' requires review.';
      } else if (state === 'failed') {
        outcome = 'failed';
        if (order.status !== 'review' && exact) {
          order.status = 'failed';
          order.payment = entity.id;
          order.issue = 'Payment failed. Retry using this order.';
        }
      } else if (order.status === 'review' || !exact || entity.captured !== true || !matches(sub, order)) {
        outcome = order.status = 'review';
        order.payment = entity.id;
        order.issue = 'Confirm the amount, currency and subscription dates with the processor.';
      } else {
        sub.depopulate('plan');
        const invoice = await settle(tx, sub, { amountPaise: order.amountPaise, ref: entity.id.toUpperCase(),
          paymentMethod: 'razorpay', actor: actor || order.actor });
        outcome = order.status = 'paid';
        order.invoice = invoice.invoiceNumber;
        order.payment = entity.id;
        order.issue = undefined;
      }
      await order.save({ session: tx });
      if (sub && ['failed','review'].includes(order.status)) await require('./companyRenewals').sync(tx, sub._id, new Date());
      await new Event({ _id: eventId, order: order._id, state, payment: entity.id, outcome, actor,
        source: actor ? 'reconciliation' : 'webhook' }).save({ session: tx });
    });
  } catch (error) {
    if (error.code !== 11000) throw error;
    const order = await Order.findOne(query);
    if (!order || !await Event.exists({ order: order._id, payment: entity.id, state })) reject(409, 'Settlement requires manual reconciliation.');
    outcome = 'replay';
  }
  return outcome;
}

exports.webhook = wrap(async (req, res) => {
  if (!webhookReady) unavailable(503, 'Company webhook unavailable.');
  const signature = req.get('x-razorpay-signature') || '';
  if (!Buffer.isBuffer(req.rawBody) || !/^[a-f0-9]{64}$/i.test(signature) ||
      !crypto.timingSafeEqual(crypto.createHmac('sha256', webhookKey).update(req.rawBody).digest(), Buffer.from(signature, 'hex'))) {
    reject(401, 'Invalid company webhook signature.');
  }
  const payload = JSON.parse(req.rawBody.toString('utf8'));
  if (payload?.account_id !== account) reject(403, 'Unexpected merchant account.');
  const refund = ['refund.created','refund.processed','refund.failed'].includes(payload.event);
  if (!refund && !['payment.captured','payment.failed'].includes(payload.event)) return res.json({ success: true, outcome: 'ignored' });
  const id = req.get('x-razorpay-event-id') || '';
  if (!/^[a-z0-9_-]{1,160}$/i.test(id)) reject(400, 'Missing event ID.');
  if (refund) {
    const outcome = await require('./companyRefunds').webhook(payload.payload?.refund?.entity, payload.event, id);
    return res.json({ success: true, outcome });
  }
  const outcome = await applyPayment(payload.payload?.payment?.entity, payload.event.split('.')[1], 'webhook:' + id);
  res.json({ success: true, outcome });
});

exports.confirm = wrap(async (req, res) => {
  if (!req.customer || !['school_admin','school_owner'].includes(req.user.role)) reject(403, 'School billing access required.');
  const { razorpay_order_id: orderId, razorpay_payment_id: paymentId, razorpay_signature: signature } = req.body;
  if (![orderId, paymentId, signature].every(v => typeof v === 'string') || !/^order_[a-zA-Z0-9]+$/.test(orderId)
    || !/^pay_[a-zA-Z0-9]+$/.test(paymentId) || !/^[a-f0-9]{64}$/i.test(signature)) reject(400, 'Invalid checkout response.');
  const order = await Order.findOne({ school: req.user.franchise, account, providerId: orderId });
  if (!order) reject(404, 'Company order not found.');
  const api = client();
  const expected = crypto.createHmac('sha256', secret).update(order.providerId + '|' + paymentId).digest();
  if (!crypto.timingSafeEqual(expected, Buffer.from(signature, 'hex'))) reject(400, 'Payment confirmation does not match.');
  let item;
  try { item = await api.payments.fetch(paymentId); }
  catch { unavailable(502, 'Confirmation pending. Check the company order before retrying.'); }
  if (item?.id !== paymentId || item?.order_id !== order.providerId) reject(409, 'Payment requires reconciliation.');
  if (['failed','captured'].includes(item.status)) {
    await applyPayment(item, item.status, 'lookup:' + item.id + ':' + item.status, order.actor, order.providerId);
  }
  const saved = await Order.findById(order._id);
  res.json({ success: true, status: saved.status, invoice: saved.invoice });
});

exports.reconcile = wrap(async (req, res) => {
  const api = client();
  const order = await Order.findOne({ _id: req.params.id, account });
  if (!order) reject(404, 'Company order not found.');
  let response;
  try { response = await api.orders.fetchPayments(order.providerId); }
  catch { unavailable(502, 'Unable to fetch payments from the company merchant account.'); }
  if (!Array.isArray(response?.items)) unavailable(502, 'Unexpected provider response.');
  for (const item of response.items) {
    if (!['failed','captured'].includes(item.status)) continue;
    await applyPayment(item, item.status, 'lookup:' + item.id + ':' + item.status, req.user._id, order.providerId);
  }
  res.json({ success: true, status: (await Order.findById(order.id)).status });
});
