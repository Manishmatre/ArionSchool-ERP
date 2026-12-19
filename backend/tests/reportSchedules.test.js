const test = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const { randomBytes } = require('node:crypto');
const { validate, nextDate, periodRange } = require('../services/companyReportTime');
const { Schedule, Run, File } = require('../models/CompanyReportSchedule');
const { tick } = require('../services/companyReportWorker');
const User = require('../models/User');

const settings = { name: 'Collection register', kind: 'revenue', period: 'yesterday', frequency: 'daily', time: '06:30' };
const next = (date, config) => nextDate({ ...settings, ...config }, new Date(date)).toISOString();
test('IST schedules advance past exact slots, clamp month ends and preserve leap days', () => {
  assert.equal(next('2026-12-31T01:00Z'), '2027-01-01T01:00:00.000Z');
  assert.equal(next('2026-12-31T00:59Z'), '2026-12-31T01:00:00.000Z');
  assert.equal(next('2024-02-02', { frequency: 'monthly', day: 31 }), '2024-02-29T01:00:00.000Z');
  assert.equal(next('2024-02-29T01:00Z', { frequency: 'monthly', day: 31 }), '2024-03-31T01:00:00.000Z');
  assert.equal(next('2026-12-20T01:00Z', { frequency: 'weekly', day: 7 }), '2026-12-27T01:00:00.000Z');
  const midnight = new Date('2024-02-29T18:30Z');
  assert.deepEqual(periodRange('month', midnight), { from: '2024-02-01', to: '2024-02-29' });
  assert.deepEqual(periodRange('seven', midnight), { from: '2024-02-23', to: '2024-02-29' });
  assert.deepEqual(periodRange('today', midnight), { from: '2024-03-01', to: '2024-03-01' });
  assert.throws(() => validate({ ...settings, frequency: 'weekly', day: 8 }));
  assert.throws(() => validate({ ...settings, kind: 'usage' }));
  assert.throws(() => validate({ ...settings, time: '24:00' }));
});

test('schedules use real reports, enforce ownership and survive concurrency and interrupted jobs',
  { skip: process.env.ARION_ISOLATED_TEST !== '1', timeout: 60000 }, async t => {
    const db = new URL(process.env.MONGODB_URI);
    assert.equal(db.hostname, '127.0.0.1');
    assert.match(db.pathname, /^\/arion_staging_[a-f0-9]{16}$/);
    await mongoose.connect(db.href);
    t.after(() => mongoose.disconnect());
    const origin = 'http://127.0.0.1:' + process.env.PORT + '/api';
    const root = '/platform-admin/report-schedules';
    const password = randomBytes(20).toString('hex');
    async function send(token, path, expected = 200, body, method = body ? 'POST' : 'GET') {
      const response = await fetch(origin + path, { method, headers: { 'content-type': 'application/json',
        ...(token && { Authorization: 'Bearer ' + token }) }, body: body && JSON.stringify(body) });
      const result = response.headers.get('content-type')?.includes('json') ? await response.json() : await response.text();
      assert.equal(response.status, expected, method + ' ' + path + ' ' + (result.message || ''));
      return result;
    }
    const operator = async (suffix, permissions) => {
      const email = 'scheduler.' + suffix + '@example.org';
      const user = await User.create({ name: 'Scheduler ' + suffix, email, password,
        role: permissions ? 'company_employee' : 'super_admin',
        ...(permissions && { company: { job: 'Operations manager', permissions } }) });
      const result = await send(null, '/auth/login', 200, { identifier: email, password, portal: 'company' });
      return { id: user.id, token: result.token };
    };
    const grants = ['reports','reports.schedule'];
    const manager = await operator('manager', grants);
    const admin = await operator('admin');
    const peer = await operator('peer', grants);
    const reader = await operator('reader', ['reports']);
    const token = manager.token;
    await send(null, root, 401);
    await send(reader.token, root, 403);
    await send(reader.token, root, 403, settings);
    for (const change of [{ time: '13:61' }, { name: ' ' }, { frequency: 'monthly', day: 32 },
      { kind: 'manufactured' }, { search: 'x'.repeat(101) }, { period: 'unknown' }]) {
      await send(token, root, 400, { ...settings, ...change });
    }
    const first = (await send(token, root, 201, { ...settings, owner: peer.id })).data;
    assert.equal(String(first.owner), manager.id);
    const path = root + '/' + first._id;
    const another = (await send(token, root, 201, { ...settings, name: 'Weekly [school]', kind: 'schools',
      frequency: 'weekly', day: 7, period: 'snapshot' })).data;
    assert.equal((await send(token, root + '?limit=1&page=2')).data[0]._id, first._id);
    assert.equal((await send(token, root + '?search=%5B')).total, 1);
    await send(token, root + '?limit=101', 400);
    await send(peer.token, path + '/run', 404, {});
    await send(peer.token, path, 404, { active: false, revision: 1 }, 'PATCH');
    await send(peer.token, path, 404, undefined, 'DELETE');
    const paused = (await send(token, path, 200, { active: false, revision: 1 }, 'PATCH')).data;
    assert.equal(paused.nextAt, null);
    assert.equal((await send(token, root + '?active=false')).total, 1);
    await send(token, path, 409, { revision: 1, active: true }, 'PATCH');
    const revised = { ...settings, kind: 'schools', period: 'snapshot', search: 'Schedule Campus' };
    await send(token, path, 200, { revision: 2, active: true, settings: revised }, 'PATCH');
    const school = await require('../models/SchoolCampus').create({ name: 'Schedule Campus', code: 'QA-SCHEDULE',
      owner: { name: 'Owner', mobile: '9551551881', email: 'schedule.school@example.org' },
      address: { street: 'Test', city: 'Test', state: 'Goa', pincode: '403001' } });
    const due = new Date(Date.now() - 60000);
    await Schedule.updateOne({ _id: first._id }, { nextAt: due });
    await Promise.all([tick(), tick()]);
    const saved = await Run.find({ schedule: first._id });
    assert.equal(saved.length, 1);
    assert.equal(saved[0].status, 'ready', saved[0].error);
    assert.equal(saved[0].rows, 1);
    assert.ok((await Schedule.findById(first._id)).nextAt > due);
    const history = root + '/history';
    const download = history + '/' + saved[0].id + '/download';
    assert.equal((await send(peer.token, history)).total, 0);
    await send(peer.token, download, 404);
    await send(reader.token, download, 403);
    const csv = await send(token, download);
    assert.match(csv, /QA-SCHEDULE/);
    await require('../models/SchoolCampus').updateOne({ _id: school._id }, { name: 'Changed after export' });
    assert.equal(await send(admin.token, download), csv);
    await File.updateOne({ _id: saved[0].id }, { expiresAt: due });
    await send(token, download, 410);
    await User.updateOne({ _id: manager.id }, { 'company.permissions': ['reports'] });
    await Schedule.updateOne({ _id: first._id }, { nextAt: new Date(Date.now() - 1000) });
    await tick();
    assert.equal(await File.exists({ _id: saved[0].id }), null);
    assert.equal((await Schedule.findById(first._id)).active, false);
    const failed = await Run.findOne({ schedule: first._id, status: 'failed' });
    assert.match(failed.error, /access/);
    await send(admin.token, history + '/' + failed.id + '/retry', 409, {});
    await User.updateOne({ _id: manager.id }, { 'company.permissions': grants });
    const retry = history + '/' + failed.id + '/retry';
    const rerun = (await send(admin.token, retry, 202, {})).data;
    await send(admin.token, retry, 409, {});
    for (let n = 0; n < 100 && (await Run.findById(rerun._id)).status !== 'ready'; n++) {
      await new Promise(resolve => setTimeout(resolve, 100));
    }
    assert.equal((await Run.findById(rerun._id)).status, 'ready');
    assert.equal((await Run.findById(rerun._id)).rows, 0);
    assert.equal((await send(admin.token, history + '?schedule=' + first._id + '&status=failed')).data[0].retried, true);
    await Run.updateOne({ _id: rerun._id }, { status: 'running', startedAt: new Date(Date.now() - 16 * 60000) });
    await tick();
    assert.match((await Run.findById(rerun._id)).error, /interrupted/);
    // The driver can return a command result instead of the callback value.
    // A single tick must drain several overdue slots for the same schedule.
    await Schedule.updateOne({ _id: another._id }, { nextAt: new Date(+new Date(another.nextAt) - 21 * 86400000) });
    await tick();
    assert.equal(await Run.countDocuments({ schedule: another._id, status: 'ready' }), 3);
    assert.ok((await Schedule.findById(another._id)).nextAt > new Date());
    await send(admin.token, path, 200, undefined, 'DELETE');
    await send(admin.token, path + '/run', 404, {});
    await send(admin.token, root + '/' + another._id, 200, undefined, 'DELETE');
    assert.equal((await send(peer.token, root)).total, 0);
    assert.equal(await Run.countDocuments({ schedule: first._id }), 3);
  });

test('invoice ties retain original classification and historical payments survive date filters',
  { skip: process.env.ARION_ISOLATED_TEST !== '1' }, async t => {
    const uri = new URL(process.env.MONGODB_URI);
    assert.equal(uri.hostname, '127.0.0.1');
    assert.match(uri.pathname, /^\/arion_staging_[a-f0-9]{16}$/);
    await mongoose.connect(uri.href);
    const { build } = require('../services/companyReports');
    const Subscription = require('../models/SchoolSubscription');
    const at = new Date('2025-04-30T18:30:00Z');
    const id = new mongoose.Types.ObjectId();
    t.after(async () => {
      try { await Subscription.deleteOne({ _id: id }); } finally { await mongoose.disconnect(); }
    });
    await Subscription.create({ _id: id,
      school: new mongoose.Types.ObjectId(), plan: new mongoose.Types.ObjectId(),
      invoices: ['pending', 'paid', 'failed', 'paid', 'paid', 'paid'].map((status, n) => ({
        invoiceNumber: 'QA-TIE-' + n, status, amount: 9.13, createdAt: new Date(+at + (n === 4 ? 86400000 : 0)),
        paymentMethod: n === 5 ? 'waived' : 'manual'
      }))
    });
    const one = { from: '2025-05-01', to: '2025-05-01', search: 'QA-TIE-' };
    const two = { ...one, from: '2025-05-02', to: '2025-05-02' };
    const now = new Date(+at + 86400000);
    assert.deepEqual((await build(one, now, 'revenue')).rows.map(x => x.type), ['initial','renewal']);
    assert.equal((await build(one, now, 'pending')).rows[0].type, 'initial');
    assert.equal((await build(one, now, 'failed')).rows[0].type, 'renewal');
    assert.equal((await build(two, now, 'renewals')).rows[0].amountINR, 9.13);
    assert.equal((await build(two, at, 'revenue')).total, 0);
  });
