const test = require('node:test');
const assert = require('node:assert/strict');
require('dotenv').config();
const crypto = require('node:crypto');
const mongoose = require('mongoose');
const User = require('../models/User');
const LoginActivity = require('../models/LoginActivity');

test('live auth APIs accept case-insensitive email, validate credentials, and revoke logout sessions', {
  skip: process.env.RUN_AUTH_HTTP_INTEGRATION !== '1'
}, async () => {
  assert.equal(process.env.NODE_ENV, 'development', 'Refusing to create auth fixtures outside development');
  assert.ok(process.env.MONGODB_URI && process.env.JWT_SECRET);
  const suffix = `authit${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  const email = `${suffix}@example.com`;
  const registrationEmail = `${suffix}reg@example.com`;
  let user;
  let registeredUser;
  await mongoose.connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 15000, connectTimeoutMS: 15000 });

  try {
    user = await User.create({ name: 'Auth Integration', email, password: 'AuthTestPassword123!', role: 'student', isActive: true });
    const base = `http://127.0.0.1:${process.env.PORT || 5000}/api/auth`;
    const superAdminRegistration = await fetch(`${base}/register`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Privilege Escalation Attempt', email: registrationEmail,
        password: 'AuthTestPassword123!', role: 'super_admin'
      })
    });
    assert.equal(superAdminRegistration.status, 403, 'public registration must reject privileged roles');
    assert.equal(await User.exists({ email: registrationEmail }), null, 'rejected registration must not create an account');
    console.log('PASS public super_admin registration rejected: HTTP 403');

    const registration = await fetch(`${base}/register`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Auth Registration', email: registrationEmail, password: 'AuthTestPassword123!' })
    });
    assert.equal(registration.status, 201, 'valid student registration should succeed');
    const registrationBody = await registration.json();
    assert.equal(registrationBody.user.role, 'student', 'public registration defaults to student');
    registeredUser = await User.findById(registrationBody.user.id);
    console.log('PASS student registration: HTTP 201');

    const duplicateRegistration = await fetch(`${base}/register`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Duplicate Registration', email: registrationEmail.toUpperCase(), password: 'AuthTestPassword123!' })
    });
    assert.equal(duplicateRegistration.status, 400, 'duplicate email registration should be rejected case-insensitively');
    console.log('PASS case-insensitive duplicate registration rejected: HTTP 400');

    const invalid = await fetch(`${base}/login`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier: email.toUpperCase(), password: 'WrongPassword123!' })
    });
    assert.equal(invalid.status, 401, 'invalid credentials must be rejected');
    console.log('PASS invalid credentials: HTTP 401');

    const login = await fetch(`${base}/login`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier: email.toUpperCase(), password: 'AuthTestPassword123!' })
    });
    assert.equal(login.status, 200, 'valid case-insensitive email login');
    const loginBody = await login.json();
    assert.ok(loginBody.token);
    console.log('PASS valid uppercase-email login: HTTP 200');

    user.isActive = false;
    await user.save({ validateBeforeSave: false });
    const inactiveLogin = await fetch(`${base}/login`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier: email, password: 'AuthTestPassword123!' })
    });
    assert.equal(inactiveLogin.status, 401, 'inactive accounts must not authenticate');
    user.isActive = true;
    await user.save({ validateBeforeSave: false });
    console.log('PASS deactivated account login rejected: HTTP 401');

    const beforeDisable = await fetch(base + '/me', { headers: { Authorization: 'Bearer ' + loginBody.token } });
    assert.equal(beforeDisable.status, 401, 'reactivation must not restore old sessions');
    const reactivated = await fetch(base + '/login', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier: email, password: 'AuthTestPassword123!' })
    });
    assert.equal(reactivated.status, 200);
    const authHeaders = { Authorization: 'Bearer ' + (await reactivated.json()).token };
    const me = await fetch(`${base}/me`, { headers: authHeaders });
    assert.equal(me.status, 200, 'new token must load authenticated user');
    console.log('PASS authenticated /me: HTTP 200');

    const logout = await fetch(`${base}/logout`, { method: 'POST', headers: authHeaders });
    assert.equal(logout.status, 200, 'logout should revoke token family');
    console.log('PASS logout: HTTP 200');

    const afterLogout = await fetch(`${base}/me`, { headers: authHeaders });
    assert.equal(afterLogout.status, 401, 'revoked token must no longer access protected API');
    console.log('PASS revoked token /me: HTTP 401');

    const secondLogin = await fetch(`${base}/login`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier: email, password: 'AuthTestPassword123!' })
    });
    assert.equal(secondLogin.status, 200);
    const secondLoginBody = await secondLogin.json();
    const invalidReset = await fetch(`${base}/reset-password/not-a-valid-token`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password: 'AuthResetPassword456!' })
    });
    assert.equal(invalidReset.status, 400, 'invalid password reset token must be rejected');

    const expiredToken = crypto.randomBytes(32).toString('hex');
    user.resetPasswordToken = crypto.createHash('sha256').update(expiredToken).digest('hex');
    user.resetPasswordExpire = new Date(Date.now() - 1000);
    await user.save({ validateBeforeSave: false });
    const expiredReset = await fetch(`${base}/reset-password/${expiredToken}`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password: 'AuthResetPassword456!' })
    });
    assert.equal(expiredReset.status, 400, 'expired password reset token must be rejected');

    const resetToken = crypto.randomBytes(32).toString('hex');
    user.resetPasswordToken = crypto.createHash('sha256').update(resetToken).digest('hex');
    user.resetPasswordExpire = new Date(Date.now() + 5 * 60 * 1000);
    await user.save({ validateBeforeSave: false });

    const resetOnce = () => fetch(base + '/reset-password/' + resetToken, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password: 'AuthResetPassword456!' })
    });
    const attempts = await Promise.all([resetOnce(), resetOnce()]);
    assert.deepEqual(attempts.map(r => r.status).sort(), [200, 400], 'a reset token works exactly once');
    const reset = attempts.find(r => r.ok);
    assert.equal(reset.status, 200, 'valid password reset token must update the password');
    const resetBody = await reset.json();
    const staleAfterReset = await fetch(`${base}/me`, {
      headers: { Authorization: `Bearer ${secondLoginBody.token}` }
    });
    assert.equal(staleAfterReset.status, 401, 'password reset must revoke pre-reset sessions');
    const activeAfterReset = await fetch(`${base}/me`, {
      headers: { Authorization: `Bearer ${resetBody.token}` }
    });
    assert.equal(activeAfterReset.status, 200, 'reset response token must be current');
    const headers = { Authorization: 'Bearer ' + resetBody.token, 'Content-Type': 'application/json' };
    const change = body => fetch(base.replace('/auth', '/users/change-password'), {
      method: 'PUT', headers, body: JSON.stringify(body)
    });
    const newPassword = 'AfterChange789!';
    for (const currentPassword of [undefined, 'wrong', {}, null]) {
      assert.equal((await change({ currentPassword, newPassword })).status, 400);
    }
    assert.equal((await fetch(base + '/me', { headers })).status, 200, 'wrong current password does not sign user out');
    const currentPassword = 'AuthResetPassword456!';
    assert.equal((await change({ currentPassword, newPassword: currentPassword })).status, 400);
    await User.updateOne({ _id: user._id }, { resetPasswordToken: 'old-link', resetPasswordExpire: new Date(Date.now() + 60000) });
    const changes = await Promise.all([change({ currentPassword, newPassword }), change({ currentPassword, newPassword })]);
    assert.equal(changes.filter(r => r.ok).length, 1);
    assert.ok(changes.every(r => [200, 400, 401, 409].includes(r.status)));
    assert.equal((await fetch(base + '/me', { headers })).status, 401);
    const fresh = await User.findById(user._id).select('+password +resetPasswordToken +resetPasswordExpire');
    assert.ok(await fresh.comparePassword(newPassword));
    assert.equal(fresh.resetPasswordToken, undefined);
    assert.equal(fresh.resetPasswordExpire, undefined);
    assert.equal(fresh.toJSON().password, undefined);
    const loginWith = password => fetch(base + '/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ identifier: email, password }) });
    assert.equal((await loginWith(currentPassword)).status, 401);
    const current = await loginWith(newPassword);
    assert.equal(current.status, 200);
    const { token } = await current.json();
    fresh.isActive = false;
    await fresh.save();
    fresh.isActive = true;
    await fresh.save();
    assert.equal((await fetch(base + '/me', { headers: { Authorization: 'Bearer ' + token } })).status, 401);
    console.log('PASS password change, single-use reset, session revocation and reactivation');
  } finally {
    if (user?._id) {
      const userId = user._id;
      await LoginActivity.deleteMany({ user: userId });
      await User.deleteOne({ _id: userId });
      assert.equal(await User.exists({ _id: userId }), null, 'auth fixture user must be removed');
      assert.equal(await LoginActivity.exists({ user: userId }), null, 'auth fixture activity must be removed');
    }
    if (registeredUser?._id) {
      const registeredUserId = registeredUser._id;
      await LoginActivity.deleteMany({ user: registeredUserId });
      await User.deleteOne({ _id: registeredUserId });
      assert.equal(await User.exists({ _id: registeredUserId }), null, 'registration fixture user must be removed');
      assert.equal(await LoginActivity.exists({ user: registeredUserId }), null, 'registration fixture activity must be removed');
    }
    await mongoose.disconnect();
  }
});
