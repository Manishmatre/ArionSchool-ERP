const crypto = require('node:crypto');
const bcrypt = require('bcryptjs');
const User = require('../models/User');
const LoginActivity = require('../models/LoginActivity');

const templates = {
  'Operations manager': ['overview', 'reports', 'reports.schedule', 'support', 'support.all', 'support.manage', 'sales', 'sales.all', 'sales.edit'],
  'Sales manager': ['sales', 'sales.all', 'sales.edit'],
  'Sales executive': ['sales', 'sales.edit'],
  'Support manager': ['support', 'support.all', 'support.manage'],
  'Support executive': ['support', 'support.manage'],
  'Finance manager': ['finance', 'finance.write', 'reports', 'reports.schedule'],
  'Finance executive': ['finance'],
  'Technical administrator': ['health', 'support'],
  Developer: ['health'],
  'Read-only auditor': ['overview', 'reports', 'finance', 'health']
};
const grants = [...new Set(Object.values(templates).flat())];
const allowed = (actor, action) => actor.role === 'super_admin' ||
  (actor.role === 'company_employee' && !actor.franchise && actor.company?.permissions?.includes(action));
function permit(...actions) {
  return (req, res, next) => actions.some(action => allowed(req.user, action))
    ? next() : res.status(403).json({ success: false, message: 'Company permission required.' });
}
function reject(statusCode, message) { throw Object.assign(new Error(message), { statusCode }); }
const wrap = fn => async (req, res, next) => {
  try {
    res.set('Cache-Control', 'private, no-store');
    await fn(req, res);
  } catch (err) {
    if (err.code === 11000 || ['VersionError', 'DocumentNotFoundError'].includes(err.name)) return res.status(409).json({ success: false, message: 'Record already exists or has changed. Refresh and try again.' });
    if (['ValidationError','CastError'].includes(err.name)) return res.status(400).json({ success: false, message: 'Check the submitted details.' });
    if (err.statusCode && err.statusCode < 500) return res.status(err.statusCode).json({ success: false, message: err.message });
    next(err);
  }
};
function text(value, length, name) {
  if (typeof value !== 'string' || !value.trim() || value.trim().length > length) reject(400, 'Check ' + name + '.');
  return value.trim();
}
function profile(input) {
  const { permissions, job } = input;
  if (!Object.hasOwn(templates, job) || !Array.isArray(permissions) || !permissions.length ||
      !permissions.every(p => grants.includes(p))) reject(400, 'Choose a role and valid permissions.');
  for (const permission of permissions) {
    if (permission.includes('.') && !permissions.includes(permission.split('.')[0])) reject(400, 'Select view access for each additional permission.');
  }
  return { job, permissions: [...new Set(permissions)], department: text(input.department, 80, 'department'),
    designation: text(input.designation, 100, 'designation') };
}
const hash = token => crypto.createHash('sha256').update(token).digest('hex');
const employee = { role: 'company_employee', franchise: null };
const safe = member => ({ _id: member._id, name: member.name, email: member.email, ...member.company.toObject(),
  status: member.isActive ? 'active' : member.inviteExpires ? (member.inviteExpires > new Date() ? 'invited' : 'expired') : 'inactive' });

const list = wrap(async (req, res) => {
  const members = await User.find(employee).select('name email company isActive +inviteExpires').sort({ name: 1 });
  res.json({ success: true, data: members.map(safe), templates, grants });
});
const issue = member => {
  const token = crypto.randomBytes(32).toString('hex');
  member.inviteHash = hash(token);
  member.inviteExpires = new Date(Date.now() + 48 * 3600000);
  return token;
};
const invite = wrap(async (req, res) => {
  const member = new User({ name: text(req.body.name, 100, 'name'), email: text(req.body.email, 250, 'email').toLowerCase(),
    role: 'company_employee', company: profile(req.body), isActive: false,
    password: crypto.randomBytes(36).toString('hex') });
  const token = issue(member);
  await member.save();
  res.status(201).json({ success: true, data: safe(member), token });
});
const change = wrap(async (req, res) => {
  const member = await User.findOne({ ...employee, _id: req.params.id }).select('+inviteExpires +inviteHash');
  if (!member) reject(404, 'Employee unavailable.');
  let token;
  switch (req.body.action) {
    case 'invite':
      if (member.isActive) reject(409, 'Active employees do not need an invitation.');
      token = issue(member);
      break;
    case 'disable':
      member.inviteExpires = member.inviteHash = undefined;
      member.isActive = false;
      break;
    case 'edit':
      member.name = text(req.body.name, 100, 'name');
      member.company = profile(req.body);
      break;
    default: reject(400, 'Unknown employee action.');
  }
  // Prevent a stale invitation update from superseding concurrent activation.
  member.$where = { role: 'company_employee', tokenVersion: member.tokenVersion, isActive: member.isActive };
  if (req.body.action === 'disable') delete member.$where.isActive;
  member.increment();
  if (!member.isModified('isActive')) member.$inc('tokenVersion', 1);
  await member.save();
  res.json({ success: true, data: safe(member), token });
});
const activate = wrap(async (req, res) => {
  const { token, password } = req.body;
  if (typeof token !== 'string' || !/^[a-f0-9]{64}$/.test(token) || typeof password !== 'string' ||
      password.trim().length < 10 || Buffer.byteLength(password) > 72) reject(400, 'Check the invitation and use a password of 10–72 bytes.');
  const filter = { ...employee, inviteHash: hash(token), isActive: false, inviteExpires: { $gt: new Date() } };
  if (!await User.exists(filter)) reject(409, 'Invitation expired or already used.');
  const encoded = await bcrypt.hash(password, 10);
  filter.inviteExpires.$gt = new Date();
  const result = await User.updateOne(filter, { $set: { password: encoded, isActive: true },
    $inc: { tokenVersion: 1, __v: 1 }, $unset: { inviteHash: 1, inviteExpires: 1, resetPasswordToken: 1, resetPasswordExpire: 1 } });
  if (!result.modifiedCount) reject(409, 'Invitation expired or already used.');
  res.json({ success: true });
});
const history = wrap(async (req, res) => {
  const user = await User.findOne({ ...employee, _id: req.params.id }).select('_id');
  if (!user) reject(404, 'Employee unavailable.');
  const data = await LoginActivity.find({ user: user._id }).sort({ occurredAt: -1 }).limit(50)
    .select('occurredAt eventType path httpMethod statusCode').lean();
  res.json({ success: true, data });
});
const session = wrap(async (req, res) => {
  const user = req.user;
  if (user.role !== 'super_admin' && (user.role !== 'company_employee' || user.franchise || !user.company?.permissions?.length)) {
    reject(403, 'A company account is required.');
  }
  res.json({ success: true, user: { _id: user._id, name: user.name, email: user.email, role: user.role,
    permissions: user.company?.permissions || [], job: user.company?.job || 'Super administrator' } });
});

module.exports = { allowed, permit, wrap, reject, text, invite, activate, list, change, session, history };
