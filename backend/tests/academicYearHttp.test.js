const test = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');
const School = require('../models/SchoolCampus');
const User = require('../models/User');
const Year = require('../models/AcademicSession');
const SchoolClass = require('../models/SchoolClass');

test('academic years enforce one current record, school scope, validation and protected history',
  { skip: process.env.ARION_ISOLATED_TEST !== '1' }, async t => {
    const db = new URL(process.env.MONGODB_URI);
    assert.equal(db.hostname, '127.0.0.1');
    assert.match(db.pathname, /^\/arion_staging_[a-f0-9]{16}$/);
    await mongoose.connect(db.href);
    t.after(() => mongoose.disconnect());
    async function createSchool(code) {
      return School.create({
        name: 'Academic ' + code, code, owner: { name: 'QA', email: code + '@example.com', mobile: '9999999999' },
        address: { street: 'Test Road', city: 'Test City', state: 'Test State', pincode: '000000', country: 'India' }
      });
    }
    const a = await createSchool('AY1');
    const b = await createSchool('AY2');
    const actor = (name, role, campus) => User.create({
      name, role, franchise: campus?._id, email: name + '@example.com', password: 'Testing!1234'
    });
    const admin = await actor('ay-admin', 'school_admin', a);
    const other = await actor('ay-other', 'school_owner', b);
    const teacher = await actor('ay-teacher', 'teacher', a);
    const platform = await actor('ay-platform', 'super_admin');
    let base = 'http://127.0.0.1:' + process.env.PORT + '/api/academics/sessions';
    async function request(user, method, id, status, body) {
      const token = jwt.sign({ id: user.id }, process.env.JWT_SECRET, { expiresIn: '3m' });
      const response = await fetch(base + (id ? '/' + id : ''), {
        method, headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
        body: body && JSON.stringify(body)
      });
      const result = await response.json();
      assert.equal(response.status, status, method + ' ' + (id || '') + ' ' + result.message);
      return result.data;
    }
    const dates = year => ({
      sessionName: 'Year ' + year, startDate: year + '-04-01', endDate: (year + 1) + '-03-31'
    });
    await request(platform, 'POST', '', 400, dates(2026));
    await request(teacher, 'POST', '', 403, dates(2026));
    await request(admin, 'POST', '', 403, { ...dates(2026), franchise: b.id });
    const first = await request(admin, 'POST', '', 201, dates(2026));
    assert.equal(first.isCurrent, true);
    const second = await request(admin, 'POST', '', 201, dates(2027));
    assert.equal(second.isCurrent, false);
    const foreign = await request(other, 'POST', '', 201, dates(2026));
    await request(admin, 'PUT', foreign._id, 404, { isCurrent: true });
    await request(admin, 'DELETE', foreign._id, 404);
    await request(admin, 'DELETE', first._id, 409);
    await request(admin, 'PUT', first._id, 409, { isCurrent: false });
    await request(admin, 'PUT', second._id, 400, { isCurrent: true, startDate: '2027-02-30' });
    await request(admin, 'PUT', second._id, 400, { isCurrent: true, endDate: '2020-03-01' });
    await request(admin, 'PUT', second._id, 400, { isCurrent: 'false' });
    await request(admin, 'POST', '', 409, { ...dates(2028), isCurrent: true, sessionName: 'year 2026' });
    await request(admin, 'POST', '', 409, { ...dates(2028), isCurrent: true, startDate: '2028-03-31' });
    assert.equal((await School.findById(a.id)).academicSession.toString(), first._id);
    assert.equal((await Year.findById(first._id)).isCurrent, true);
    const changed = await request(admin, 'PUT', second._id, 200, { sessionName: 'Next year', isCurrent: true });
    assert.equal(changed.sessionName, 'Next year');
    assert.equal((await Year.findById(first._id)).isCurrent, false);
    await SchoolClass.create({ name: 'Class A', code: 'AYC', franchise: a._id, academicSession: first._id });
    await request(admin, 'DELETE', first._id, 409);
    const unused = await request(admin, 'POST', '', 201, dates(2028));
    await request(admin, 'DELETE', unused._id, 200);
    assert.equal(await Year.findById(unused._id), null);
    await Promise.all([first, second].map(record => request(admin, 'PUT', record._id, 200, { isCurrent: true })));
    const active = await Year.find({ franchise: a.id, isCurrent: true });
    assert.equal(active.length, 1);
    assert.equal((await School.findById(a.id)).academicSession.toString(), active[0].id);
    assert.equal((await School.findById(b.id)).academicSession.toString(), foreign._id);
    assert.equal((await request(teacher, 'GET', '', 200)).length, 2);
    assert.equal((await request(other, 'GET', '', 200)).length, 1);

    base = base.replace('/sessions', '/classes');
    const classUrl = base;
    const details = { name: 'Grade 3', code: 'G3', order: 3 };
    await request(admin, 'POST', '', 400, { ...details, academicSession: foreign._id });
    await request(teacher, 'POST', '', 403, details);
    const grade = await request(admin, 'POST', '', 201, details);
    assert.equal(grade.academicSession._id, active[0].id);
    await request(admin, 'POST', '', 409, { ...details, name: 'Another Grade' });
    await request(other, 'PUT', grade._id, 404, { name: 'Invalid' });
    await request(other, 'DELETE', grade._id, 404);
    const updated = await request(admin, 'PUT', grade._id, 200, { name: 'Grade three' });
    assert.equal(updated.name, 'Grade three');
    const listed = (await request(admin, 'GET', '', 200)).find(item => item._id === grade._id);
    assert.equal(listed.sections.length, 1);
    assert.equal(listed.sections[0].name, 'A');
    base = base.replace('/classes', '/sections');
    const form = { name: 'B', schoolClass: grade._id, capacity: 2 };
    await request(admin, 'POST', '', 400, { ...form, capacity: 0 });
    await request(other, 'POST', '', 400, form);
    const group = await request(admin, 'POST', '', 201, form);
    await request(admin, 'POST', '', 409, form);
    await request(admin, 'PUT', group._id, 200, { roomNumber: '203', capacity: 4 });
    await request(other, 'PUT', group._id, 404, { name: 'C' });
    await request(other, 'DELETE', group._id, 404);
    const Section = require('../models/Section');
    const Student = require('../models/Student');
    assert.equal((await Section.findById(group._id)).roomNumber, '203');
    await request(admin, 'DELETE', group._id, 200);
    assert.equal(await Section.exists({ _id: group._id }), null);
    const full = await request(admin, 'POST', '', 201, form);
    for (const index of [1, 2]) {
      const u = await actor('ay-student' + index, 'student', a);
      await Student.create({ user: u._id, studentId: 'AYID' + index, enrollmentNumber: 'AYEN' + index,
        franchise: a._id, schoolClass: grade._id, section: full._id,
        personalInfo: { firstName: 'Test', lastName: 'Student' }, contactInfo: { email: u.email } });
    }
    await request(admin, 'PUT', full._id, 409, { capacity: 1 });
    await request(admin, 'DELETE', full._id, 409);
    const { placementError } = require('../services/classDirectory');
    assert.match(await placementError(a._id, { schoolClass: grade._id, section: full._id }), /full/);
    assert.match(await placementError(b._id, { schoolClass: grade._id }), /active class/);
    assert.equal(await placementError(a._id, { schoolClass: grade._id, section: listed.sections[0]._id }), null);
    base = classUrl.replace('/academics/classes', '/students');
    const rejected = { firstName: 'Outside', lastName: 'Capacity', email: 'qa-rejected@example.com',
      schoolClass: grade._id, section: full._id, academicSession: active[0].id };
    await request(admin, 'POST', '', 400, rejected);
    await request(other, 'POST', '', 400, rejected);
    assert.equal(await User.exists({ email: rejected.email }), null);
    const pupil = await Student.findOne({ studentId: 'AYID1' });
    await request(admin, 'PUT', pupil.id, 400, { academicSession: foreign._id });
    assert.equal(String((await Student.findById(pupil.id)).section), full._id);
    base = classUrl;
    await request(admin, 'DELETE', grade._id, 409);
    const unusedClass = await request(admin, 'POST', '', 201, { name: 'Unused', code: 'NONE' });
    await request(admin, 'DELETE', unusedClass._id, 200);
    assert.equal(await Section.countDocuments({ schoolClass: unusedClass._id }), 0);
  });
