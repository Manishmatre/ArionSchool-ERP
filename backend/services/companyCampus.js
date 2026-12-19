const mongoose = require('mongoose');
const { randomBytes, createHash } = require('node:crypto');
const { Branch, Invitation, Event } = require('../models/CompanyCampus');
const School = require('../models/SchoolCampus');
const Subscription = require('../models/SchoolSubscription');
const User = require('../models/User');
const { evaluateAccess } = require('./schoolAccess');
const { reject, wrap, text } = require('./companyAccess');

const hash = value => createHash('sha256').update(value).digest('hex');
const id = value => {
  if (!mongoose.isObjectIdOrHexString(value)) reject(400, 'Select a valid campus or account.');
  return String(value);
};
const fields = 'name code address.city status';
async function lock(tx, schoolId) {
  const school = await School.findByIdAndUpdate(id(schoolId), { $inc: { academicRevision: 1 } },
    { session: tx, timestamps: false, new: true });
  if (!school) reject(404, 'Campus not found.');
  return school;
}
async function contract(school, tx) {
  return Subscription.findOne({ school }).session(tx).populate('plan', 'maxCampuses billingCycle').lean();
}
async function available(tx, school) {
  const sub = await contract(school._id, tx);
  if ((sub && !sub.plan) || evaluateAccess(school, sub)) reject(409, 'Restore campus access before making this assignment.');
  return sub;
}
function record(tx, actor, school, action, summary, extra = {}) {
  return new Event({ school, actor: actor._id, actorName: actor.name, action, summary, ...extra }).save({ session: tx });
}
async function mainOf(school, tx) {
  return String((await Branch.findById(school).session(tx).lean())?.main || school);
}
const overview = wrap(async (req, res) => {
  const school = id(req.params.id);
  const page = Number(req.query.page ?? 1);
  if (!Number.isSafeInteger(page) || page < 1 || page > 100000) reject(400, 'Invalid history page.');
  const main = await mainOf(school);
  const children = await Branch.distinct('_id', { main });
  const [campuses, sub, invitations, events, total] = await Promise.all([
    School.find({ _id: { $in: [main, ...children] } }).select(fields).sort({ name: 1 }).lean(),
    contract(main),
    Invitation.find({ status: 'pending', $or: [{ school }, { source: school }] })
      .select('name email school expiresAt revision source sourceUser').sort({ createdAt: -1 }).lean(),
    Event.find({ school }).sort({ createdAt: -1, _id: -1 }).skip((page - 1) * 10).limit(10).lean(),
    Event.countDocuments({ school })
  ]);
  if (!campuses.some(c => String(c._id) === school)) reject(404, 'Campus not found.');
  res.json({ success: true, data: { main, campuses, capacity: sub?.plan?.maxCampuses || 1,
    invitations, events, page, pages: Math.ceil(total / 10) } });
});
const lookup = wrap(async (req, res) => {
  const code = text(req.query.code, 32, 'campus code').toUpperCase();
  const candidate = await School.findOne({ code }).select(fields);
  if (!candidate) reject(404, 'No school has that code.');
  if (candidate.id === id(req.params.id) || await Branch.exists({ $or: [{ main: candidate._id }, { _id: candidate._id }] })) {
    reject(409, 'Choose a different, unlinked school.');
  }
  res.json({ success: true, data: candidate });
});

const changeBranch = wrap(async (req, res) => {
  const main = id(req.params.id);
  const child = id(req.params.child);
  if (main === child) reject(400, 'A school cannot be its own branch.');
  const linking = req.method === 'PUT';
  await mongoose.connection.transaction(async tx => {
    const schools = {};
    for (const key of [main, child].sort()) schools[key] = await lock(tx, key);
    const root = schools[main], branch = schools[child];
    if (req.body.code !== branch.code) reject(409, 'Campus code changed. Check the campus again.');
    if (linking) {
      if (await Branch.exists({ $or: [{ _id: { $in: [main, child] } }, { main: child }] }).session(tx)) {
        reject(409, 'These campuses already belong to a group.');
      }
      const sub = await available(tx, root);
      await available(tx, branch);
      const used = 1 + await Branch.countDocuments({ main }).session(tx);
      if (used >= (sub?.plan?.maxCampuses || 1)) reject(409, 'The main school plan has no free campus slots.');
      await new Branch({ _id: child, main }).save({ session: tx });
    } else {
      if (!(await Branch.deleteOne({ _id: child, main }, { session: tx })).deletedCount) reject(409, 'Campus link has changed.');
      // An old move must never reactivate after a later relink.
      const moves = await Invitation.find({ status: 'pending', sourceUser: { $exists: true },
        $or: [{ school: child }, { source: child }] }).session(tx);
      for (const move of moves) {
        await Invitation.updateOne({ _id: move._id }, { $set: { status: 'revoked' }, $unset: { digest: 1, pendingEmail: 1, pendingMove: 1 } }, { session: tx });
        await traceInvite(tx, req.user, move, 'Move revoked on detachment');
      }
    }
    const action = linking ? 'Campus linked' : 'Campus detached';
    for (const [school, related] of [[root, branch], [branch, root]]) {
      await record(tx, req.user, school._id, action, root.code + ' / ' + branch.code, { related: related._id });
    }
  });
  res.json({ success: true });
});

const transfer = wrap(async (req, res) => {
  const { primary, account, keepPrevious } = req.body;
  if (typeof keepPrevious !== 'boolean') reject(400, 'Choose how to handle the previous administrator.');
  await mongoose.connection.transaction(async tx => {
    const school = await lock(tx, req.params.id);
    await available(tx, school);
    if ((school.admin?.toString() || null) !== primary || account === primary) reject(409, 'The primary administrator changed. Refresh the profile.');
    const next = await User.findOne({ _id: id(account), franchise: school._id, role: 'school_admin', isActive: true }).session(tx);
    if (!next) reject(409, 'Choose an active school administrator from this campus.');
    let previous;
    if (primary) {
      previous = await User.findOne({ _id: primary, franchise: school._id,
        role: { $in: ['school_admin','school_owner','principal','franchise_admin'] } }).session(tx);
      if (!previous) reject(409, 'The current assignment requires review.');
      if (!keepPrevious) previous.isActive = false;
    }
    for (const user of [previous, next].filter(Boolean)) {
      if (!user.isModified('isActive')) user.$inc('tokenVersion', 1);
      user.set({ resetPasswordToken: undefined, resetPasswordExpire: undefined });
      user.markModified('resetPasswordToken');
      user.markModified('resetPasswordExpire');
      await user.save({ session: tx });
    }
    school.admin = next._id;
    await school.save({ session: tx });
    const from = previous ? previous.name + (previous.isActive ? ' (retained)' : ' (disabled)') : 'Unassigned';
    await record(tx, req.user, school._id, 'Primary administrator changed', from + ' → ' + next.name,
      { previous: previous?._id, account: next._id });
  });
  res.json({ success: true });
});

async function checkSource(tx, invitation) {
  const { school, source, sourceUser, sourceVersion } = invitation;
  const origin = await lock(tx, source);
  if (String(source) === String(school) || await mainOf(source, tx) !== await mainOf(school, tx)) {
    reject(409, 'Reassignment requires two linked campuses.');
  }
  const current = await User.findOne({ _id: sourceUser, franchise: source, role: 'school_admin', isActive: true }).session(tx);
  if (!current || current.id === String(origin.admin) || (!invitation.isNew && current.tokenVersion !== sourceVersion)) {
    reject(409, 'Only an unchanged secondary administrator can move. Revoke the invitation and check the source account.');
  }
  return current;
}
function issue(invitation, actor) {
  const token = randomBytes(32).toString('hex');
  invitation.digest = hash(token);
  invitation.expiresAt = new Date(Date.now() + 48 * 3600000);
  invitation.issuedBy = actor._id;
  return token;
}
async function traceInvite(tx, actor, item, action) {
  const fields = { invitation: item._id, account: item.account, related: item.source };
  await record(tx, actor, item.school, action, item.name + ' · ' + item.email, fields);
  if (item.source) await record(tx, actor, item.source, action, item.name + ' · reassignment',
    { ...fields, related: item.school, account: item.sourceUser });
}
const invite = wrap(async (req, res) => {
  const email = text(req.body.email, 180, 'email').toLowerCase();
  if (!User.schema.path('email').options.match[0].test(email)) reject(400, 'Enter a valid account email.');
  let data;
  await mongoose.connection.transaction(async tx => {
    const school = await lock(tx, req.params.id);
    await available(tx, school);
    if (await User.exists({ email }).session(tx)) reject(409, 'Use a new login email. Existing logins stay with their school.');
    const item = new Invitation({ school: school._id, email });
    if (req.body.sourceUser || req.body.source) {
      item.source = id(req.body.source);
      item.sourceUser = id(req.body.sourceUser);
      const account = await checkSource(tx, item);
      item.sourceVersion = account.tokenVersion;
      item.name = account.name;
    } else item.name = text(req.body.name, 90, 'administrator name');
    item.pendingEmail = school.id + ':' + email;
    if (item.sourceUser) item.pendingMove = item.sourceUser;
    const token = issue(item, req.user);
    await item.save({ session: tx });
    await traceInvite(tx, req.user, item, 'Administrator invited');
    data = { token, expiresAt: item.expiresAt };
  });
  res.status(201).json({ success: true, ...data });
});
const revise = wrap(async (req, res) => {
  const revoke = req.method === 'DELETE';
  let data;
  await mongoose.connection.transaction(async tx => {
    const school = await lock(tx, req.params.id);
    const item = await Invitation.findOne({ _id: id(req.params.invitation), school: school._id,
      status: 'pending', revision: req.body.revision }).session(tx);
    if (!item || item.revision !== req.body.revision) reject(409, 'Invitation changed. Refresh the profile.');
    item.revision++;
    let token;
    if (revoke) {
      item.status = 'revoked';
      for (const key of ['digest','pendingEmail','pendingMove']) {
        item.set(key, undefined);
        item.markModified(key);
      }
    } else {
      await available(tx, school);
      if (item.source) await checkSource(tx, item);
      if (await User.exists({ email: item.email }).session(tx)) reject(409, 'This login already exists. Revoke the invitation.');
      token = issue(item, req.user);
    }
    await item.save({ session: tx });
    await traceInvite(tx, req.user, item, revoke ? 'Invitation revoked' : 'Invitation replaced');
    data = { token, expiresAt: item.expiresAt };
  });
  res.json({ success: true, ...data });
});
const activate = wrap(async (req, res) => {
  const { token, password } = req.body;
  if (typeof token !== 'string' || !/^[a-f0-9]{64}$/.test(token) || typeof password !== 'string' ||
      password.trim().length < 10 || Buffer.byteLength(password) > 72) reject(400, 'Use a valid invitation and a password of 10–72 bytes.');
  await mongoose.connection.transaction(async tx => {
    const item = await Invitation.findOneAndUpdate({ digest: hash(token), expiresAt: { $gt: new Date() }, status: 'pending' },
      { $set: { status: 'accepted' }, $unset: { digest: 1, pendingEmail: 1, pendingMove: 1 } }, { session: tx, new: true });
    if (!item) reject(400, 'This invitation is invalid or expired.');
    const school = await lock(tx, item.school);
    await available(tx, school);
    const previous = item.source && await checkSource(tx, item);
    const user = new User({ name: item.name, email: item.email, franchise: item.school, password, role: 'school_admin', isActive: true });
    await user.save({ session: tx });
    if (previous) {
      previous.isActive = false;
      await previous.save({ session: tx });
    }
    item.account = user._id;
    await item.save({ session: tx });
    await traceInvite(tx, user, item, previous ? 'Administrator reassigned' : 'Administrator activated');
  });
  res.json({ success: true });
});

module.exports = { record, lock, overview, lookup, changeBranch, transfer, invite, revise, activate };
