const mongoose = require('mongoose');
const User = require('../models/User');
const School = require('../models/SchoolCampus');
const { wrap, reject, text } = require('./companyAccess');
const { lock, record } = require('./companyCampus');

const leadershipRoles = ['school_owner','school_admin','principal','vice_principal'];
const isLeadership = (...roles) => roles.some(role => leadershipRoles.includes(role) || role === 'franchise_admin');
const managed = ['super_admin', ...leadershipRoles];

function editFields(user, body, creating = false) {
  if (creating || body.name !== undefined) user.name = text(body.name, 100, 'name');
  if (creating || body.email !== undefined) user.email = text(body.email, 180, 'email').toLowerCase();
  if (body.mobile !== undefined) {
    const mobile = String(body.mobile).replace(/[ +()-]/g, '').replace(/^91(?=\d{10}$)/, '');
    if (mobile && !/^\d{10}$/.test(mobile)) reject(400, 'Enter a ten-digit mobile number.');
    user.mobile = mobile || undefined;
  }
  if (body.isActive !== undefined) {
    if (typeof body.isActive !== 'boolean') reject(400, 'Choose an account status.');
    user.isActive = body.isActive;
  }
  if (creating || body.password) {
    if (typeof body.password !== 'string' || body.password.trim().length < 6 || Buffer.byteLength(body.password) > 72) {
      reject(400, 'Invalid password length.');
    }
    user.password = body.password;
  }
}

const safe = ({ _id, name, email, mobile, role, isActive }) => ({ _id, name, email, mobile, role, isActive });
const create = wrap(async (req, res) => {
  const { role = 'super_admin', schoolId, franchise } = req.body;
  if (!managed.includes(role)) reject(400, 'Manage other accounts in the school ERP.');
  const school = schoolId || franchise;
  if (role !== 'super_admin' && !school) reject(400, 'Choose a school.');
  let data;
  await mongoose.connection.transaction(async tx => {
    const user = new User({ role });
    if (role !== 'super_admin') user.franchise = (await lock(tx, school))._id;
    editFields(user, req.body, true);
    await user.save({ session: tx });
    if (user.franchise) await record(tx, req.user, user.franchise, 'Leadership account created',
      user.name + ' · ' + role, { account: user._id });
    data = safe(user);
  });
  res.status(201).json({ success: true, data });
});

async function load(tx, req) {
  const user = await User.findById(req.params.id).session(tx);
  if (!user) reject(404, 'User not found.');
  if (!managed.includes(user.role)) reject(403, 'Use the relevant school or company team directory.');
  if (user.franchise) await lock(tx, user.franchise);
  return user;
}

const update = wrap(async (req, res) => {
  let data;
  await mongoose.connection.transaction(async tx => {
    const user = await load(tx, req);
    const { role = user.role, schoolId, franchise, isActive } = req.body;
    if (!managed.includes(role)) reject(400, 'Manage other accounts in the school ERP.');
    if ((user.role === 'super_admin') !== (role === 'super_admin') ||
        [schoolId, franchise].some(target => target && String(target) !== String(user.franchise))) {
      reject(409, 'A login cannot change tenants or portals. Use a campus invitation.');
    }
    if (user.id === String(req.user._id) && isActive === false) reject(409, 'You cannot remove your own access.');
    if ((role !== user.role || isActive === false) && await School.exists({ admin: user._id }).session(tx)) {
      reject(409, 'Transfer the primary assignment before changing access.');
    }

    const before = user.role;
    user.role = role;
    editFields(user, req.body);
    const changes = ['name','email','mobile','password','isActive','role'].filter(k => user.isModified(k));
    await user.save({ session: tx });
    if (user.franchise && changes.length) await record(tx, req.user, user.franchise, 'Leadership account updated',
      [user.name, before === role ? role : before + ' → ' + role, user.isActive ? 'active' : 'disabled', changes.join(', ')].join(' · '),
      { account: user._id });
    data = safe(user);
  });
  res.json({ success: true, data });
});

const remove = wrap(async (req, res) => {
  if (req.params.id === String(req.user._id)) reject(400, 'You cannot delete your own account.');
  await mongoose.connection.transaction(async tx => {
    const user = await load(tx, req);
    if (await School.exists({ admin: user._id }).session(tx)) reject(409, 'Transfer the primary assignment before deletion.');
    if (user.franchise) await record(tx, req.user, user.franchise, 'Leadership account deleted',
      user.name + ' · ' + user.role, { account: user._id });
    await user.deleteOne({ session: tx });
  });
  res.json({ success: true, message: 'User deleted permanently' });
});

const reset = wrap(async (req, res) => {
  const { primary, newPassword } = req.body;
  if (typeof newPassword !== 'string' || newPassword.trim().length < 6 || Buffer.byteLength(newPassword) > 72) {
    reject(400, 'Invalid password length.');
  }
  let email;
  await mongoose.connection.transaction(async tx => {
    const school = await lock(tx, req.params.id);
    if (!school.admin || primary !== String(school.admin)) reject(409, 'The primary administrator changed. Refresh and retry.');
    const user = await User.findOne({ _id: primary, franchise: school._id,
      role: { $in: ['school_admin','principal','franchise_admin'] } }).session(tx);
    if (!user) reject(404, 'No matching administrator.');
    user.password = newPassword;
    await user.save({ session: tx });
    email = user.email;
    await record(tx, req.user, school._id, 'Administrator password reset', user.name, { account: user._id });
  });
  res.json({ success: true, message: 'Password reset for ' + email });
});

module.exports = { create, update, remove, reset, leadershipRoles, isLeadership };
