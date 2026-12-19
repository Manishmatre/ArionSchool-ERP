const { track } = require('./companyWorkerHistory');
const mongoose = require('mongoose');
const Subscription = require('../models/SchoolSubscription');
const { Order } = require('../models/CompanyOrder');
const School = require('../models/SchoolCampus');
const { due } = require('./companyPromotions');
const { reject, wrap } = require('./companyAccess');
const DAY = 86400000;
const { ObjectId } = mongoose.Schema.Types;
const statuses = ['upcoming','due','grace','overdue','pending','failed','review','settled','closed'];
const schema = new mongoose.Schema({
  _id: String, school: { type: ObjectId, ref: 'SchoolCampus', required: true },
  subscription: { type: ObjectId, required: true }, ends: Date, graceEnds: Date, plan: String,
  amountPaise: Number, automatic: Boolean, trial: Boolean, order: String, invoice: String,
  status: { type: String, enum: statuses }, open: Boolean,
  requestedBy: ObjectId, requestedAt: Date,
  notices: [{ _id: false, stage: String, at: Date, amountPaise: Number }]
}, { timestamps: true });
schema.index({ open: 1, status: 1, ends: 1 });
schema.index({ subscription: 1, open: 1 });
schema.index({ school: 1, ends: -1 });
const Renewal = mongoose.model('CompanyRenewal', schema);
const fields = 'school plan status autoRenew cancelledAt currentPeriodEnd trialEndsAt gracePeriodDays updatedAt discount addOns';
const query = { status: { $in: ['trial','active','past_due'] }, cancelledAt: null };
const terminal = ['closed','settled'];
const selectedPlan = 'billingCycle name currency price';
function stage(sub, order, now = new Date()) {
  if (!sub || !sub.plan || sub.cancelledAt || !query.status.$in.includes(sub.status)) return null;
  const trial = sub.status === 'trial';
  if (!trial && sub.plan.billingCycle === 'lifetime') return null;
  const ends = trial ? sub.trialEndsAt : sub.currentPeriodEnd;
  if (!ends || +ends - now > 30 * DAY) return null;
  const amountPaise = due(sub);
  if (!(amountPaise > 0) || sub.plan.currency !== 'INR') return null;
  const graceEnds = new Date(+ends + (sub.gracePeriodDays ?? 7) * DAY);
  const span = +ends - now;
  const label = span > 7 * DAY ? '30 days' : span > DAY ? '7 days' : span > 0 ? '1 day' :
    now < graceEnds ? 'grace' : 'overdue';
  const current = order && +order.version === +sub.updatedAt && order.status !== 'paid';
  const status = current ? (order.amountPaise === amountPaise ? order.status : 'review') :
    span > DAY ? 'upcoming' : span > 0 ? 'due' : label;
  return { _id: [sub._id, trial ? 'trial' : 'renewal', +ends].join('-'), school: sub.school,
    subscription: sub._id, ends, graceEnds, amountPaise, plan: sub.plan.name, automatic: !!sub.autoRenew, trial,
    order: current ? order.providerId : undefined, status, open: true,
    notice: ['failed','review'].includes(status) ? status + ' · ' + label : label };
}

async function close(tx, subscription, invoice, amountPaise) {
  await Renewal.updateMany({ subscription, open: true }, { $set: {
    status: invoice ? 'settled' : 'closed', open: false, ...(invoice && { invoice, amountPaise })
  } }, { session: tx });
}
async function sync(tx, subscription, now, request) {
  const sub = await Subscription.findById(subscription).select(fields).populate('plan', selectedPlan).session(tx).lean();
  const school = sub && await School.findById(sub.school).select('status').session(tx).lean();
  const order = sub && process.env.COMPANY_RAZORPAY_ACCOUNT_ID && await Order.findOne({ subscription, version: sub.updatedAt, school: sub.school, account: process.env.COMPANY_RAZORPAY_ACCOUNT_ID })
    .sort({ createdAt: -1 }).select('status amountPaise providerId version').session(tx).lean();
  const item = school?.status === 'active' && stage(sub, order, now);
  if (!item) {
    await close(tx, subscription);
    return;
  }
  const { _id, notice, ...data } = item;
  await Renewal.updateMany({ subscription, open: true, _id: { $ne: _id } },
    { $set: { open: false, status: 'closed' } }, { session: tx });
  const record = await Renewal.findById(_id).session(tx) || new Renewal({ _id });
  if (record.status === 'settled') return;
  if (request && (request.ends !== item.ends.toISOString() || request.amountPaise !== item.amountPaise ||
      request.plan !== item.plan || String(item.school) !== String(request.school))) reject(409, 'Renewal changed. Reload before requesting.');
  const changed = record.amountPaise !== item.amountPaise || record.plan !== item.plan ||
    record.automatic !== item.automatic || !record.open;
  if (changed) {
    record.requestedBy = undefined;
    record.requestedAt = item.automatic ? now : undefined;
  }
  if (request && !record.requestedAt) {
    record.requestedAt = now;
    record.requestedBy = request.user;
  }
  record.set(data);
  if (!record.notices.some(n => n.stage === notice)) record.notices.push({ stage: notice, at: now, amountPaise: item.amountPaise });
  if (record.isModified()) await record.save({ session: tx });
  return record;
}

async function update(id, request) {
  let record;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      await mongoose.connection.transaction(async tx => { record = await sync(tx, id, new Date(), request); });
      return record;
    } catch (err) {
      if (err.code !== 11000 || attempt) throw err;
    }
  }
}

async function run() {
  const horizon = new Date(Date.now() + 30 * DAY);
  const target = { ...query, $or: [
    { status: 'trial', trialEndsAt: { $lte: horizon } },
    { status: { $in: ['active','past_due'] }, currentPeriodEnd: { $lte: horizon } }
  ] };
  const ids = new Set((await Renewal.distinct('subscription', { open: true })).map(String));
  for await (const sub of Subscription.find(target).select('_id').lean().cursor()) ids.add(String(sub._id));
  let failed = 0;
  for (const id of ids) {
    try { await update(id); }
    catch (error) { failed++; console.error('Renewal refresh failed', id, error.name); }
  }
  return { checked: ids.size, failed };
}
let running;
function scan() {
  if (!running) running = run().finally(() => { running = null; });
  return running;
}
function start() {
  const refresh = () => track('renewals', scan).catch(error => console.error('Renewal worker unavailable', error.name));
  const timer = setInterval(refresh, 15 * 60000);
  timer.unref();
  refresh();
  return () => clearInterval(timer);
}

const refresh = wrap(async (req,res) => {
  const result = await scan();
  res.json({ success: true, data: result });
});
const list = wrap(async (req,res) => {
  const { school, status } = req.query;
  const page = Number(req.query.page || 1);
  if (!Number.isSafeInteger(page) || page < 1 || page > 100000 || (school && !mongoose.isObjectIdOrHexString(school)) ||
      (status && !statuses.includes(status))) reject(400, 'Check the renewal filters.');
  const filter = { open: !terminal.includes(status), ...(school && { school }), ...(status && { status }) };
  const [data, total] = await Promise.all([
    Renewal.find(filter).populate('school', 'name code').sort({ ends: 1, _id: 1 }).skip((page - 1) * 20).limit(20).lean(),
    Renewal.countDocuments(filter)
  ]);
  res.json({ success: true, data, total, pages: Math.ceil(total / 20) });
});
const schoolNotice = wrap(async (req,res) => {
  if (!req.customer || !['school_admin','school_owner'].includes(req.user.role)) reject(403, 'School billing access required.');
  const sub = await Subscription.findOne({ school: req.user.franchise }).select('_id');
  const requested = req.method === 'POST';
  const record = sub && await update(sub._id, requested && {
    user: req.user._id, school: req.user.franchise, amountPaise: req.body.amountPaise,
    ends: req.body.ends, plan: req.body.plan
  });
  if (requested && !record) reject(409, 'No renewal is due for this school.');
  const { plan, status, amountPaise, ends, graceEnds, trial, automatic, requestedAt } = record || {};
  res.json({ success: true, data: record ? { plan, status, amountPaise, ends, graceEnds, trial, automatic, requestedAt } : null });
});
module.exports = { Renewal, stage, sync, close, scan, start, refresh, list, schoolNotice };
