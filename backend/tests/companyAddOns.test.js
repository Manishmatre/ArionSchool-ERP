const test = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const { randomBytes } = require('node:crypto');
const Plan = require('../models/SubscriptionPlan');
const Subscription = require('../models/SchoolSubscription');
const School = require('../models/SchoolCampus');
const User = require('../models/User');
const { licensedModules, effectiveModules } = require('../services/schoolAccess');
const { grantPeriod } = require('../services/companyAddOns');
const { build } = require('../services/companyReports');

test('paid add-ons respect the exact start, exclusive end and separate campus switches', () => {
  const plan = { allowedModules: ['attendance'] };
  const sub = { addOns: [{ key: 'fees', amountPaise: 1100 }] };
  const start = new Date('2027-01-01'), end = new Date('2027-02-01'), renewal = new Date('2027-03-01');
  grantPeriod(sub, start, end, new Date('2026-11-01'));
  assert.deepEqual(licensedModules(plan, sub, +start - 1), ['attendance']);
  assert.deepEqual(licensedModules(plan, sub, +start), ['attendance','fees']);
  assert.deepEqual(licensedModules(plan, sub, +end), ['attendance']);
  grantPeriod(sub, end, renewal, start);
  assert.equal(sub.modulePeriods.length, 1);
  assert.deepEqual(licensedModules(plan, sub, +end), ['attendance','fees']);
  assert.deepEqual(licensedModules(plan, sub, +renewal), ['attendance']);
  grantPeriod(sub, renewal, null, renewal);
  assert.deepEqual(licensedModules(plan, sub, +new Date('2037-05-14')), ['attendance','fees']);
  assert.equal(effectiveModules({ enabledModules: { fees: false } }, plan, { modulePeriods: [{ start: new Date(0), key: 'fees' }] }).fees, false);
});

test('company add-ons are charged with the plan, grant access only on posting and stay isolated across tenants',
  { skip: process.env.ARION_ISOLATED_TEST !== '1', timeout: 60000 }, async t => {
    const uri = new URL(process.env.MONGODB_URI);
    assert.equal(uri.hostname, '127.0.0.1');
    assert.match(uri.pathname, /^\/arion_staging_[a-f0-9]{16}$/);
    await mongoose.connect(uri.href);
    t.after(() => mongoose.disconnect());
    const password = randomBytes(20).toString('hex');
    const root = 'http://127.0.0.1:' + process.env.PORT + '/api';
    const send = async (token, path, expected = 200, body, method = body ? 'POST' : 'GET') => {
      const response = await fetch(root + path, { method, headers: { 'Content-Type': 'application/json',
        ...(token && { authorization: 'Bearer ' + token }) }, body: body && JSON.stringify(body) });
      const data = await response.json();
      assert.equal(response.status, expected, method + ' ' + path + ' ' + (data.message || ''));
      return data;
    };
    const login = async (name, franchise) => {
      const email = name + '@example.org';
      await User.create({ name, email, password, franchise, role: franchise ? 'school_admin' : 'super_admin' });
      return (await send(null, '/auth/login', 200, { identifier: email, password, portal: franchise ? 'help' : 'company' })).token;
    };
    const owner = await login('addonowner');
    const plan = await Plan.create({ code: 'EXTRAS', name: 'Optional modules', billingCycle: 'monthly', price: 800, allowedModules: ['library'] });
    const register = async code => {
      const school = await School.create({ name: code, code, owner: { name: 'QA', email: code + '@example.org', mobile: '9898912345' },
        address: { street: 'Test', city: 'Test', state: 'Goa', pincode: '403001' } });
      const sub = await Subscription.create({ school: school._id, plan: plan._id, status: 'trial' });
      return { school, sub, token: await login(code, school.id) };
    };
    const first = await register('EXTRA-A');
    const second = await register('EXTRA-B');
    const profile = '/platform-admin/schools/' + first.school.id;
    const billing = '/platform-admin/subscriptions/' + first.school.id;
    const endpoint = billing + '/add-ons';
    const receipts = '/school-fees/receipts';
    const version = first.sub.updatedAt;
    const items = [{ key: 'fees', price: '45.25' }];
    const payload = { version, reason: 'Approved module agreement', items };
    const reload = () => Subscription.findById(first.sub.id);
    await send(first.token, endpoint, 403, payload, 'PUT');
    await send(owner, endpoint, 400, { ...payload, reason: '' }, 'PUT');
    await send(owner, endpoint, 409, { ...payload, items: [{ key: 'library', price: 99 }] }, 'PUT');
    for (const invalid of [[...items, ...items], [{ key: 'unknown', price: 1 }], [{ key: 'fees', price: '0.001' }], [{ key: 'fees', price: -5 }]]) {
      await send(owner, endpoint, 400, { ...payload, items: invalid }, 'PUT');
    }
    const selection = (await send(owner, endpoint, 200, payload, 'PUT')).data;
    assert.equal(selection.amountPaise, 84525);
    await send(owner, endpoint, 409, payload, 'PUT');
    await send(owner, '/platform-admin/plans/' + plan.id, 409, { allowedModules: ['library','fees'] }, 'PUT');
    assert.equal((await send(first.token, receipts, 403)).code, 'MODULE_DISABLED');
    const day = n => new Date(Date.now() + 19800000 + 86400000 * n).toISOString().slice(0,10);
    await send(owner, '/platform-admin/promotions', 201, { code: 'ADDONTEST', type: 'percent', value: 10, limit: 1, from: day(-1), to: day(1) });
    const reduced = (await send(owner, billing + '/discount', 200, { code: 'ADDONTEST', version: selection.updatedAt }, 'PUT')).data;
    assert.equal(reduced.amountPaise, 76525);
    const invoice = { amount: '765.25', paymentMethod: 'manual', paymentReference: 'MODULE-QA-001', version: reduced.updatedAt };
    await send(owner, billing + '/invoices', 400, { ...invoice, amount: 720 });
    await send(first.token, receipts, 403);
    const paid = (await send(owner, billing + '/invoices', 201, invoice)).data;
    assert.equal(paid.addOns[0].amountPaise, 4525);
    assert.equal(paid.discount.saving, 8000);
    assert.equal(paid.amount, 765.25);
    await send(first.token, receipts);
    await send(second.token, receipts, 403);
    const report = await build({ search: first.school.code }, new Date(), 'recurring');
    assert.equal(report.rows[0].monthlyINR, 845.25);
    const current = await reload();
    const revision = (await send(owner, endpoint, 200, { ...payload, version: current.updatedAt, items: [{ key: 'fees', price: 42 }] }, 'PUT')).data;
    assert.equal(revision.amountPaise, 84200);
    await send(owner, endpoint, 200, { ...payload, version: revision.updatedAt, items: [] }, 'PUT');
    const after = await reload();
    assert.equal(after.invoices[0].addOns[0].amountPaise, 4525);
    assert.equal(after.addOns.length, 0);
    assert.ok((await send(owner, profile)).data.allowedModules.includes('fees'));
    await send(first.token, receipts);
    await send(owner, profile + '/features', 200, { enabledModules: { fees: false } }, 'PATCH');
    await send(first.token, receipts, 403);
    await send(owner, profile + '/features', 200, { enabledModules: { fees: true } }, 'PATCH');
    await send(first.token, receipts);
    await send(owner, billing + '/lifecycle', 200, { action: 'cancel', version: after.updatedAt, reason: 'Customer cancellation' });
    await send(first.token, receipts, 402);
    const cancelled = await reload();
    await send(owner, billing + '/lifecycle', 200, { action: 'restore', version: cancelled.updatedAt, reason: 'Reinstatement' });
    await send(first.token, receipts);
    const events = (await send(owner, profile)).data.events.filter(e => e.action === 'add_ons');
    assert.equal(events.length, 3);
    assert.equal(events[0].before.addOns[0].amountPaise, 4200);
    assert.equal(events[0].after.addOns.length, 0);
  });
