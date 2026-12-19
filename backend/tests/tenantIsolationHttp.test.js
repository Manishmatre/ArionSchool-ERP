const test = require('node:test');
const assert = require('node:assert/strict');
require('dotenv').config();
const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');
const SchoolCampus = require('../models/SchoolCampus');
const User = require('../models/User');
const Student = require('../models/Student');

const SchoolFeeReceipt = require('../models/SchoolFeeReceipt');
const FeeConcession = require('../models/FeeConcession');
const enabled = process.env.RUN_TENANT_HTTP_INTEGRATION === '1';

test('live student APIs enforce school, parent, and student ownership', { skip: !enabled }, async () => {
  assert.equal(process.env.NODE_ENV, 'development', 'Refusing to create integration fixtures outside development');
  assert.ok(process.env.MONGODB_URI && process.env.JWT_SECRET, 'Development database and JWT configuration are required');
  const dbHost = new URL(process.env.MONGODB_URI).hostname;
  const isolated = process.env.ARION_ISOLATED_TEST === '1' && dbHost === '127.0.0.1' &&
    /^\/arion_staging_[a-f0-9]{16}$/.test(new URL(process.env.MONGODB_URI).pathname);
  assert.ok(isolated || dbHost.endsWith('.mongodb.net'), 'Use an isolated local fixture or the configured development MongoDB deployment');

  const suffix = `it${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  const campusIds = [];
  const userIds = [];
  const studentIds = [];
  await mongoose.connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 15000, connectTimeoutMS: 15000 });

  try {
    const createCampus = async (side) => {
      const campus = await SchoolCampus.create({
        name: `Tenant test ${suffix} ${side}`,
        code: `${suffix.slice(-6)}${side}`.toUpperCase(),
        owner: { name: 'Integration Test', email: `${suffix}-${side}@example.com`, mobile: '9999999999' },
        address: { street: 'Test Road', city: 'Test City', state: 'Test State', pincode: '000000', country: 'India' }
      });
      campusIds.push(campus._id);
      return campus;
    };
    const campusA = await createCampus('a');
    const campusB = await createCampus('b');
    const createUser = async (role, label, campus) => {
      const user = await User.create({
        name: `Integration ${label}`,
        email: `${suffix}-${label}@example.com`,
        password: 'TenantTestPassword123!',
        role,
        franchise: campus._id,
        isActive: true
      });
      userIds.push(user._id);
      return user;
    };
    const adminA = await createUser('school_admin', 'admin-a', campusA);
    const adminB = await createUser('school_admin', 'admin-b', campusB);
    const studentUser = await createUser('student', 'student-a', campusA);
    const parentUser = await createUser('parent', 'parent-a', campusA);
    const student = await Student.create({
      user: studentUser._id,
      studentId: `IT-${suffix}-A`,
      enrollmentNumber: `ENR-${suffix}-A`,
      franchise: campusA._id,
      parent: parentUser._id,
      personalInfo: { firstName: 'Integration', lastName: 'Student' },
      contactInfo: { email: studentUser.email }
    });
    studentIds.push(student._id);
    parentUser.linkedStudents = [student._id];
    await parentUser.save();
    const otherStudentUser = await createUser('student', 'student-b', campusB);
    const otherStudent = await Student.create({
      user: otherStudentUser._id,
      studentId: `IT-${suffix}-B`,
      enrollmentNumber: `ENR-${suffix}-B`,
      franchise: campusB._id,
      personalInfo: { firstName: 'Other', lastName: 'Tenant' },
      contactInfo: { email: otherStudentUser.email }
    });
    studentIds.push(otherStudent._id);

    const tokenFor = (user) => jwt.sign({ id: user._id.toString() }, process.env.JWT_SECRET, { expiresIn: '3m' });
    const get = (user, studentId, path = '') => fetch(
      `http://127.0.0.1:${process.env.PORT || 5000}/api/students/${studentId}${path}`,
      { headers: { Authorization: `Bearer ${tokenFor(user)}` } }
    );
    const postEmpty = (user, studentId, path) => fetch(
      `http://127.0.0.1:${process.env.PORT || 5000}/api/students/${studentId}/${path}`,
      { method: 'POST', headers: { Authorization: `Bearer ${tokenFor(user)}` } }
    );
    const cases = [
      ['same-school staff profile', adminA, student._id, '', 200],
      ['cross-school staff profile', adminB, student._id, '', 403],
      ['student own profile', studentUser, student._id, '', 200],
      ['student other-school profile', studentUser, otherStudent._id, '', 403],
      ['linked parent profile', parentUser, student._id, '', 200],
      ['unlinked parent profile', parentUser, otherStudent._id, '', 403],
      ['cross-school student dashboard', adminB, student._id, '/dashboard', 403],
      ['student other-school dashboard', studentUser, otherStudent._id, '/dashboard', 403]
    ];
    for (const [label, user, studentId, path, expectedStatus] of cases) {
      const response = await get(user, studentId, path);
      assert.equal(response.status, expectedStatus, label);
      console.log(`PASS ${label}: HTTP ${response.status}`);
      await response.body?.cancel();
    }
    const writeCases = [
      ['same-school document upload reaches file validation', adminA, student._id, 'documents', 400],
      ['cross-school document upload denied', adminB, student._id, 'documents', 403],
      ['parent document upload denied', parentUser, student._id, 'documents', 403],
      ['same-school photo upload reaches file validation', adminA, student._id, 'photo', 400],
      ['cross-school photo upload denied', adminB, student._id, 'photo', 403],
      ['student other-school photo upload denied', studentUser, otherStudent._id, 'photo', 403]
    ];
    for (const [label, user, studentId, path, expectedStatus] of writeCases) {
      const response = await postEmpty(user, studentId, path);
      assert.equal(response.status, expectedStatus, label);
      console.log(`PASS ${label}: HTTP ${response.status}`);
      await response.body?.cancel();
    }

    if (isolated) {
      const owner = await createUser('school_owner', 'owner-a', campusA);
      const teacher = await createUser('teacher', 'teacher-a', campusA);
      const unrelated = await createUser('parent', 'unrelated-a', campusA);
      const unassigned = await createUser('school_admin', 'unassigned', {});
      const base = 'http://127.0.0.1:' + process.env.PORT + '/api';
      const check = async (user, path, status, body, method = body ? 'POST' : 'GET') => {
        const response = await fetch(base + path, {
          method,
          headers: { Authorization: 'Bearer ' + tokenFor(user), 'Content-Type': 'application/json' },
          body: body ? JSON.stringify(body) : undefined
        });
        const result = await response.json();
        assert.equal(response.status, status, user.role + ' ' + method + ' ' + path + ' ' + result.message);
        console.log('PASS', user.role, method, path, status);
        return result;
      };
      const receiptA = await SchoolFeeReceipt.create({
        receiptNumber: suffix + '-A', student: student._id, franchise: campusA._id, amount: 100
      });
      const receiptB = await SchoolFeeReceipt.create({
        receiptNumber: suffix + '-B', student: otherStudent._id, franchise: campusB._id, amount: 150
      });
      const receipts = '/school-fees/receipts';
      const target = '/school-fees/student/';
      await check(owner, target + student._id, 200);
      await check(owner, target + otherStudent._id, 403);
      await check(studentUser, target + otherStudent._id, 403);
      await check(parentUser, target + student._id, 200);
      await check(unrelated, target + student._id, 403);
      await check(unassigned, receipts, 403);
      await check(parentUser, receipts + '/' + receiptA._id, 200);
      await check(unrelated, receipts + '/' + receiptA._id, 403);
      await check(owner, receipts + '/' + receiptB._id, 403);
      const list = JSON.stringify(await check(owner, receipts + '?franchise=' + campusB._id, 200));
      assert.ok(list.includes(receiptA.receiptNumber) && !list.includes(receiptB.receiptNumber));
      const literal = await check(owner, receipts + '?search=.*', 200);
      assert.ok(!JSON.stringify(literal).includes(receiptA.receiptNumber));
      await check(owner, '/school-fees/collect', 403, { studentId: otherStudent._id, amount: 90 });
      await check(owner, '/school-fees/concessions', 403, { student: otherStudent._id, value: 5 });
      assert.equal(await SchoolFeeReceipt.countDocuments({ student: otherStudent._id }), 1);
      assert.equal(await FeeConcession.countDocuments({ student: otherStudent._id }), 0);
      await check(owner, '/students/' + otherStudent._id, 403, undefined, 'DELETE');
      assert.equal((await Student.findById(otherStudent._id)).status, otherStudent.status);
      await check(owner, '/subscriptions/plans', 403, {});
      await check(owner, '/campuses/' + campusB._id + '/performance', 403);
      await check(owner, '/users', 403);
      await check(studentUser, '/reports/dashboard-stats', 403);
      await check(studentUser, '/ai/insights/dashboard', 403);
      await check(parentUser, '/ai/student/summary', 403, { studentId: student._id });
      await check(owner, '/ai/student/summary/' + otherStudent._id, 404);
      await check(teacher, '/ai/student/summary/' + student._id, 404);
      await check(owner, '/ai/student/summary', 422, { studentId: student._id });
      await check(owner, '/ai/student/summary/invalid', 400);
      await verifyVisitorSockets({ base, tokenFor, owner, adminA, adminB, unrelated, check, otherStudent });
      const { isRoleAllowed, getHomeRouteForRole } = await import('../../frontend/src/utils/roles.js');
      assert.equal(getHomeRouteForRole('school_owner'), '/school/dashboard');
      assert.equal(isRoleAllowed('school_owner', ['super_admin']), false);
      assert.equal(isRoleAllowed('school_owner', ['school_admin']), true);
    }
  } finally {
    if (studentIds.length) await Student.deleteMany({ _id: { $in: studentIds } });
    if (userIds.length) await User.deleteMany({ _id: { $in: userIds } });
    if (campusIds.length) await SchoolCampus.deleteMany({ _id: { $in: campusIds } });
    await mongoose.disconnect();
  }
});

async function verifyVisitorSockets({ base, tokenFor, owner, adminA, adminB, unrelated, check, otherStudent }) {
  const { io } = require('socket.io-client');
  const { once } = require('node:events');
  const clients = [];
  const open = (user) => {
    const socket = io(new URL(base).origin, {
      auth: user ? { token: tokenFor(user) } : {},
      query: { userId: String(owner._id) },
      transports: ['websocket'], reconnection: false, timeout: 3000
    });
    clients.push(socket);
    return socket;
  };
  const wait = (socket, event) => once(socket, event, { signal: AbortSignal.timeout(5000) });
  try {
    const [err] = await wait(open(), 'connect_error');
    assert.match(err.message, /Sign in required/);
    const [local, foreign, parent, revocable] = [owner, adminB, unrelated, adminA].map(open);
    await Promise.all(clients.slice(1).map(socket => wait(socket, 'connect')));
    const leaked = [];
    for (const socket of [foreign, parent, revocable]) {
      socket.emit('join-franchise', String(owner.franchise));
      socket.on('visitor:checkin', data => leaked.push(data));
    }
    await check(adminA, '/auth/logout', 200, {});
    await check(unrelated, '/visitor-pass', 403);
    const details = { visitorName: 'Integration Visitor', purpose: 'Meeting', mobileNumber: '9123456789' };
    await check(owner, '/visitor-pass', 400, { ...details, student: otherStudent._id });
    const delivery = wait(local, 'visitor:checkin');
    const revoked = wait(revocable, 'disconnect');
    const pass = (await check(owner, '/visitor-pass', 201, details)).data;
    assert.deepEqual((await delivery)[0], { id: pass._id });
    await revoked;
    assert.equal((await check(owner, '/visitor-pass?search=Meeting', 200)).count, 0);
    assert.equal((await check(owner, '/visitor-pass?search=Integration', 200)).count, 1);
    assert.equal((await check(adminB, '/visitor-pass', 200)).count, 0);
    const checkout = '/visitor-pass/' + pass._id + '/checkout';
    await check(adminB, checkout, 404, {}, 'PUT');
    const result = await check(owner, checkout, 200, {}, 'PUT');
    assert.equal(result.data.status, 'checked_out');
    await check(owner, checkout, 404, {}, 'PUT');
    assert.deepEqual(leaked, []);
    console.log('PASS live notifications isolate school, role and revoked sessions');
  } finally {
    for (const socket of clients) socket.close();
  }
}
