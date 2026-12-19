const mongoose = require('mongoose');
const Subscription = require('../models/SchoolSubscription');
const School = require('../models/SchoolCampus');
const Plan = require('../models/SubscriptionPlan');
const Student = require('../models/Student');
const Staff = require('../models/Staff');
const { billingEnd } = require('./provisionSchool');
const { wrap, reject } = require('./companyAccess');

// The primary key is a normalized payment reference. It is independent of the
// school so the same transfer cannot be credited to a second subscription.
const Receipt = mongoose.model('CompanyReceipt', new mongoose.Schema({
  _id: String, school: { type: mongoose.Schema.Types.ObjectId, required: true },
  invoice: { type: mongoose.Schema.Types.ObjectId, required: true },
  actor: { type: mongoose.Schema.Types.ObjectId, required: true },
  amountPaise: { type: Number, required: true }, method: String, recordedAt: Date
}));
const id = value => {
  if (!mongoose.isObjectIdOrHexString(value)) reject(400, 'Choose an existing school or plan.');
  return value;
};

const promotions = require('./companyPromotions');
const Event = require('../models/CompanySubscriptionEvent');
const { subscriptionState } = require('./schoolAccess');
function snapshot(sub) {
  if (!sub) return null;
  const { plan, status, autoRenew, trialEndsAt, currentPeriodEnd, studentQuotaOverride, gracePeriodDays } = sub;
  const addOns = sub.addOns?.map(({ key, amountPaise }) => ({ key, amountPaise }));
  return { addOns, discount: sub.discount?.toObject ? sub.discount.toObject() : sub.discount, plan, status, autoRenew, trialEndsAt, currentPeriodEnd, studentQuotaOverride, gracePeriodDays };
}
function logEvent(tx, sub, actor, action, before, reason) {
  return new Event({ school: sub.school, subscription: sub._id, actor, action, before, after: snapshot(sub), reason })
    .save({ session: tx });
}
async function checkCapacity(tx, schoolId, sub, plan) {
  const max = sub.studentQuotaOverride ?? plan.maxStudents;
  if (max > 0 && await Student.countDocuments({ franchise: schoolId, status: 'active' }).session(tx) > max) reject(409, 'Current students exceed the proposed limit.');
  if (plan.maxStaff > 0 && await Staff.countDocuments({ franchise: schoolId, status: 'active' }).session(tx) > plan.maxStaff) reject(409, 'Current staff exceed the proposed limit.');
}
function checkRevision(sub, version) {
  if (!sub || !version || version !== sub.updatedAt?.toISOString()) reject(409, 'Subscription changed. Refresh billing before submitting again.');
}

async function settle(tx, sub, { amountPaise, ref, paymentMethod, actor }) {
  const schoolId = sub.school;
  const status = 'paid';
  const plan = await Plan.findById(sub.plan).session(tx);
  if (!plan || plan.currency !== 'INR' || promotions.due(sub, plan) !== amountPaise) reject(400, 'Amount must match the current INR price after discounts.');
  const before = snapshot(sub);
  if (['suspended', 'cancelled'].includes(sub.status) || sub.cancelledAt) reject(409, 'Review the subscription status before posting payment.');
  await checkCapacity(tx, schoolId, sub, plan);
  if (plan.billingCycle === 'lifetime' && sub.status === 'active' && !sub.currentPeriodEnd) reject(409, 'Lifetime access is already active.');
  if (await Subscription.exists({ 'invoices.paymentReference': ref }).collation({ locale: 'en', strength: 2 }).session(tx)) {
    reject(409, 'Reference exists on an earlier invoice. Reconcile it before proceeding.');
  }
  const now = new Date();
  const start = sub.status === 'active' && sub.currentPeriodEnd > now ? sub.currentPeriodEnd : now;
  const end = billingEnd(start, plan.billingCycle);
  const tax = await require('./companyTax').snapshot(tx, schoolId, amountPaise);
  const record = sub.invoices.create({ tax, addOns: before.addOns, discount: before.discount, amount: amountPaise / 100, currency: 'INR', paidAt: now, status,
    billingPeriodStart: start, billingPeriodEnd: end, paymentMethod, paymentReference: ref,
    kind: sub.status === 'trial' ? 'conversion' : sub.invoices.some(i => i.status === 'paid') ? 'renewal' : 'initial',
    planName: plan.name, recordedBy: actor });
  record.invoiceNumber = 'INV-ARION-' + now.getUTCFullYear() + '-' + record._id.toString().toUpperCase();
  await new Receipt({ _id: ref, amountPaise, actor, school: schoolId, invoice: record._id,
    method: paymentMethod, recordedAt: now }).save({ session: tx });
  const updated = await School.updateOne({ _id: schoolId }, { $set: { plan: plan._id, planExpiresAt: end } }, { session: tx });
  if (!updated.matchedCount) reject(404, 'School unavailable.');
  await promotions.release(tx, sub, true);
  require('./companyAddOns').grantPeriod(sub, start, end, now);
  await require('./companySalesPerformance').accrue(tx, sub, record, amountPaise);
  sub.invoices.push(record);
  sub.status = 'active';
  sub.currentPeriodStart = start;
  sub.currentPeriodEnd = end;
  sub.lastPaymentAt = now;
  await sub.save({ session: tx });
  await require('./companyRenewals').close(tx, sub._id, record.invoiceNumber, amountPaise);
  await logEvent(tx, sub, actor, 'payment', before, record.invoiceNumber);
  return record;
}

const payment = wrap(async (req, res) => {
  const schoolId = id(req.params.schoolId);
  const { amount, paymentMethod, status = 'paid' } = req.body;
  const ref = typeof req.body.paymentReference === 'string' ? req.body.paymentReference.trim().toUpperCase() : '';
  if (!/^[A-Z0-9][A-Z0-9_./-]{2,99}$/.test(ref) || ref.startsWith('PAY_') || !['upi','cheque','manual','bank_transfer'].includes(paymentMethod)) {
    reject(400, 'Specify the payment method and a valid transaction reference.');
  }
  if (!['string','number'].includes(typeof amount) || !/^\d{1,10}(\.\d{1,2})?$/.test(String(amount)) || Number(amount) <= 0 ||
    status !== 'paid' || req.body.extendDays !== undefined) reject(400, 'Only confirmed payments for the plan period are accepted.');
  const amountPaise = Math.round(Number(amount) * 100);
  let invoice;
  let replay;
  async function previous(receipt, session) {
    if (String(receipt.school) !== schoolId || receipt.amountPaise !== amountPaise || receipt.method !== paymentMethod) {
      reject(409, 'That payment reference is already in use.');
    }
    const subscription = await Subscription.findOne({ school: schoolId }).session(session);
    invoice = subscription?.invoices.id(receipt.invoice);
    if (!invoice) reject(409, 'Payment reference needs reconciliation.');
    replay = true;
  }
  try {
    await mongoose.connection.transaction(async tx => {
      const receipt = await Receipt.findById(ref).session(tx);
      if (receipt) return previous(receipt, tx);
      const sub = await Subscription.findOne({ school: schoolId }).session(tx);
      if (!sub) reject(404, 'Subscription not found.');
      if (req.body.version !== undefined) checkRevision(sub, req.body.version);
      invoice = await settle(tx, sub, { amountPaise, ref, paymentMethod, actor: req.user._id });
      replay = false;
    });
  } catch (error) {
    if (error.code !== 11000) throw error;
    const receipt = await Receipt.findById(ref);
    if (!receipt) throw error;
    await previous(receipt, null);
  }
  res.status(replay ? 200 : 201).json({ success: true, replay, data: invoice });
});

const change = wrap(async (req, res) => {
  const schoolId = id(req.params.schoolId);
  const { planId, status, studentQuotaOverride, autoRenew, currentPeriodEnd, trialEndsAt } = req.body;
  if (status !== undefined && !['trial','active','expired','past_due','suspended'].includes(status)) reject(400, 'Invalid status.');
  if (autoRenew !== undefined && typeof autoRenew !== 'boolean') reject(400, 'Invalid automatic renewal setting.');
  let result;
  await mongoose.connection.transaction(async tx => {
    const campus = await School.findOneAndUpdate({ _id: schoolId }, { $inc: { academicRevision: 1 } }, { session: tx });
    if (!campus) reject(404, 'School unavailable.');
    const existing = await Subscription.findOne({ school: schoolId }).session(tx);
    if (existing?.cancelledAt || existing?.status === 'cancelled') reject(409, 'Restore the cancelled subscription first.');
    if (req.body.version !== undefined) checkRevision(existing, req.body.version);
    const before = snapshot(existing);
    const plan = await Plan.findByIdAndUpdate(id(planId || existing?.plan), { $inc: { __v: 1 } }, { session: tx, timestamps: false });
    if (!plan || (!plan.isActive && String(existing?.plan) !== plan.id)) reject(400, 'Choose an available plan.');
    const sub = existing || new Subscription({ school: schoolId, plan: plan._id });
    const now = new Date();
    const changedPlan = String(sub.plan) !== plan.id;
    if (changedPlan || !existing) await require('./companyStorage').checkReduction(tx, [schoolId], plan);
    if (changedPlan && sub.addOns?.length) reject(409, 'Remove add-ons from the next invoice before switching plans. Paid periods stay on record.');
    if (changedPlan && sub.discount) reject(409, 'Remove the reserved promotion before switching plans.');
    if (await require('../models/CompanyCampus').Branch.countDocuments({ main: schoolId }).session(tx) >= (plan.maxCampuses || 1)) {
      reject(409, 'The proposed plan cannot cover the current campus group.');
    }
    const next = status || sub.status;
    if (studentQuotaOverride !== undefined) {
      if (studentQuotaOverride === '' || studentQuotaOverride === null) sub.studentQuotaOverride = null;
      else if (!['number','string'].includes(typeof studentQuotaOverride) || !/^\d{1,8}$/.test(String(studentQuotaOverride))) reject(400, 'Use a whole nonnegative student limit.');
      else sub.studentQuotaOverride = Number(studentQuotaOverride);
    }
    if (req.body.gracePeriodDays !== undefined) {
      const days = req.body.gracePeriodDays;
      if (!Number.isInteger(days) || days < 0 || days > 365) reject(400, 'Grace must be 0 to 365 whole days.');
      sub.gracePeriodDays = days;
    }
    if (['active', 'trial', 'past_due'].includes(next)) await checkCapacity(tx, schoolId, sub, plan);
    const parse = raw => {
      if (typeof raw !== 'string' || !/^\d{4}-\d\d-\d\d(?:T.*)?$/.test(raw) || !Number.isFinite(Date.parse(raw)) ||
        new Date(raw.slice(0, 10)).toISOString().slice(0, 10) !== raw.slice(0, 10)) reject(400, 'Invalid end date.');
      return new Date(raw);
    };
    if (next === 'trial') {
      if (!plan.trialDays) reject(400, 'This plan does not have a trial.');
      if (!existing || sub.status !== 'trial') sub.trialStartsAt = now;
      if (trialEndsAt) sub.trialEndsAt = parse(trialEndsAt);
      else if (!existing || sub.status !== 'trial' || changedPlan) sub.trialEndsAt = new Date(+now + plan.trialDays * 86400000);
      sub.currentPeriodEnd = null;
      if ((!existing || changedPlan || before.status !== 'trial' || trialEndsAt) && !(sub.trialEndsAt > now)) reject(400, 'Select a future trial end date.');
    } else if (next === 'active' || next === 'past_due') {
      if (plan.billingCycle === 'lifetime') sub.currentPeriodEnd = null;
      else if (currentPeriodEnd) sub.currentPeriodEnd = parse(currentPeriodEnd);
      else if (!existing || changedPlan || !sub.currentPeriodEnd) sub.currentPeriodEnd = billingEnd(now, plan.billingCycle);
      if (next === 'active' && (!existing || changedPlan || before.status !== 'active' || currentPeriodEnd) && plan.billingCycle !== 'lifetime' && !(sub.currentPeriodEnd > now)) reject(400, 'Select a future period end.');
    }
    if (autoRenew !== undefined) sub.autoRenew = autoRenew;
    sub.plan = plan._id;
    sub.status = next;
    await sub.save({ session: tx });
    await require('./companyRenewals').sync(tx, sub._id, new Date());
    await logEvent(tx, sub, req.user._id, existing ? 'change' : 'assign', before);
    await School.updateOne({ _id: schoolId }, { $set: { plan: plan._id,
      planExpiresAt: next === 'trial' ? sub.trialEndsAt : sub.currentPeriodEnd } }, { session: tx });
    result = sub;
  });
  res.json({ success: true, data: result });
});

// Immediate cancellation is explicit. Restoration never starts a fresh paid term.
const lifecycle = wrap(async (req, res) => {
  const schoolId = id(req.params.schoolId);
  const { action, reason, version } = req.body;
  if (!['cancel','restore'].includes(action) || typeof reason !== 'string' || !reason.trim() || reason.trim().length > 500) {
    reject(400, 'Choose a subscription action and enter a reason up to 500 characters.');
  }
  let result;
  await mongoose.connection.transaction(async tx => {
    const school = await School.findByIdAndUpdate(schoolId, { $inc: { academicRevision: 1 } }, { session: tx });
    if (!school) reject(404, 'School unavailable.');
    const sub = await Subscription.findOne({ school: schoolId }).session(tx);
    if (!sub) reject(404, 'Subscription not found.');
    checkRevision(sub, version);
    const before = snapshot(sub);
    const plan = await Plan.findById(sub.plan).session(tx);
    const cancelled = sub.status === 'cancelled' || !!sub.cancelledAt;
    if ((action === 'cancel') === cancelled) reject(409, 'This decision has already been applied.');
    let expires;
    if (action === 'cancel') {
      await promotions.release(tx, sub);
      sub.statusBeforeCancellation = sub.status;
      sub.status = 'cancelled';
      sub.cancelledAt = new Date();
      sub.cancellationReason = reason.trim();
      expires = sub.cancelledAt;
    } else {
      if (!plan) reject(409, 'Restore the missing plan before reopening this subscription.');
      sub.status = sub.statusBeforeCancellation || 'expired';
      sub.cancelledAt = undefined;
      sub.cancellationReason = undefined;
      sub.statusBeforeCancellation = undefined;
      const current = subscriptionState({ ...snapshot(sub), plan });
      if (['active','past_due','trial','grace'].includes(current.effectiveStatus)) await checkCapacity(tx, schoolId, sub, plan);
      expires = sub.status === 'trial' ? sub.trialEndsAt : sub.currentPeriodEnd;
    }
    sub.autoRenew = false;
    await sub.save({ session: tx });
    await require('./companyRenewals').sync(tx, sub._id, new Date());
    await logEvent(tx, sub, req.user._id, action, before, reason.trim());
    await School.updateOne({ _id: schoolId }, { $set: { planExpiresAt: expires || null } }, { session: tx });
    result = { status: sub.status, ...subscriptionState({ ...snapshot(sub), plan }), updatedAt: sub.updatedAt };
  });
  res.json({ success: true, data: result });
});
module.exports = { Receipt, payment, change, lifecycle, settle, snapshot, logEvent };
