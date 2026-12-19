const { track } = require('./companyWorkerHistory');
const mongoose = require('mongoose');
const Notification = require('../models/Notification');
const User = require('../models/User');
const Campus = require('../models/SchoolCampus');
const { getSchoolTenantId } = require('../utils/tenantAccess');
const administrators = ['school_owner', 'school_admin', 'franchise_admin', 'principal', 'vice_principal'];
const scopedId = value => mongoose.isObjectIdOrHexString(value);
const reject = (message, status = 400) => { throw Object.assign(new Error(message), { publicStatus: status }); };
const route = handler => async (req, res, next) => {
  try { await handler(req, res); } catch (error) {
    if (error.publicStatus) return res.status(error.publicStatus).json({ success: false, message: error.message });
    next(error);
  }
};
const manager = actor => {
  if (actor.role === 'super_admin') return { origin: 'company', isPlatformGlobal: true };
  const school = getSchoolTenantId(actor);
  if (!school || !administrators.includes(actor.role)) reject('School administration access required', 403);
  return { origin: 'school', school, isPlatformGlobal: false };
};

// Use one audience policy in inbox, student dashboard, unread counts and all receipts.
// A legacy row with no scope can only be an explicit direct notice or a platform announcement.
function visible(actor) {
  const school = getSchoolTenantId(actor);
  const user = actor._id;
  if (!school || !user) return { _id: { $in: [] } };
  const roles = ['all'];
  if (actor.role === 'student') roles.push('students');
  if (administrators.includes(actor.role)) roles.push('school_admins', 'franchise_admins');
  const audience = [
    { recipients: { $in: roles } },
    { recipients: 'specific_users', specificUsers: user }
  ];
  const rules = [
    { school, origin: { $in: ['school','system'] }, isPlatformGlobal: false, $or: audience },
    { origin: { $exists: false }, school: null, recipients: 'specific_users', specificUsers: user }
  ];
  if (administrators.includes(actor.role)) rules.push({
    origin: { $exists: false }, recipients: 'specific_franchise', specificFranchise: school
  });
  if (!actor.mutePlatformAnnouncements) rules.push({
    isPlatformGlobal: true, school: null, recipients: { $in: roles }
  });
  return { archivedAt: null, status: 'sent', $or: rules };
}
const details = 'title message priority category type link sentAt createdAt isPlatformGlobal';
const inboxSelect = actor => ({ ...Object.fromEntries(details.split(' ').map(key => [key, 1])),
  readBy: { $elemMatch: { user: actor._id } } });
function present(row) {
  const { readBy, ...data } = row;
  return { ...data, isRead: Boolean(readBy?.length) };
}
async function inbox(actor, limit = 50) {
  const rows = await Notification.find(visible(actor)).select(inboxSelect(actor)).sort({ sentAt: -1, _id: -1 }).limit(limit).lean();
  return rows.map(present);
}

function validLink(link) {
  if (typeof link !== 'string' || link.length > 1000 || /[\s\\]/.test(link)) return false;
  if (!link || /^\/(?!\/)/.test(link)) return true;
  try {
    const target = new URL(link);
    return target.protocol === 'https:' && !target.username && !target.password;
  } catch { return false; }
}
async function draft(actor, body, broadcast = false) {
  const scope = manager(actor);
  const { title, message, priority = 'medium', category = 'general', link = '', scheduledFor, sendVia } = body;
  const type = broadcast ? 'announcement' : body.type || 'info';
  const recipients = body.recipients || (broadcast ? 'school_admins' : 'all');
  if (typeof title !== 'string' || !title.trim() || title.length > 150 ||
      typeof message !== 'string' || !message.trim() || message.length > 4000 ||
      !Notification.schema.path('priority').enumValues.includes(priority) ||
      !Notification.schema.path('type').enumValues.includes(type) ||
      !Notification.schema.path('category').enumValues.includes(category) || !validLink(link)) {
    reject('Check the title, message, priority, category and action URL');
  }
  if (sendVia?.email || sendVia?.sms || sendVia?.push) reject('This channel supports in-app notices only');
  if (body.specificFranchise || !['all','school_admins','franchise_admins','students','specific_users'].includes(recipients)) {
    reject('Choose a supported audience');
  }
  let specificUsers = [];
  if (recipients === 'specific_users') {
    const ids = body.specificUsers;
    if (!scope.school || !Array.isArray(ids) || !ids.length || ids.length > 500 || !ids.every(scopedId)) reject('Select users from your school');
    specificUsers = [...new Set(ids)];
    if (await User.countDocuments({ _id: { $in: specificUsers }, franchise: scope.school, isActive: true }) !== specificUsers.length) {
      reject('Select active users from your school');
    }
  }
  const template = broadcast && body.template === true;
  const when = scheduledFor ? new Date(scheduledFor) : null;
  if (when && (typeof scheduledFor !== 'string' || !/(?:Z|[+-]\d\d:\d\d)$/.test(scheduledFor) ||
    !Number.isFinite(+when) || +when <= Date.now() || template)) reject('Choose a future time with a time zone');
  const status = template ? 'template' : when ? 'scheduled' : broadcast ? 'sent' : 'draft';
  return { ...scope, title: title.trim(), message: message.trim(), priority, type, category, recipients, specificUsers,
    scheduledFor: when, status, sentAt: status === 'sent' ? new Date() : null, link, failure: null,
    sendVia: { email: false, push: false, sms: false }, author: actor._id, updatedAt: new Date() };
}

// No external side effect. Once the state transition commits, eligible inboxes can read the row.
async function publishDue() {
  const now = new Date();
  const due = await Notification.find({ status: 'scheduled', archivedAt: null, scheduledFor: { $lte: now },
    origin: { $in: ['school','company'] } }).select('author origin school version').sort('scheduledFor').limit(100).lean();
  let published = 0;
  let failed = 0;
  for (const row of due) {
    const company = row.origin === 'company';
    const allowed = await User.exists({ _id: row.author, isActive: true, ...(company ? { role: 'super_admin' } :
      { role: { $in: administrators }, franchise: row.school }) }) &&
      (company || await Campus.exists({ _id: row.school, status: 'active' }));
    const patch = allowed ? { status: 'sent', sentAt: new Date() } :
      { status: 'failed', failure: 'Publication requires an active authorized account and school' };
    const result = await Notification.updateOne({ _id: row._id, version: row.version, status: 'scheduled', archivedAt: null },
      { $set: { ...patch, updatedAt: new Date() }, $inc: { version: 1 } });
    if (result.modifiedCount) { if (allowed) published++; else failed++; }
  }
  return { published, failed };
}
function start() {
  let running = false;
  const tick = async () => {
    if (running) return;
    running = true;
    try { await track('notices', publishDue); } catch { console.error('Scheduled in-app notices could not be checked. Retrying next minute.'); }
    finally { running = false; }
  };
  const interval = setInterval(tick, 60000);
  interval.unref();
  tick();
  return () => clearInterval(interval);
}
module.exports = { route, manager, visible, present, inboxSelect, inbox, draft, publishDue, start, reject, scopedId };
