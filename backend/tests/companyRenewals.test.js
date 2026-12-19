const test = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const { randomBytes } = require('node:crypto');
const User = require('../models/User');
const School = require('../models/SchoolCampus');
const Plan = require('../models/SubscriptionPlan');
const Subscription = require('../models/SchoolSubscription');
const { stage, Renewal } = require('../services/companyRenewals');

test('company renewal notices respect due dates, grace, failed orders and non-renewable contracts', () => {
  const end = new Date('2026-12-30T18:30Z'), day = 86400000;
  const sub = { plan: { billingCycle: 'monthly', name: 'Term', currency: 'INR', price: 50 }, currentPeriodEnd: end,
    gracePeriodDays: 2, status: 'active', updatedAt: new Date(1) };
  const at = ms => stage(sub, null, new Date(+end + ms));
  assert.equal(at(-30 * day - 1), null);
  assert.equal(at(-30 * day).notice, '30 days');
  assert.equal(at(-7 * day).notice, '7 days');
  assert.equal(at(-day).status, 'due');
  assert.equal(at(0).status, 'grace');
  assert.equal(at(2 * day).status, 'overdue');
  const order = { amountPaise: 5000, providerId: 'order_check', status: 'failed', version: sub.updatedAt };
  assert.equal(stage(sub, order, end).status, 'failed');
  assert.equal(stage(sub, { ...order, version: new Date(0) }, end).status, 'grace');
  assert.equal(stage(sub, { ...order, amountPaise: 1 }, end).status, 'review');
  assert.equal(stage({ ...sub, status: 'cancelled' }, null, end), null);
  assert.equal(stage({ ...sub, status: 'suspended' }, null, end), null);
  assert.equal(stage({ ...sub, plan: { ...sub.plan, billingCycle: 'lifetime' } }, null, end), null);
});

test('renewal checks are idempotent, protect school scope and close on cancellation or confirmed posting',
  { skip: process.env.ARION_ISOLATED_TEST !== '1', timeout: 60000 }, async t => {
    const uri = new URL(process.env.MONGODB_URI);
    assert.equal(uri.hostname, '127.0.0.1');
    assert.match(uri.pathname, /^\/arion_staging_[a-f0-9]{16}$/);
    await mongoose.connect(uri.href);
    t.after(() => mongoose.disconnect());
    const root = 'http://127.0.0.1:' + process.env.PORT + '/api';
    const password = randomBytes(18).toString('hex');
    async function send(token, url, expected = 200, body, method = body ? 'POST' : 'GET') {
      const result = await fetch(root + url, { method, headers: { 'Content-Type': 'application/json',
        ...(token && { authorization: 'Bearer ' + token }) }, body: body && JSON.stringify(body) });
      const data = await result.json();
      assert.equal(result.status, expected, method + ' ' + url + ' ' + (data.message || ''));
      return data;
    }
    async function login(name, role, franchise) {
      const email = name + '@example.org';
      await User.create({ name, email, role, franchise, password,
        ...(role === 'company_employee' && { company: { job: 'Read-only auditor', permissions: ['finance'] } }) });
      return (await send(null, '/auth/login', 200, { identifier: email, password, portal: franchise ? 'help' : 'company' })).token;
    }
    const plan = await Plan.create({ name: 'Renewal plan', code: 'RENEWAL', price: 1500 });
    async function create(code, autoRenew) {
      const campus = await School.create({ name: code, code, owner: { name: 'QA', email: code + '@example.org', mobile: '9111222333' },
        address: { street: 'First', city: 'Test', state: 'Goa', pincode: '403001' } });
      const sub = await Subscription.create({ school: campus.id, plan: plan.id, status: 'trial',
        trialEndsAt: new Date(Date.now() + 3 * 86400000), autoRenew });
      return { campus, sub, token: await login(code, 'school_admin', campus.id) };
    }
    const owner = await login('renewowner', 'super_admin');
    const viewer = await login('renewreader', 'company_employee');
    const manual = await create('REN-MANUAL', false), automatic = await create('REN-AUTO', true);
    const help = '/company-help/renewal', queue = '/platform-admin/renewals', scan = queue + '/refresh';
    const scoped = queue + '?school=' + manual.campus.id;
    const subUrl = '/platform-admin/subscriptions/' + manual.campus.id;
    await send(viewer, scan, 403, {});
    await send(manual.token, queue, 403);
    await send(viewer, queue + '?status=other', 400);
    await send(viewer, queue + '?page=-1', 400);
    await send(await login('renewprincipal', 'principal', manual.campus.id), help, 403);
    const checks = await Promise.all([send(owner, scan, 200, {}), send(owner, scan, 200, {})]);
    for (const result of checks) assert.equal(result.data.failed, 0);
    assert.equal(await Renewal.countDocuments({ school: manual.campus.id }), 1);
    const reminder = (await send(manual.token, help + '?school=' + automatic.campus.id)).data;
    assert.equal(reminder.automatic, false);
    assert.equal(reminder.requestedAt, undefined);
    assert.ok((await send(automatic.token, help)).data.requestedAt);
    await send(manual.token, help, 409, { ...reminder, amountPaise: 1 });
    const [one,two] = await Promise.all([send(manual.token, help, 200, reminder), send(manual.token, help, 200, reminder)]);
    assert.equal(one.data.requestedAt, two.data.requestedAt);
    const entry = (await send(viewer, scoped)).data[0];
    assert.equal(entry.notices.length, 1);
    assert.equal(entry.amountPaise, 150000);
    assert.equal(entry.requestedAt, one.data.requestedAt);
    const reload = () => Subscription.findById(manual.sub.id);
    assert.equal((await reload()).invoices.length, 0);
    assert.equal(+(await reload()).updatedAt, +manual.sub.updatedAt);
    const decision = async action => send(owner, subUrl + '/lifecycle', 200,
      { action, version: (await reload()).updatedAt, reason: 'Renewal test' });
    await decision('cancel');
    assert.equal((await send(viewer, scoped + '&status=closed')).total, 1);
    assert.equal((await send(manual.token, help)).data, null);
    await decision('restore');
    assert.equal((await send(manual.token, help)).data.requestedAt, undefined);
    const invoice = (await send(owner, subUrl + '/invoices', 201,
      { amount: 1500, paymentReference: 'RENEWAL-LOCAL-101', paymentMethod: 'bank_transfer' })).data;
    const settled = await send(viewer, scoped + '&status=settled');
    assert.equal(settled.total, 1);
    assert.equal(settled.data[0].invoice, invoice.invoiceNumber);
    assert.equal((await send(manual.token, help)).data, null);
    await send(owner, scan, 200, {});
    assert.equal((await send(viewer, scoped)).total, 0);
    assert.equal((await reload()).invoices.length, 1);
  });
