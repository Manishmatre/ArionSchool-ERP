const { AsyncLocalStorage } = require('node:async_hooks');
const mongoose = require('mongoose');
const School = require('../models/SchoolCampus');
const Subscription = require('../models/SchoolSubscription');
const Plan = require('../models/SubscriptionPlan');
const { reject } = require('./companyAccess');
const context = new AsyncLocalStorage();
const GB = 1000000000;

const schema = new mongoose.Schema({
  school: { type: mongoose.Schema.Types.ObjectId, required: true },
  actor: { type: mongoose.Schema.Types.ObjectId, required: true },
  bytes: { type: Number, required: true, min: 1, validate: Number.isSafeInteger },
  type: { type: String, enum: ['upload','generated','support'], required: true },
  state: { type: String, enum: ['reserved','stored','review'], required: true },
  url: { type: String, select: false }, publicId: { type: String, select: false },
  resource: String, attachment: mongoose.Schema.Types.ObjectId
}, { timestamps: true });
schema.index({ school: 1, state: 1 });
schema.index({ url: 1 }, { sparse: true, unique: true });
schema.index({ attachment: 1 }, { sparse: true, unique: true });
const File = mongoose.model('CompanyStorageFile', schema);

function scoped(actor, task) {
  return actor?.franchise ? context.run({ school: actor.franchise._id || actor.franchise, actor: actor._id }, task) : task();
}
async function totals(school, session) {
  const stale = new Date(Date.now() - 15 * 60000);
  const grouped = await File.aggregate([
    { $match: { school: new mongoose.Types.ObjectId(String(school)) } },
    { $group: { _id: { state: { $cond: [{ $and: [{ $eq: ['$state', 'reserved'] }, { $lt: ['$createdAt', stale] }] },
      'review', '$state'] }, type: '$type' }, bytes: { $sum: '$bytes' }, files: { $sum: 1 } } }
  ]).session(session || null);
  const result = { bytes: 0, files: 0, reserved: 0, review: 0, upload: 0, generated: 0, support: 0 };
  for (const row of grouped) {
    result.bytes += row.bytes;
    if (row._id.state === 'stored') {
      result.files += row.files;
      result[row._id.type] += row.bytes;
    } else result[row._id.state] += row.bytes;
  }
  return result;
}
function capacity(plan) {
  if (!plan) return null;
  const limit = Number(plan.storageLimitGb ?? 10) * GB;
  if (!Number.isSafeInteger(limit) || limit < 1) reject(409, 'Invalid plan storage limit. Contact billing support.');
  return limit;
}
async function summary(school, plan) {
  return { ...await totals(school), limit: capacity(plan) };
}
async function reserve(tx, owner, bytes, type, attachment) {
  if (!Number.isSafeInteger(bytes) || bytes <= 0) reject(400, 'Upload a nonempty file.');
  const school = await School.findByIdAndUpdate(owner.school, { $inc: { academicRevision: 1 } },
    { session: tx, timestamps: false }).select('plan');
  if (!school) reject(404, 'Upload campus is unavailable.');
  const sub = await Subscription.findOne({ school: owner.school }).select('plan').session(tx);
  const planId = sub?.plan || school.plan;
  if (planId) {
    const plan = await Plan.findById(planId).session(tx);
    if (!plan) reject(409, 'Restore the missing school plan before uploading files.');
    if ((await totals(owner.school, tx)).bytes + bytes > capacity(plan)) {
      reject(413, 'This upload would exceed the school storage limit. Remove files or change the plan.');
    }
  }
  return new File({ ...owner, type, bytes, attachment, state: attachment ? 'stored' : 'reserved' }).save({ session: tx });
}
async function checkReduction(tx, schools, plan) {
  if (!schools.length) return;
  const over = await File.aggregate([
    { $match: { school: { $in: schools.map(id => new mongoose.Types.ObjectId(String(id))) } } },
    { $group: { _id: '$school', bytes: { $sum: '$bytes' } } },
    { $match: { bytes: { $gt: capacity(plan) } } }, { $limit: 1 }
  ]).session(tx);
  if (over.length) reject(409, 'Tracked files exceed this storage limit. Clear files before reducing the plan.');
}
async function upload(bytes, type, operation) {
  const owner = context.getStore();
  if (!owner) return operation();
  let file;
  await mongoose.connection.transaction(async tx => { file = await reserve(tx, owner, bytes, type); });
  let result;
  try {
    result = await operation(file.id);
    if (!result?.url || !result.publicId) throw new Error('The storage provider did not confirm the uploaded file.');
    await File.updateOne({ _id: file.id }, { $set: { url: result.url, publicId: result.publicId, resource: result.resource,
      state: 'stored' } }, { runValidators: true });
    return result;
  } catch (err) {
    // A transport timeout cannot prove the object was never stored.
    if (!result && (err.noUpload || (err.http_code >= 400 && err.http_code < 500))) await File.deleteOne({ _id: file.id });
    else await File.updateOne({ _id: file.id }, { $set: { state: 'review' } });
    throw err;
  }
}
async function tracked(url) {
  const owner = context.getStore();
  const file = await File.findOne({ url }).select('+publicId');
  if (file && (!owner || String(file.school) !== String(owner.school))) reject(403, 'File belongs to another campus.');
  return file;
}

module.exports = { File, scoped, reserve, summary, capacity, checkReduction, upload, tracked };
