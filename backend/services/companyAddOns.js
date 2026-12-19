const mongoose = require('mongoose');
const Subscription = require('../models/SchoolSubscription');
const Plan = require('../models/SubscriptionPlan');
const { Order } = require('../models/CompanyOrder');
const { moduleKeys } = require('./schoolAccess');
const { reject, text, wrap } = require('./companyAccess');

// The selection is the next invoice. Access comes from the actual posted
// period. A future renewal cannot activate its modules early.
function grantPeriod(subscription, start, end, now) {
  const periods = (subscription.modulePeriods || []).filter(p => !p.end || p.end > now);
  for (const item of subscription.addOns || []) {
    const adjacent = periods.find(p => p.key === item.key && +p.end === +start && p.amountPaise === item.amountPaise);
    if (adjacent) adjacent.end = end;
    else periods.push({ key: item.key, amountPaise: item.amountPaise, start, end });
  }
  subscription.modulePeriods = periods;
}

function parse(items, plan) {
  if (!Array.isArray(items) || items.length > moduleKeys.length) reject(400, 'Choose the modules for this subscription.');
  const seen = new Set();
  return items.map(item => {
    if (!item || !moduleKeys.includes(item.key) || seen.has(item.key)) reject(400, 'Choose a supported module once.');
    seen.add(item.key);
    if (!Array.isArray(plan.allowedModules) || plan.allowedModules.includes(item.key)) reject(409, 'This module is already included in the plan.');
    if (!['string','number'].includes(typeof item.price) || !/^\d{1,7}(\.\d{1,2})?$/.test(String(item.price)) ||
        Number(item.price) <= 0) reject(400, 'Use a positive INR price with up to two decimal places.');
    return { key: item.key, amountPaise: Math.round(Number(item.price) * 100) };
  }).sort((a, b) => a.key.localeCompare(b.key));
}

const change = wrap(async (req, res) => {
  const { schoolId } = req.params;
  const reason = text(req.body.reason, 360, 'agreement reference or reason');
  let result;
  await mongoose.connection.transaction(async tx => {
    const sub = await Subscription.findOne({ school: schoolId }).session(tx);
    if (!sub) reject(404, 'Subscription not found.');
    if (req.body.version !== sub.updatedAt.toISOString()) reject(409, 'Subscription changed. Reload and retry.');
    if (await Order.exists({ subscription: sub._id, version: sub.updatedAt, status: { $in: ['pending','failed','review'] } }).session(tx)) {
      reject(409, 'Resolve the current order before changing the next invoice.');
    }
    const plan = await Plan.findByIdAndUpdate(sub.plan, { $inc: { __v: 1 } }, { session: tx, timestamps: false });
    if (!plan || !(plan.price > 0) || plan.currency !== 'INR' || sub.cancelledAt || ['cancelled','suspended'].includes(sub.status) ||
        (sub.status === 'active' && plan.billingCycle === 'lifetime')) reject(409, 'Choose a payable INR subscription.');
    const next = parse(req.body.items, plan);
    const { snapshot, logEvent } = require('./companyBilling');
    const before = snapshot(sub);
    if (next.length === (sub.addOns?.length || 0) &&
        next.every((item,i) => sub.addOns[i].key === item.key && sub.addOns[i].amountPaise === item.amountPaise)) {
      reject(400, 'No change to the next invoice.');
    }
    sub.addOns = next;
    const amountPaise = require('./companyPromotions').due(sub, plan);
    if (!Number.isSafeInteger(amountPaise) || amountPaise < 1 || amountPaise > 999999999999) reject(400, 'Check the total invoice price.');
    await sub.save({ session: tx });
    await require('./companyRenewals').sync(tx, sub._id, new Date());
    await logEvent(tx, sub, req.user._id, 'add_ons', before, reason);
    result = { updatedAt: sub.updatedAt, addOns: sub.addOns, amountPaise };
  });
  res.json({ success: true, data: result });
});
module.exports = { change, grantPeriod };
