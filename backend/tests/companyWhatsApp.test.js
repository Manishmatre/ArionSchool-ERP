const test = require('node:test');
const assert = require('node:assert/strict');
const { createHmac } = require('node:crypto');
const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');
const School = require('../models/SchoolCampus');
const User = require('../models/User');
const Student = require('../models/Student');
const Attendance = require('../models/Attendance');
const Fee = require('../models/FeeObligation');
const Class = require('../models/SchoolClass');
const Staff = require('../models/Staff');
const Meeting = require('../models/PTMSlot');
const { Preference, Incoming, Delivery, eligible, parentAnswer } = require('../services/whatsappService');
const env = process.env;

test('school communications use signed tenant callbacks, consent and restricted appointments',
  { skip: env.ARION_ISOLATED_TEST !== '1' }, async t => {
    assert.equal(new URL(env.MONGODB_URI).hostname, '127.0.0.1');
    assert.equal(env.WHATSAPP_API_TOKEN, '');
    assert.ok(env.WHATSAPP_APP_SECRET);
    await mongoose.connect(env.MONGODB_URI);
    t.after(() => mongoose.disconnect());
    const base = 'http://127.0.0.1:' + env.PORT + '/api';
    const root = base + '/communications/whatsapp-webhook';
    const makeSchool = (code, id) => School.create({ _id: id, name: code, code,
      owner: { name: 'Parent flow', email: code + '@example.com', mobile: '9999999999' },
      address: { street: 'Test Road', city: 'Test City', state: 'Test State', pincode: '000000', country: 'India' } });
    const school = (await makeSchool('WA172A', env.WHATSAPP_CAMPUS_ID))._id;
    const other = (await makeSchool('WA172B'))._id;
    const create = (role, franchise, mobile) => User.create({ name: 'WA test ' + role,
      email: 'wa172' + role + franchise + '@example.com', password: 'ParentFlow123!', role, mobile, franchise });
    const admin = await create('school_admin', school);
    const parent = await create('parent', school, '9888888172');
    const outsider = await create('parent', other, '9888888173');
    const teacher = await create('teacher', school);
    const user = await create('student', school);
    const classroom = await Class.create({ name: 'WA Test', code: 'WA1', franchise: school });
    const foreign = await Class.create({ name: 'WA Test B', code: 'WA2', franchise: other });
    const child = await Student.create({ user: user._id, studentId: 'WA172', enrollmentNumber: 'WA172EN',
      franchise: school, schoolClass: classroom._id, parent: parent._id,
      personalInfo: { firstName: 'Test', lastName: 'Learner', dateOfBirth: new Date() },
      contactInfo: { email: user.email } });
    const call = async (actor, path, expected, body, method) => {
      const result = await fetch(base + path, { headers: { 'Content-Type': 'application/json',
        Authorization: 'Bearer ' + jwt.sign({ id: actor.id }, env.JWT_SECRET, { expiresIn: '3m' }) },
        method: method || (body ? 'POST' : 'GET'), body: JSON.stringify(body) });
      const value = await result.json();
      if (expected) assert.equal(result.status, expected, path + ' ' + value.message);
      return { ...value, code: result.status };
    };
    const now = Math.floor(Date.now() / 1000) - 60;
    const message = (id, text, time = now, from = parent.mobile) => JSON.stringify({
      object: 'whatsapp_business_account', entry: [{ id: env.WHATSAPP_BUSINESS_ACCOUNT_ID, changes: [{
        field: 'messages', value: { metadata: { phone_number_id: env.WHATSAPP_PHONE_ID },
          messages: [{ id: 'wamid.' + id, timestamp: String(time), type: 'text', from: '91' + from, text: { body: text } }] }
      }] }]
    });
    const post = async (body, expected, signed = body) => {
      const headers = { 'Content-Type': 'application/json' };
      if (signed) headers['x-hub-signature-256'] = 'sha256=' + createHmac('sha256', env.WHATSAPP_APP_SECRET).update(signed).digest('hex');
      const response = await fetch(root, { method: 'POST', headers, body });
      assert.equal(response.status, expected);
      if (expected === 200) assert.equal(await response.text(), 'OK');
    };
    const state = async () => (await call(admin, '/communications/whatsapp-status', 200)).data;
    const start = message('Start', 'START');
    await t.test('only exact signed requests on the configured line change state', async () => {
      const verify = root + '?hub.mode=subscribe&hub.challenge=001234&hub.verify_token=';
      assert.equal((await fetch(verify + 'wrong')).status, 403);
      assert.equal(await (await fetch(verify + env.WHATSAPP_VERIFY_TOKEN)).text(), '001234');
      await post(JSON.stringify({ from: parent.mobile, message: 'fees' }), 401, '');
      await post('{', 400);
      await post(start + ' ', 401, start);
      await post(start.replace(env.WHATSAPP_BUSINESS_ACCOUNT_ID, '111'), 403);
      await post(start.replace(env.WHATSAPP_PHONE_ID, '111'), 403);
      await post(message('Foreign', 'START', now, outsider.mobile), 200);
      await post(message('Stale', 'START', now - 86401), 200);
      assert.equal(await Preference.countDocuments({ school }), 0);
      await post(message('Help', '1'), 200);
      assert.equal((await state()).eligible, 0);
      await Promise.all([post(start, 200), post(start, 200)]);
      assert.equal(await Incoming.countDocuments({ school }), 2);
      assert.deepEqual(await state(), { configured: false, eligible: 1, recent: [] });
      await call(parent, '/communications/whatsapp-status', 403);
      await call(teacher, '/communications/whatsapp-status', 403);
    });
    await t.test('actual school data drives attendance, fees, birthday and contact checks', async () => {
      assert.match(await parentAnswer(school, parent, '2'), /unrecorded/);
      await Attendance.create({ franchise: school, student: child._id, status: 'absent' });
      for (const franchise of [school, other]) {
        await Fee.create({ franchise, student: child._id, amountDue: 120, amountPaid: 10, amountPending: 110,
          component: 'tuition', status: 'partial', dueDate: new Date(Date.now() - 172800000) });
      }
      assert.match(await parentAnswer(school, parent, '1'), /110\.00/);
      assert.match(await parentAnswer(school, parent, '2'), /absent/);
      for (const kind of ['fee','birthday','absentee','notice']) {
        assert.equal((await eligible(school, kind)).length, 1);
        assert.equal((await eligible(other, kind)).length, 0);
      }
      assert.equal((await eligible(school, 'notice', foreign._id)).length, 0);
      await User.updateOne({ _id: parent._id }, { mobile: '9888888174' });
      assert.equal((await state()).eligible, 0);
      await User.updateOne({ _id: parent._id }, { mobile: parent.mobile });
      await Preference.updateOne({ school }, { lastInbound: new Date(Date.now() - 90000000) });
      assert.equal((await state()).eligible, 0);
      await post(message('Again', 'fees', now + 2), 200);
      assert.equal((await state()).eligible, 1);
    });
    await t.test('no dispatch without a provider, invalid requests rejected, opt-out wins ties', async () => {
      const path = '/communications/broadcast';
      const notice = { title: 'Parent meeting', message: 'Please check the school portal' };
      await call(teacher, path, 403, notice);
      await call(admin, path, 400, { ...notice, title: ' ' });
      await call(admin, path, 400, { ...notice, schoolClass: foreign.id });
      await call(admin, path, 400, { ...notice, targetAudience: 'all' });
      assert.equal((await call(admin, path, 503, notice)).success, false);
      for (const trigger of ['absentee', 'birthdays', 'fee-reminders']) {
        await call(admin, '/automation/trigger-' + trigger, 503, {});
      }
      await post(message('OptOut', 'STOP', now + 4), 200);
      await post(message('Old', 'START', now + 3), 200);
      await post(message('Tie', 'START', now + 4), 200);
      await post(start, 200);
      assert.equal((await state()).eligible, 0);
      assert.equal(await Delivery.countDocuments({ school }), 0);
    });
    await t.test('teacher directory is narrow, meetings cannot cross schools or double book', async () => {
      const staff = await Staff.create({ franchise: school, user: teacher._id, staffId: 'STAFFWA172',
        personalInfo: { firstName: 'Test', lastName: 'Teacher' }, contactInfo: { email: teacher.email, mobile: '9888888175' },
        employmentDetails: { designation: 'Teacher', joiningDate: new Date() }, salary: { basicSalary: 100 } });
      const list = (await call(teacher, '/communications/ptm-teachers', 200)).data;
      assert.deepEqual(Object.keys(list[0]).sort(), ['_id','personalInfo','staffId']);
      const path = '/communications/ptm-slots';
      const form = { title: 'Test meeting', teacher: staff.id, schoolClass: classroom.id,
        date: '2030-03-05', startTime: '10:00 AM', endTime: '10:15 AM', status: 'booked' };
      await call(admin, path, 403, { ...form, schoolClass: foreign.id });
      await call(admin, path, 400, { ...form, endTime: form.startTime });
      const slot = (await call(admin, path, 201, form)).data;
      assert.equal(slot.status, 'available');
      assert.equal((await call(outsider, path, 200)).count, 0);
      const book = actor => call(actor, path + '/' + slot._id + '/book', null, { studentId: child.id }, 'PUT');
      assert.equal((await book(outsider)).code, 403);
      assert.deepEqual((await Promise.all([book(parent), book(parent)])).map(r => r.code).sort(), [200,409]);
      assert.equal(String((await Meeting.findById(slot._id)).bookedByStudent), child.id);
    });
  });
