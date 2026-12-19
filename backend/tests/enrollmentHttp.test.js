const test = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const Campus = require('../models/SchoolCampus');
const Student = require('../models/Student');
const Year = require('../models/AcademicSession');
const SchoolClass = require('../models/SchoolClass');
const Section = require('../models/Section');
const Admission = require('../models/Admission');
const Enrollment = require('../models/StudentEnrollment');
const Policy = require('../models/FeePolicy');
const Obligation = require('../models/FeeObligation');
const Subscription = require('../models/SchoolSubscription');
const Plan = require('../models/SubscriptionPlan');

test('admission and direct creation share capacity, enrollment history, fees and rollback',
  { skip: process.env.ARION_ISOLATED_TEST !== '1' }, async t => {
    const db = new URL(process.env.MONGODB_URI);
    assert.equal(db.hostname, '127.0.0.1');
    assert.match(db.pathname, /^\/arion_staging_[a-f0-9]{16}$/);
    await mongoose.connect(db.href);
    t.after(() => mongoose.disconnect());
    const school = await Campus.create({
      name: 'Enrollment QA', code: 'ENQA', owner: { name: 'Admin', email: 'enqa@example.org', mobile: '9468232171' },
      address: { street: 'Test Road', city: 'Test City', state: 'Test State', pincode: '000000' }
    });
    const franchise = school._id;
    const plan = await Plan.create({ name: 'Enrollment QA', code: 'ENQA', maxStudents: 3 });
    await Subscription.create({ school: franchise, plan: plan._id });
    const admin = await User.create({ name: 'QA', email: 'enqa@example.org', password: process.env.ARION_DRILL_PASSWORD || 'Integration!123', role: 'school_admin', franchise });
    const auth = jwt.sign({ id: admin.id }, process.env.JWT_SECRET, { expiresIn: '3m' });
    const base = 'http://127.0.0.1:' + process.env.PORT + '/api';
    async function send(route, body, method = 'POST', token = auth) {
      const response = await fetch(base + route, {
        method, headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
        body: body && JSON.stringify(body)
      });
      const result = await response.json();
      return { status: response.status, ...result };
    }
    const year = await Year.create({
      franchise, sessionName: '2026-2027', startDate: new Date('2026-04-01'), endDate: new Date('2027-03-31'), isCurrent: true
    });
    await Campus.updateOne({ _id: franchise }, { academicSession: year._id });
    const grade = await SchoolClass.create({ name: 'Class QA', code: 'EN01', franchise, academicSession: year._id });
    const section = await Section.create({ name: 'A', schoolClass: grade._id, franchise, capacity: 1 });
    const placement = { schoolClass: grade.id, section: section.id, academicSession: year.id };
    await Policy.create({
      ...placement, franchise, scope: 'school_class', components: { tuitionFee: 1250, libraryFee: 90 }
    });
    const apply = async (name, phone) => {
      const response = await send('/admissions', {
        fullName: name + ' Child', email: name + '@example.org', phone, course: grade.name, franchise,
        city: 'Test City', state: 'Test State', center: school.code
      });
      assert.equal(response.status, 201, response.message);
      return response.data;
    };
    const application = await apply('en-one', '9948456271');
    const convert = '/admissions/' + application._id + '/convert';
    const parent = { parentEmail: 'en-parent@example.org', personalInfo: { fatherName: 'Guardian QA', fatherMobile: application.phone } };
    assert.equal((await send('/admissions/' + application._id, { status: 'enrolled' }, 'PUT')).status, 409);
    const foreign = await Campus.create({
      name: 'Enrollment Other', code: 'ENOT', owner: { name: 'Other', email: 'enother@example.org', mobile: '9468232172' },
      address: school.address.toObject()
    });
    const otherAdmin = await User.create({
      name: 'Other', email: 'enother@example.org', password: 'Integration!123', role: 'school_admin', franchise: foreign.id
    });
    const foreignAuth = jwt.sign({ id: otherAdmin.id }, process.env.JWT_SECRET, { expiresIn: '3m' });
    assert.equal((await send(convert, placement, 'POST', foreignAuth)).status, 404);
    assert.equal((await send('/admissions/' + application._id, { status: 'verified' }, 'PUT', foreignAuth)).status, 404);
    assert.equal((await send('/admissions/' + application._id, { status: 'unknown' }, 'PUT')).status, 400);
    assert.equal((await send('/admissions/' + application._id, { status: 'rejected' }, 'PUT')).status, 200);
    assert.equal((await send(convert, placement)).status, 409);
    assert.equal((await send('/admissions/' + application._id, { status: 'approved' }, 'PUT')).status, 200);
    const conflict = await send(convert, { ...placement, ...parent, parentEmail: admin.email });
    assert.equal(conflict.status, 409, conflict.message);
    assert.equal(await User.exists({ email: application.email }), null);
    assert.equal(await Student.countDocuments({ franchise }), 0);
    assert.equal(await Obligation.countDocuments({ franchise }), 0);
    const attempts = await Promise.all([send(convert, { ...placement, ...parent }), send(convert, { ...placement, ...parent })]);
    assert.deepEqual(attempts.map(item => item.status).sort(), [200, 409], attempts.map(item => item.message).join(' '));
    const saved = attempts.find(item => item.status === 200).data;
    assert.equal(saved.student.studentId.slice(-4), '0001');
    const child = await Student.findById(saved.student._id);
    assert.equal((await send('/admissions/' + application._id, { status: 'pending' }, 'PUT')).status, 409);
    assert.equal((await Admission.findById(application._id)).status, 'enrolled');
    assert.equal(await Enrollment.countDocuments({ student: child.id }), 1);
    const charges = await Obligation.find({ student: child.id });
    assert.equal(charges.length, 2);
    assert.equal(charges.reduce((total, fee) => total + fee.amountPending, 0), 1340);
    for (const creds of [saved.studentCredentials, saved.parentCredentials]) {
      const login = await send('/auth/login', { identifier: creds.username, password: creds.temporaryPassword });
      assert.equal(login.status, 200);
      const ledger = await send('/school-fees/student/' + child.id, undefined, 'GET', login.token);
      assert.equal(ledger.status, 200);
      assert.equal((await send(convert, placement, 'POST', login.token)).status, 403);
    }
    assert.equal((await send('/admissions/' + application._id, undefined, 'DELETE')).status, 409);
    const student = { ...placement, firstName: 'New', lastName: 'Child', email: 'en-two@example.org', password: 'Integration!123' };
    const missingSection = await send('/students', { ...student, section: undefined });
    assert.equal(missingSection.status, 400);
    assert.match(missingSection.message, /section/i);
    const denied = await send('/students', student);
    assert.equal(denied.status, 400, denied.message);
    assert.equal(await User.exists({ email: student.email }), null);
    await Section.updateOne({ _id: section._id }, { capacity: 2 });
    const other = await apply('en-three', '9948456273');
    const simultaneous = await Promise.all([
      send('/students', student),
      send('/admissions/' + other._id + '/convert', placement)
    ]);
    assert.equal(simultaneous.filter(item => item.success).length, 1, simultaneous.map(item => item.message).join(' '));
    assert.equal(simultaneous.filter(item => item.status === 400).length, 1);
    assert.equal(await Student.countDocuments({ franchise }), 2);
    await Section.updateOne({ _id: section._id }, { capacity: 5 });
    for (const password of ['weak', 'a'.repeat(73), 12345]) {
      const invalid = await send('/students', { ...student, email: 'en-four@example.org', password });
      assert.equal(invalid.status, 400);
    }
    const direct = await send('/students', { ...student, password: undefined, email: 'en-four@example.org' });
    assert.equal(direct.status, 201, direct.message);
    assert.equal(direct.data.studentId.slice(-4), '0003');
    assert.equal(direct.welcomeEmailSent, false);
    assert.equal(direct.studentCredentials.username, 'en-four@example.org');
    const generated = direct.studentCredentials.temporaryPassword;
    assert.ok(generated.length >= 20);
    assert.equal((await send('/auth/login', { identifier: 'en-four@example.org', password: generated })).status, 200);
    assert.ok(simultaneous.every(item => !item.studentCredentials));
    const overQuota = await send('/students', { ...student, email: 'en-five@example.org' });
    assert.equal(overQuota.status, 409, overQuota.message);
    assert.equal(await User.exists({ email: 'en-five@example.org' }), null);
    assert.equal(await Enrollment.countDocuments({ franchise }), 3);
    assert.equal(await Obligation.countDocuments({ franchise }), 6);
    assert.equal((await Campus.findById(franchise)).students.length, 3);
  });
