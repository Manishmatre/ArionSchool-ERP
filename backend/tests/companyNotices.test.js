const test = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');
const Campus = require('../models/SchoolCampus');
const User = require('../models/User');
const Notice = require('../models/Notification');
const { publishDue } = require('../services/inAppNotices');

test('in-app notices enforce scope throughout creation, scheduling, publication, reading and archive',
  { skip: process.env.ARION_ISOLATED_TEST !== '1' }, async t => {
    const env = process.env;
    const db = new URL(env.MONGODB_URI);
    assert.equal(db.hostname, '127.0.0.1');
    assert.match(db.pathname, /^\/arion_staging_[a-f0-9]{16}$/);
    await mongoose.connect(db.href);
    t.after(() => mongoose.disconnect());
    const createCampus = code => Campus.create({ name: code, code,
      owner: { name: 'Campus', email: code + '@example.org', mobile: '9876543210' },
      address: { street: 'First', city: 'Test', state: 'Goa', pincode: '403001' } });
    const a = await createCampus('IN173A');
    const b = await createCampus('IN173B');
    const createUser = (role, school) => User.create({ role, franchise: school?._id, name: 'Inbox ' + role,
      email: role.replaceAll('_','') + (school?.code || 'global173') + '@example.org', password: 'OnlyLocal173!' });
    const owner = await createUser('super_admin');
    const admin = await createUser('school_admin', a);
    const foreign = await createUser('school_admin', b);
    const child = await createUser('student', a);
    const parent = await createUser('parent', a);
    const api = async (user, path, method = 'GET', body, expected = 200) => {
      const response = await fetch('http://127.0.0.1:' + env.PORT + '/api' + path, {
        method, body: body && JSON.stringify(body), headers: {
          'Content-Type': 'application/json', Authorization: 'Bearer ' + jwt.sign({ id: user.id }, env.JWT_SECRET, { expiresIn: '3m' })
        }
      });
      const json = await response.json();
      assert.equal(response.status, expected, path + ' ' + json.message);
      return json.data;
    };
    const manager = '/notifications';
    const company = '/platform-admin/broadcast';
    const inbox = user => api(user, manager + '/my');
    const find = async (user, id) => (await inbox(user)).find(row => row._id === id);
    const body = { title: 'Student-only school update', message: 'Check your calendar', recipients: 'students' };
    await t.test('scope is enforced from draft to receipt, counts and archive', async () => {
      await api(parent, manager, 'POST', body, 403);
      await api(admin, company, 'POST', body, 403);
      await api(admin, manager, 'POST', { ...body, link: 'javascript:alert()' }, 400);
      await api(admin, manager, 'POST', { ...body, recipients: 'specific_users', specificUsers: [foreign.id] }, 400);
      await api(admin, manager, 'POST', { ...body, sendVia: { email: true } }, 400);
      const row = await api(admin, manager, 'POST', { ...body, isPlatformGlobal: true, school: b.id }, 201);
      const path = manager + '/' + row._id;
      assert.equal(row.school, a.id);
      assert.equal(row.isPlatformGlobal, false);
      assert.equal((await api(foreign, manager + '/stats')).total, 0);
      assert.equal((await api(admin, manager + '/stats')).draft, 1);
      assert.equal((await api(foreign, manager)).length, 0);
      await api(foreign, path, 'GET', null, 404);
      await api(foreign, path + '/send', 'POST', {}, 409);
      await api(foreign, path, 'DELETE', null, 404);
      await api(owner, company + 's/' + row._id, 'DELETE', null, 404);
      const update = { ...body, title: 'Private class notice', version: row.version };
      assert.equal((await api(admin, path, 'PUT', update)).title, update.title);
      await api(admin, path, 'PUT', update, 409);
      assert.equal(await find(child, row._id), undefined);
      const baseline = (await api(child, manager + '/unread/count')).unreadCount;
      await api(admin, path + '/send', 'POST', {});
      await api(admin, path + '/send', 'POST', {}, 409);
      assert.equal((await api(child, manager + '/unread/count')).unreadCount, baseline + 1);
      assert.equal(await find(parent, row._id), undefined);
      await api(parent, path + '/read', 'PUT', {}, 404);
      const received = await find(child, row._id);
      assert.equal(received.title, update.title);
      assert.equal(received.isRead, false);
      assert.equal(received.readBy, undefined);
      assert.equal(received.specificUsers, undefined);
      await Promise.all([1,2].map(() => api(child, path + '/read', 'PUT', {})));
      assert.equal((await Notice.findById(row._id)).readBy.length, 1);
      assert.equal((await find(child, row._id)).isRead, true);
      assert.equal((await api(child, manager + '/unread/count')).unreadCount, baseline);
      await api(admin, path, 'DELETE');
      assert.equal(await find(child, row._id), undefined);
      assert.ok((await Notice.findById(row._id)).archivedAt);
    });
    await t.test('direct exam results and campus submission alerts do not become general announcements', async () => {
      const { createExamResultNotifications } = require('../utils/examNotifications');
      await createExamResultNotifications({ studentUserId: child._id, studentName: 'Local student', examTitle: 'Local exam 173',
        examId: new mongoose.Types.ObjectId(), resultId: new mongoose.Types.ObjectId(), isPassed: true,
        percentage: 88, franchiseId: a.id, createdBy: admin._id });
      const result = await Notice.findOne({ category: 'exam', school: a._id, recipients: 'specific_users' });
      const submission = await Notice.findOne({ category: 'exam', school: a._id, recipients: 'school_admins' });
      assert.match((await find(child, result.id)).message, /88%/);
      assert.ok(await find(admin, submission.id));
      assert.equal(await find(child, submission.id), undefined);
      for (const user of [parent,foreign]) {
        assert.equal(await find(user, result.id), undefined);
        assert.equal(await find(user, submission.id), undefined);
      }
      assert.equal((await api(owner, company + 's')).some(item => item._id === result.id || item._id === submission.id), false);
      const old = await Notice.create({ ...body, status: 'sent', createdBy: admin._id, recipients: 'all' });
      assert.equal(await find(foreign, old.id), undefined);
    });
    await t.test('real scheduled records publish once, cancellation and revoked access prevent publication', async () => {
      const later = new Date(Date.now() + 3600000).toISOString();
      const scheduled = { ...body, scheduledFor: later, recipients: 'school_admins' };
      await api(owner, company, 'POST', { ...body, scheduledFor: 'not a date' }, 400);
      const active = await api(owner, company, 'POST', scheduled, 201);
      const cancelled = await api(owner, company, 'POST', scheduled, 201);
      const blocked = await api(admin, manager, 'POST', scheduled, 201);
      await api(owner, company + 's/' + cancelled._id, 'DELETE');
      assert.equal(await find(foreign, active._id), undefined);
      await User.updateOne({ _id: admin._id }, { isActive: false });
      await Notice.updateMany({ _id: { $in: [active._id, cancelled._id, blocked._id] } },
        { $set: { scheduledFor: new Date(Date.now() - 10000) } });
      await Promise.all([publishDue(), publishDue()]);
      const sent = await Notice.findById(active._id);
      assert.equal(sent.status, 'sent');
      assert.equal(sent.version, 1);
      assert.equal((await Notice.findById(cancelled._id)).sentAt, null);
      assert.equal((await Notice.findById(blocked._id)).status, 'failed');
      assert.ok(await find(foreign, active._id));
      assert.equal(await find(parent, active._id), undefined);
      await api(foreign, manager + '/read-all', 'PUT', {});
      assert.equal((await find(foreign, active._id)).isRead, true);
      await api(foreign, manager + '/preferences', 'PUT', { mutePlatformAnnouncements: 'true' }, 400);
      await api(foreign, manager + '/preferences', 'PUT', { mutePlatformAnnouncements: true });
      assert.equal(await find(foreign, active._id), undefined);
      await api(owner, company + 's/' + active._id, 'DELETE');
    });
  });
