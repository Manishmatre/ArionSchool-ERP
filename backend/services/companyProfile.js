const mongoose = require('mongoose');
const { createHash } = require('node:crypto');
const School = require('../models/SchoolCampus');
const Subscription = require('../models/SchoolSubscription');
const User = require('../models/User');
const Activity = require('../models/LoginActivity');
const Ticket = require('../models/CompanyTicket');
const { effectiveModules, licensedModules, moduleKeys, evaluateAccess, subscriptionState } = require('./schoolAccess');
const { reject, wrap } = require('./companyAccess');

// Keep company decisions outside the documents editable by school operators.
const Review = mongoose.model('CompanyReview', new mongoose.Schema({
  school: { type: mongoose.Schema.Types.ObjectId, required: true },
  previous: { type: mongoose.Schema.Types.ObjectId, default: null },
  reviewer: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  version: { type: String, required: true },
  verified: { type: Boolean, required: true },
  note: { type: String, maxlength: 500, required: true }
}, { timestamps: true }).index({ school: 1, previous: 1 }, { unique: true }).index({ school: 1, createdAt: -1, _id: -1 }));

async function identity(id) {
  const school = await School.findById(id).select('name code status admin board affiliationNumber owner.name owner.email owner.mobile address subdomain customDomain domainVerified enabledModules plan planExpiresAt createdAt').lean();
  if (!school) reject(404, 'School not found.');
  const { code, name, board, affiliationNumber, owner, address } = school;
  const version = createHash('sha256').update(JSON.stringify([code, name, board, affiliationNumber,
    owner?.name, owner?.email, owner?.mobile, address?.street, address?.city, address?.state, address?.pincode, address?.country])).digest('hex');
  return { school, version };
}
const latest = school => Review.findOne({ school }).sort({ createdAt: -1, _id: -1 });
exports.verify = wrap(async (req, res) => {
  const { school, version } = await identity(req.params.id);
  const { verified, note, previous } = req.body;
  if (typeof verified !== 'boolean' || typeof note !== 'string' || !note.trim() || note.trim().length > 500) reject(400, 'Enter a review decision and a note up to 500 characters.');
  const last = await latest(school._id);
  if (req.body.version !== version || previous !== (last?.id || null)) reject(409, 'School or review changed. Refresh the profile before confirming.');
  await Review.create({ school: school._id, previous, version, reviewer: req.user._id, note: note.trim(), verified });
  res.json({ success: true, data: { verified } });
});

async function usage(model, franchise, active) {
  const [counts] = await require('../models/' + model).aggregate([
    { $match: { franchise } },
    { $group: { _id: null, total: { $sum: 1 }, active: { $sum: { $cond: [active, 1, 0] } },
      bytes: { $sum: { $bsonSize: '$$ROOT' } } } },
    { $project: { _id: 0 } }
  ]);
  return counts || { total: 0, active: 0, bytes: 0 };
}

exports.read = wrap(async (req, res) => {
  const { school, version } = await identity(req.params.id);
  const franchise = school._id;
  const active = { $eq: ['$status', 'active'] };
  const [subscription, branding, sessions, students, staff, users, admins, activity, tickets, review, events] = await Promise.all([
    Subscription.findOne({ school: franchise }).populate('plan').lean(),
    require('../models/SchoolBranding').findOne({ franchise }).select('identity.schoolName identity.shortName updatedAt').lean(),
    require('../models/AcademicSession').find({ franchise }).select('sessionName isCurrent startDate endDate').sort({ startDate: -1 }).lean(),
    usage('Student', franchise, active), usage('Staff', franchise, active), usage('User', franchise, '$isActive'),
    User.find({ franchise, role: { $in: ['school_owner','school_admin','principal','vice_principal'] } }).select('name role email isActive').sort({ name: 1 }).lean(),
    Activity.find({ franchise }).sort({ occurredAt: -1 }).limit(25).select('occurredAt eventType action resource role statusCode').lean(),
    Ticket.find({ school: franchise }).sort({ updatedAt: -1 }).limit(25).select('subject category status priority updatedAt').lean(),
    latest(franchise).populate('reviewer', 'name').lean(),
    require('../models/CompanySubscriptionEvent').find({ school: franchise }).sort({ createdAt: -1, _id: -1 })
      .limit(25).populate('actor', 'name').lean()
  ]);
  const plan = subscription ? subscription.plan : school.plan ? await require('../models/SubscriptionPlan').findById(school.plan).lean() : null;
  const missing = Boolean(subscription && !plan);
  res.json({ success: true, data: {
    ...school, subscription: subscription && { ...subscription, ...subscriptionState(subscription) }, events, branding, sessions, admins, activity, tickets,
    admin: admins.find(a => String(a._id) === String(school.admin)) || null,
    stats: { studentCount: students.total, staffCount: staff.total, userCount: users.total },
    usage: { students, staff, users, storage: await require('./companyStorage').summary(franchise, plan), bytes: students.bytes + staff.bytes + users.bytes },
    review, version, verified: Boolean(review?.verified && review.version === version),
    supportedModules: moduleKeys,
    allowedModules: missing ? [] : licensedModules(plan, subscription),
    effectiveModules: effectiveModules(school, missing ? { allowedModules: [] } : plan, missing ? null : subscription),
    accessIssue: evaluateAccess(school, subscription)?.message || (missing ? 'Assigned plan is missing.' : null)
  } });
});
