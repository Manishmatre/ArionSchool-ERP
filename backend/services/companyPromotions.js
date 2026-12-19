const mongoose = require('mongoose');
const { Promotion } = require('../models/CompanyPromotion');
const Plan = require('../models/SubscriptionPlan');
const Subscription = require('../models/SchoolSubscription');
const { Order } = require('../models/CompanyOrder');
const { reject, wrap, text } = require('./companyAccess');
const { range } = require('./companyReports');

function codeOf(value) {
  const code = text(value, 32, 'promotion code').toUpperCase();
  if (!/^[A-Z0-9][A-Z0-9_-]{2,31}$/.test(code)) reject(400, 'Use 3–32 letters, digits, underscores or hyphens.');
  return code;
}
function settings(body) {
  const { type, value, limit, plan, from, to } = body;
  if (!['fixed','percent'].includes(type) || !['string','number'].includes(typeof value) ||
      !/^\d{1,9}(\.\d{1,2})?$/.test(String(value))) reject(400, 'Enter a positive discount with at most two decimal places.');
  const units = Math.round(Number(value) * 100);
  if (units <= 0 || (type === 'percent' && units >= 10000)) reject(400, 'Discount must be positive and below 100% for percentage offers.');
  if (!Number.isInteger(limit) || limit < 1 || limit > 10000000) reject(400, 'Enter a whole redemption limit from 1 to 10,000,000.');
  if (plan && !mongoose.isObjectIdOrHexString(plan)) reject(400, 'Choose an existing plan.');
  if (!from || !to) reject(400, 'Choose the start and end dates.');
  const window = range({ from, to }, new Date());
  return { type, value: units, limit, plan: plan || null, from: new Date(window.start), until: new Date(window.end) };
}

function calculate(gross, offer) {
  if (!Number.isSafeInteger(gross) || gross < 1) reject(400, 'Choose an INR plan with a positive price.');
  const saving = offer.type === 'fixed' ? offer.value : Number((BigInt(gross) * BigInt(offer.value) + 5000n) / 10000n);
  if (saving < 1 || saving >= gross) reject(400, 'This discount must save at least one paise and leave a positive invoice.');
  return saving;
}

function due(sub, plan = sub?.plan) {
  const gross = Math.round(plan?.price * 100);
  const discount = sub?.discount;
  const extras = (sub?.addOns || []).reduce((sum, item) => sum + item.amountPaise, 0);
  if (!discount) return gross + extras;
  if (String(plan?._id) !== String(discount.plan) || gross !== discount.gross ||
      discount.saving <= 0 || discount.saving >= gross) return null;
  return gross - discount.saving + extras;
}

const list = wrap(async (req, res) => {
  const page = Number(req.query.page || 1);
  if (!Number.isSafeInteger(page) || page < 1 || page > 100000) reject(400, 'Invalid page.');
  const search = String(req.query.search || '').trim().toUpperCase();
  if (!/^[A-Z0-9_-]{0,32}$/.test(search)) reject(400, 'Search by code only.');
  const filter = { archived: req.query.archived === 'true' };
  if (search) filter.code = { $regex: search };
  const [data, count] = await Promise.all([
    Promotion.find(filter).sort({ createdAt: -1, _id: -1 }).skip((page - 1) * 15).limit(15).populate('plan','name code').lean(),
    Promotion.countDocuments(filter)
  ]);
  res.json({ success: true, data, page, pages: Math.ceil(count / 15), count });
});

const write = wrap(async (req, res) => {
  const create = req.method === 'POST';
  let offer;
  await mongoose.connection.transaction(async session => {
    if (create) offer = new Promotion({ code: codeOf(req.body.code) });
    else {
      offer = await Promotion.findById(req.params.id).session(session);
      if (!offer || offer.revision !== req.body.revision || offer.archived) reject(409, 'Promotion changed. Refresh and retry.');
      offer.revision++;
    }
    if (req.method === 'DELETE') offer.archived = true;
    else {
      if (!create && req.body.code !== undefined && codeOf(req.body.code) !== offer.code) reject(400, 'A saved code cannot be renamed.');
      const next = settings(req.body);
      if (next.limit < offer.used + offer.reserved) reject(409, 'Limit cannot be below existing reservations and redemptions.');
      if (next.plan) {
        const plan = await Plan.findByIdAndUpdate(next.plan, { $inc: { __v: 1 } }, { session, timestamps: false });
        if (!plan || !plan.isActive || plan.currency !== 'INR') reject(400, 'Choose an available INR plan.');
        calculate(Math.round(plan.price * 100), next);
      }
      offer.set(next);
    }
    offer.changedBy = req.user._id;
    await offer.save({ session });
  });
  res.status(create ? 201 : 200).json({ success: true, data: offer });
});

async function release(tx, sub, redeemed = false) {
  if (!sub.discount) return;
  const result = await Promotion.updateOne({ _id: sub.discount.promotion, reserved: { $gt: 0 } },
    { $inc: { reserved: -1, used: redeemed ? 1 : 0, revision: 1 } }, { session: tx });
  if (result.modifiedCount !== 1) reject(409, 'Promotion reservation requires review.');
  sub.discount = undefined;
}

// A reservation freezes the next invoice terms, including after the campaign
// closes. Editing the campaign affects only future reservations.
const reserve = wrap(async (req, res) => {
  const remove = req.method === 'DELETE';
  const code = !remove && codeOf(req.body.code);
  let result;
  await mongoose.connection.transaction(async tx => {
    const sub = await Subscription.findOne({ school: req.params.schoolId }).session(tx);
    if (!sub) reject(404, 'Subscription not found.');
    if (req.body.version !== sub.updatedAt.toISOString()) reject(409, 'Subscription changed. Refresh and retry.');
    if (await Order.exists({ subscription: sub._id, version: sub.updatedAt, status: { $in: ['pending','failed','review'] } }).session(tx)) {
      reject(409, 'Resolve the current payment order first.');
    }
    const plan = await Plan.findByIdAndUpdate(sub.plan, { $inc: { __v: 1 } }, { session: tx, timestamps: false });
    const { snapshot, logEvent } = require('./companyBilling');
    const before = snapshot(sub);
    if (remove) {
      if (!sub.discount) reject(409, 'There is no reserved discount.');
      await release(tx, sub);
    } else {
      if (sub.discount) reject(409, 'Remove the current reservation first.');
      if (!plan || plan.currency !== 'INR' || sub.cancelledAt || ['cancelled','suspended'].includes(sub.status) ||
          (plan.billingCycle === 'lifetime' && sub.status === 'active')) reject(409, 'Choose a payable subscription.');
      const now = new Date();
      const offer = await Promotion.findOne({ code, archived: false, from: { $lte: now }, until: { $gt: now } }).session(tx);
      if (!offer || (offer.plan && !offer.plan.equals(plan._id))) reject(409, 'This code is unavailable for this plan or date.');
      if (offer.reserved + offer.used >= offer.limit) reject(409, 'The promotion limit has been reached.');
      if (sub.invoices.some(i => i.discount?.code === code)) reject(409, 'This school has already used the promotion.');
      const gross = Math.round(plan.price * 100);
      sub.discount = { code, type: offer.type, value: offer.value, plan: plan._id, promotion: offer._id,
        gross, saving: calculate(gross, offer), reservedAt: now, reservedBy: req.user._id };
      offer.reserved++;
      offer.revision++;
      await offer.save({ session: tx });
    }
    await sub.save({ session: tx });
    await require('./companyRenewals').sync(tx, sub._id, new Date());
    await logEvent(tx, sub, req.user._id, remove ? 'discount_removed' : 'discount_reserved', before,
      remove ? before.discount.code : sub.discount.code);
    result = { discount: sub.discount, amountPaise: due(sub, plan), updatedAt: sub.updatedAt };
  });
  res.json({ success: true, data: result });
});

module.exports = { list, write, reserve, due, calculate, release };
