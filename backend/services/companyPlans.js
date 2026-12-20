const mongoose = require('mongoose');
const Plan = require('../models/SubscriptionPlan');
const Subscription = require('../models/SchoolSubscription');
const School = require('../models/SchoolCampus');
const { moduleKeys } = require('./schoolAccess');
const { wrap, reject } = require('./companyAccess');

const limits = { maxStudents: 0, maxStaff: 0, maxCampuses: 1, storageLimitGb: 1, trialDays: 0 };
const fields = new Set([...Object.keys(limits), 'name','code','description','price','currency','billingCycle',
  'features','isActive','isPopular','isPublic','allowedModules']);

function validate(body) {
  if (!body || Array.isArray(body) || !Object.keys(body).length || Object.keys(body).some(k => !fields.has(k))) {
    reject(400, 'Submit only editable plan fields.');
  }
  const data = { ...body };
  for (const [key, min] of Object.entries(limits)) {
    if (data[key] === undefined) continue;
    if (!['string','number'].includes(typeof data[key]) || !/^\d{1,8}$/.test(String(data[key])) || Number(data[key]) < min ||
        (key === 'storageLimitGb' && !Number.isSafeInteger(Number(data[key]) * 1e9)) ||
        (key === 'trialDays' && Number(data[key]) > 3650)) reject(400, 'Invalid limit for ' + key + '.');
    data[key] = Number(data[key]);
  }
  if (data.price !== undefined && (!['number','string'].includes(typeof data.price) ||
      !/^\d{1,10}(\.\d{1,2})?$/.test(String(data.price)))) reject(400, 'Use a nonnegative price with up to two decimal places.');
  if (data.currency !== undefined && data.currency !== 'INR') reject(400, 'Only INR is supported.');
  for (const key of ['isActive','isPopular','isPublic']) {
    if (data[key] !== undefined && typeof data[key] !== 'boolean') reject(400, 'Invalid plan switch.');
  }
  for (const key of ['name','code','description','billingCycle']) {
    if (data[key] !== undefined && (typeof data[key] !== 'string' || data[key].length > (key === 'description' ? 2000 : 120))) {
      reject(400, 'Check the plan ' + key + '.');
    }
  }
  if (data.features !== undefined && (!Array.isArray(data.features) || data.features.length > 100 ||
    data.features.some(v => typeof v !== 'string' || !v.trim() || v.length > 250))) reject(400, 'Invalid feature descriptions.');
  if (data.allowedModules !== undefined && (!Array.isArray(data.allowedModules) ||
      data.allowedModules.some(v => !moduleKeys.includes(v)) || new Set(data.allowedModules).size !== data.allowedModules.length)) {
    reject(400, 'Choose each supported module at most once.');
  }
  return data;
}

exports.createPlan = wrap(async (req, res) => {
  const data = validate(req.body);
  if (data.trialDays === undefined) data.trialDays = await require('./companySettings').trialDays();
  const plan = await Plan.create(data);
  res.status(201).json({ success: true, data: plan });
});
exports.updatePlan = wrap(async (req, res) => {
  const data = validate(req.body);
  let plan;
  await mongoose.connection.transaction(async session => {
    plan = await Plan.findById(req.params.id).session(session);
    if (!plan) reject(404, 'Plan not found.');
    const storageBefore = plan.storageLimitGb;
    plan.set(data);
    await plan.validate();
    if (plan.isModified('allowedModules') && plan.allowedModules?.length &&
        await Subscription.exists({ plan: plan._id, 'addOns.key': { $in: plan.allowedModules } }).session(session)) {
      reject(409, 'Remove matching add-ons from upcoming invoices before including these modules in the plan.');
    }
    if (plan.isModified('price') && !plan.price && await Subscription.exists({ plan: plan._id, 'addOns.0': { $exists: true } }).session(session)) {
      reject(409, 'Remove add-ons before converting a plan to free.');
    }
    if (plan.isModified('price') && await Subscription.exists({ plan: plan._id, discount: { $ne: null } }).session(session)) {
      reject(409, 'Settle or remove reserved discounts before editing this price.');
    }
    if (plan.isModified('billingCycle') && await Subscription.exists({ plan: plan._id }).session(session)) {
      reject(409, 'Create a separate plan for a different billing cycle and migrate assigned subscriptions.');
    }
    if (plan.storageLimitGb < storageBefore) {
      const ids = await Subscription.distinct('school', { plan: plan._id }).session(session);
      const legacy = await School.distinct('_id', { plan: plan._id }).session(session);
      ids.push(...legacy);
      await School.updateMany({ _id: { $in: ids } }, { $inc: { academicRevision: 1 } }, { session, timestamps: false });
      await require('./companyStorage').checkReduction(session, ids, plan);
    }
    if (plan.isModified('maxCampuses')) {
      const ids = await Subscription.distinct('school', { plan: plan._id }).session(session);
      await School.updateMany({ _id: { $in: ids } }, { $inc: { academicRevision: 1 } }, { session, timestamps: false });
      const exceeded = await require('../models/CompanyCampus').Branch.aggregate([
        { $match: { main: { $in: ids } } }, { $group: { _id: '$main', branches: { $sum: 1 } } },
        { $match: { branches: { $gte: plan.maxCampuses } } }, { $limit: 1 }
      ]).session(session);
      if (exceeded.length) reject(409, 'Detach branches before reducing the assigned campus limit.');
    }
    for (const [field, model] of [['maxStudents', 'Student'], ['maxStaff', 'Staff']]) {
      if (!plan.isModified(field) || !plan[field]) continue;
      const filter = { plan: plan._id };
      if (model === 'Student') filter.studentQuotaOverride = null;
      const ids = await Subscription.find(filter).distinct('school').session(session);
      if (!ids.length) continue;
      // Serialize a quota reduction with admission or staff writes on each affected campus.
      await School.updateMany({ _id: { $in: ids } }, { $inc: { academicRevision: 1 } }, { session, timestamps: false });
      const exceeded = await require('../models/' + model).aggregate([
        { $match: { franchise: { $in: ids }, status: 'active' } },
        { $group: { _id: '$franchise', count: { $sum: 1 } } },
        { $match: { count: { $gt: plan[field] } } }, { $limit: 1 }
      ]).session(session);
      if (exceeded.length) reject(409, 'An assigned school already exceeds this ' + model.toLowerCase() + ' limit.');
    }
    await plan.save({ session });
  });
  res.json({ success: true, data: plan });
});
exports.deletePlan = wrap(async (req, res) => {
  await mongoose.connection.transaction(async session => {
    const plan = await Plan.findByIdAndDelete(req.params.id).session(session);
    if (!plan) reject(404, 'Plan not found.');
    if (await require('../models/CompanyPromotion').Promotion.exists({ plan: plan._id }).session(session)) {
      reject(409, 'Archive this plan to preserve its promotion history.');
    }
    if (await Subscription.exists({ plan: plan._id }).session(session) || await School.exists({ plan: plan._id }).session(session)) {
      reject(409, 'Archive this plan while it is assigned to schools.');
    }
  });
  res.json({ success: true, message: 'Subscription plan deleted.' });
});
