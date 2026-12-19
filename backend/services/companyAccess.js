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

const mongoose = require('mongoose');
const { ObjectId } = mongoose.Schema.Types;
const RoleBook = mongoose.model('CompanyRoleBook', new mongoose.Schema({
  _id: String, serial: Number, revision: { type: Number, default: 0 },
  custom: [{ _id: false, name: String, permissions: [String] }]
}));
const eventSchema = new mongoose.Schema({
  member: { type: ObjectId, ref: 'User' }, actor: { type: ObjectId, ref: 'User' },
  action: String, role: String, before: [String], after: [String], roles: [String], at: { type: Date, default: Date.now }
});
eventSchema.index({ member: 1, at: -1 });
const TeamEvent = mongoose.model('CompanyTeamEvent', eventSchema);
const roleLock = tx => RoleBook.findByIdAndUpdate('company', { $inc: { serial: 1 } },
  { new: true, upsert: true, session: tx, setDefaultsOnInsert: true });
const catalog = book => ({ ...templates, ...Object.fromEntries((book?.custom || []).map(role => [role.name, [...role.permissions]])) });
function validateGrants(permissions) {
  if (!Array.isArray(permissions) || !permissions.length || !permissions.every(p => grants.includes(p))) {
    reject(400, 'Select valid company permissions.');
  }
  for (const grant of permissions) {
    if (grant.includes('.') && !permissions.includes(grant.split('.')[0])) reject(400, 'Select view access for each additional permission.');
  }
  return [...new Set(permissions)];
}
function resolveRoles(selected, book) {
  const available = catalog(book);
  if (!Array.isArray(selected) || selected.length === 0 || !selected.every(name => typeof name === 'string' && Object.hasOwn(available, name))) {
    reject(400, 'Choose a company role.');
  }
  return [...new Set(selected.flatMap(name => available[name]))];
}
function profile(input, book) {
  const { job } = input;
  const roles = input.roles ?? [job];
  const inherited = resolveRoles(roles, book);
  if (roles[0] !== job || new Set(roles).size !== roles.length) reject(400, 'Check the primary and additional roles.');
  if ((roles.some(name => !Object.hasOwn(templates, name)) || input.roleRevision !== undefined) && input.roleRevision !== book.revision) {
    reject(409, 'Role definitions changed. Reload the team.');
  }
  const permissions = validateGrants(input.permissions);
  return { job, roles, permissions, added: permissions.filter(p => !inherited.includes(p)),
    excluded: inherited.filter(p => !permissions.includes(p)), department: text(input.department, 80, 'department'),
    designation: text(input.designation, 100, 'designation') };
}
const employee = { role: 'company_employee', franchise: null };
const safe = member => ({ _id: member._id, name: member.name, email: member.email, ...member.company.toObject(),
  revision: member.__v, expires: member.inviteExpires,
  status: member.isActive ? 'active' : member.inviteExpires ? (member.inviteExpires > new Date() ? 'invited' : 'expired') : 'inactive' });
const log = (tx, actor, action, item = {}) => new TeamEvent({ actor, action, ...item }).save({ session: tx });
const list = wrap(async (req, res) => {
  const [members, book, events] = await Promise.all([
    User.find(employee).select('name email company isActive +inviteExpires __v').sort({ name: 1 }),
    RoleBook.findById('company'),
    TeamEvent.find({ member: null }).sort({ at: -1 }).limit(30).populate('actor', 'name').lean()
  ]);
  res.json({ success: true, data: members.map(safe), templates: catalog(book), grants,
    custom: book?.custom || [], roleRevision: book?.revision || 0, events });
});

const roles = wrap(async (req, res) => {
  const name = text(req.body.name, 60, 'role name').replace(/\s+/g, ' ');
  if (!/^[A-Za-z][A-Za-z0-9 .&()_-]*$/.test(name) || Object.hasOwn(Object.prototype, name)) reject(400, 'Check the role name.');
  const create = req.method === 'POST';
  const remove = req.method === 'DELETE';
  const permissions = remove ? [] : validateGrants(req.body.permissions);
  let changed;
  await mongoose.connection.transaction(async tx => {
    const book = await roleLock(tx);
    if (book.revision !== req.body.revision) reject(409, 'Role settings changed. Reload the team.');
    const previous = book.custom.find(role => role.name === name);
    if (create && Object.keys(catalog(book)).some(key => key.toLowerCase() === name.toLowerCase())) reject(409, 'Role name already in use.');
    if (!create && !previous) reject(404, 'Custom role not found.');
    const before = previous ? [...previous.permissions] : [];
    if (create) book.custom.push({ name, permissions });
    else if (remove) book.custom = book.custom.filter(role => role.name !== name);
    else previous.permissions = permissions;
    const members = await User.find({ ...employee, 'company.roles': name }).select('company tokenVersion').session(tx);
    if (remove && members.length) reject(409, 'Reassign every employee before deleting this role.');
    changed = members.length;
    for (const member of members) {
      const access = member.company;
      const next = resolveRoles([...access.roles], book).filter(grant => !access.excluded.includes(grant));
      const after = validateGrants([...next, ...access.added]);
      await log(tx, req.user._id, 'role updated', { role: name, member: member._id, before: access.permissions, after, roles: access.roles });
      await User.updateOne({ _id: member._id, ...employee },
        { $set: { 'company.permissions': after }, $inc: { tokenVersion: 1, __v: 1 } }, { session: tx });
    }
    book.revision++;
    await book.save({ session: tx });
    await log(tx, req.user._id, create ? 'created' : remove ? 'removed' : 'updated', { role: name, before, after: permissions });
  });
  res.status(create ? 201 : 200).json({ success: true, changed });
});

const hash = token => crypto.createHash('sha256').update(token).digest('hex');
const issue = member => {
  const token = crypto.randomBytes(32).toString('hex');
  member.inviteHash = hash(token);
  member.inviteExpires = new Date(Date.now() + 48 * 3600000);
  return token;
};

const deliver = require('./companyInviteMail');
async function invited(res, member, token, actor, status) {
  const mail = await deliver(member.email, token);
  await log(null, actor, 'email ' + mail, { member: member._id });
  res.status(status).json({ success: true, data: safe(member), token, mail });
}
const invite = wrap(async (req, res) => {
  let member, token;
  await mongoose.connection.transaction(async tx => {
    const book = await roleLock(tx);
    member = new User({ name: text(req.body.name, 100, 'name'), email: text(req.body.email, 250, 'email').toLowerCase(),
      role: 'company_employee', company: profile(req.body, book), isActive: false, password: crypto.randomBytes(36).toString('hex') });
    token = issue(member);
    await member.save({ session: tx });
    await log(tx, req.user._id, 'invited', { member: member._id, after: member.company.permissions, roles: member.company.roles });
  });
  await invited(res, member, token, req.user._id, 201);
});
const change = wrap(async (req, res) => {
  let member, token;
  await mongoose.connection.transaction(async tx => {
    const book = await roleLock(tx);
    member = await User.findOne({ ...employee, _id: req.params.id }).select('+inviteExpires +inviteHash').session(tx);
    if (!member) reject(404, 'Employee unavailable.');
    if (req.body.revision !== undefined && req.body.revision !== member.__v) reject(409, 'This employee changed. Reload the team.');
    const before = [...member.company.permissions];
    const action = req.body.action;
    if (action === 'invite') {
      if (member.isActive) reject(409, 'Active employees do not need an invitation.');
      token = issue(member);
    } else if (action === 'disable') {
      member.inviteExpires = member.inviteHash = undefined;
      member.isActive = false;
    } else if (action === 'edit') {
      member.name = text(req.body.name, 100, 'name');
      member.company = profile(req.body, book);
    } else reject(400, 'Unknown employee action.');
    member.increment();
    if (!member.isModified('isActive')) member.$inc('tokenVersion', 1);
    await member.save({ session: tx });
    await log(tx, req.user._id, { edit: 'access changed', invite: 'reinvited', disable: 'disabled' }[action],
      { member: member._id, before, after: action === 'disable' ? [] : member.company.permissions, roles: member.company.roles });
  });
  if (token) return invited(res, member, token, req.user._id, 200);
  res.json({ success: true, data: safe(member) });
});

const activate = wrap(async (req, res) => {
  const { token, password } = req.body;
  if (typeof token !== 'string' || !/^[a-f0-9]{64}$/.test(token) || typeof password !== 'string' ||
      password.trim().length < 10 || Buffer.byteLength(password) > 72) reject(400, 'Check the invitation and use a password of 10–72 bytes.');
  const filter = { ...employee, inviteHash: hash(token), isActive: false, inviteExpires: { $gt: new Date() } };
  const target = await User.exists(filter);
  if (!target) reject(409, 'Invitation expired or already used.');
  const encoded = await bcrypt.hash(password, 10);
  await mongoose.connection.transaction(async tx => {
    filter.inviteExpires.$gt = new Date();
    const result = await User.updateOne({ ...filter, _id: target._id }, { $set: { password: encoded, isActive: true },
      $inc: { tokenVersion: 1, __v: 1 }, $unset: { inviteHash: 1, inviteExpires: 1, resetPasswordToken: 1, resetPasswordExpire: 1 } }, { session: tx });
    if (!result.modifiedCount) reject(409, 'Invitation expired or already used.');
    await log(tx, target._id, 'activated', { member: target._id });
  });
  res.json({ success: true });
});
const history = wrap(async (req, res) => {
  const user = await User.findOne({ ...employee, _id: req.params.id }).select('_id');
  if (!user) reject(404, 'Employee unavailable.');
  const data = await LoginActivity.find({ user: user._id }).sort({ occurredAt: -1 }).limit(50)
    .select('occurredAt eventType path httpMethod statusCode').lean();
  const access = await TeamEvent.find({ member: user._id }).sort({ at: -1 }).limit(100).populate('actor','name').lean();
  res.json({ success: true, data, access });
});
const session = wrap(async (req, res) => {
  const user = req.user;
  if (user.role !== 'super_admin' && (user.role !== 'company_employee' || user.franchise || !user.company?.permissions?.length)) {
    reject(403, 'A company account is required.');
  }
  res.json({ success: true, user: { _id: user._id, name: user.name, email: user.email, role: user.role,
    permissions: user.company?.permissions || [], job: user.company?.job || 'Super administrator' } });
});

module.exports = { allowed, permit, wrap, reject, text, roles, invite, activate, list, change, session, history };
