const test = require('node:test');
const assert = require('node:assert/strict');
const { randomBytes } = require('node:crypto');
const mongoose = require('mongoose');
const User = require('../models/User');
const School = require('../models/SchoolCampus');
const Subscription = require('../models/SchoolSubscription');
const Plan = require('../models/SubscriptionPlan');
const { filters } = require('../services/companyCashbook');

test('cash book search treats punctuation literally and rejects invalid pagination', () => {
  assert.ok(filters({ search: 'A.[1]+' }).search.test('a.[1]+'));
  assert.ok(!filters({ search: 'A.[1]+' }).search.test('AB11'));
  for (const value of [{ search: {} }, { search: '*'.repeat(101) }, { page: '0' }, { page: 2.5 }]) {
    assert.throws(() => filters(value), { statusCode: 400 });
  }
});

test('company expenses preserve posted values, separate later corrections and reconcile invoice cash to CSV',
  { skip: process.env.ARION_ISOLATED_TEST !== '1', timeout: 90000 }, async t => {
    const db = new URL(process.env.MONGODB_URI);
    assert.equal(db.hostname, '127.0.0.1');
    assert.match(db.pathname, /^\/arion_staging_[a-f0-9]{16}$/);
    await mongoose.connect(db.href);
    t.after(() => mongoose.disconnect());
    const root = 'http://127.0.0.1:' + process.env.PORT + '/api';
    const password = randomBytes(20).toString('hex');
    async function call(token, path, expected = 200, data, method = data ? 'POST' : 'GET') {
      const response = await fetch(root + path, { method,
        headers: { 'Content-Type': 'application/json', ...(token && { Authorization: 'Bearer ' + token }) },
        body: data && JSON.stringify(data) });
      const result = response.headers.get('content-type')?.includes('json') ? await response.json() : await response.text();
      if (expected) assert.equal(response.status, expected, method + ' ' + path + ' ' + (result.message || ''));
      if (!expected) return response.status;
      return result;
    }
    const campus = await School.create({ name: 'Cash book audit campus', code: 'CBAUDIT',
      owner: { name: 'QA', email: 'cashbook@example.org', mobile: '9211111222' },
      address: { street: 'First', city: 'QA', state: 'Goa', pincode: '403001' } });
    async function login(name, role, permissions) {
      const email = name + '@example.org';
      const school = role === 'school_owner';
      await User.create({ name, email, role, password, ...(school && { franchise: campus.id }),
        ...(permissions && { company: { job: 'Finance manager', permissions } }) });
      return (await call(null, '/auth/login', 200, { identifier: email, password, portal: school ? 'help' : 'company' })).token;
    }
    const manager = await login('expmanager', 'company_employee', ['finance', 'finance.write']);
    const auditor = await login('expreader', 'company_employee', ['finance']);
    const owner = await login('expowner', 'super_admin');
    const customer = await login('expcustomer', 'school_owner');
    const desk = '/platform-admin/finance/expenses';
    const book = '/platform-admin/finance/cashbook?search=TX167-';
    const day = offset => new Date(Date.now() + 19800000 + 86400000 * offset).toISOString().slice(0, 10);
    const payment = { reference: 'tx167-aaa', amountPaise: 4999, purpose: 'Service provision',
      category: 'Services', method: 'Bank transfer', vendor: '=Unsafe, "Finance"', paidOn: day(-1) };
    await call(customer, desk, 403);
    await call(customer, book + '&format=csv', 403);
    await call(auditor, desk, 403, payment);
    await call(manager, book + '&from=2026-02-30', 400);
    await call(manager, book + '&type=bogus', 400);
    await call(manager, desk + '?category=no', 400);
    for (const patch of [{ vendor: '' }, { purpose: '  ' }, { category: '???' }, { amountPaise: 0 }, { amountPaise: 2.2 },
      { amountPaise: '100' }, { paidOn: day(1) }, { reference: '1' }, { method: '???' }]) {
      await call(manager, desk, 400, { ...payment, ...patch });
    }
    const draft = (await call(manager, desk, 201, { ...payment, status: 'posted' })).data;
    assert.equal(draft.status, 'draft');
    assert.equal((await call(auditor, book)).total, 0);
    await call(manager, desk, 409, { ...payment, reference: 'TX167-AAA' });
    const path = desk + '/' + draft._id;
    const edited = (await call(manager, path, 200, { ...payment, version: draft.__v, amountPaise: 5001 }, 'PATCH')).data;
    assert.equal(edited.history[1].previous.amountPaise, 4999);
    await call(manager, path + '/post', 409, { version: draft.__v });
    const posts = await Promise.all([1,2].map(() => call(manager, path + '/post', null, { version: edited.__v })));
    assert.deepEqual(posts.sort(), [200, 409]);
    const listing = await call(auditor, desk + '?status=posted&category=Services&search=tx167-aaa');
    assert.equal(listing.total, 1);
    const posted = listing.data[0];
    assert.equal(posted.history[2].actor.name, 'expmanager');
    await call(manager, path, 409, { version: posted.__v }, 'DELETE');
    await call(manager, path, 409, { ...payment, version: posted.__v }, 'PATCH');
    await call(manager, path + '/reverse', 403, { version: posted.__v, reason: 'Review' });
    await call(owner, path + '/reverse', 400, { version: posted.__v, reason: ' ' });
    const correction = { version: posted.__v, reason: 'Duplicate expense' };
    await call(owner, path + '/reverse', 200, correction);
    await call(owner, path + '/reverse', 409, correction);
    const yesterday = await call(auditor, book + '&from=' + day(-1) + '&to=' + day(-1));
    assert.equal(yesterday.totals.net, -5001);
    assert.equal(yesterday.totals.reversal, 0);
    assert.equal((await call(auditor, book + '&from=' + day(0))).totals.net, 5001);
    const plan = await Plan.create({ name: 'Cash audit', code: 'CASH167', price: 233.21 });
    await Subscription.create({ school: campus.id, plan: plan.id, status: 'trial', trialEndsAt: new Date(Date.now() + 86400000) });
    await call(manager, '/platform-admin/subscriptions/' + campus.id + '/invoices', 201,
      { amount: '233.21', paymentMethod: 'bank_transfer', paymentReference: 'TX167-RECEIPT' });
    const summary = await call(auditor, book);
    assert.equal(summary.total, 3);
    assert.deepEqual(summary.totals, { collection: 23321, expense: 5001, reversal: 5001, refund: 0, net: 23321 });
    const csv = await call(auditor, book + '&format=csv');
    assert.ok(csv.includes('"233.21"'));
    assert.ok(csv.includes('"\'=Unsafe, ""Finance"""'));
    assert.ok(csv.includes(campus.name));
    assert.equal(csv.trim().split('\r\n').length, 4);
    const discarded = (await call(manager, desk, 201, { ...payment, reference: 'TX167-DISCARD' })).data;
    await call(manager, desk + '/' + discarded._id, 200, { version: discarded.__v }, 'DELETE');
    assert.equal((await call(manager, desk + '?status=discarded&search=TX167-DISCARD')).total, 1);
    assert.equal((await call(manager, book)).total, 3);
    for (let i = 1; i <= 21; i++) {
      const row = (await call(manager, desk, 201, { ...payment, reference: 'TX167-PAGE-' + i, amountPaise: i })).data;
      await call(manager, desk + '/' + row._id + '/post', 200, { version: row.__v });
    }
    const last = await call(auditor, book + 'PAGE-&page=2');
    assert.equal(last.data.length, 1);
    assert.equal(last.pages, 2);
    assert.equal(last.totals.net, -231);
    assert.equal((await call(auditor, desk + '?search=TX167-PAGE-&page=2')).data.length, 1);
    assert.equal((await call(auditor, book + 'PAGE-&page=2&format=csv')).trim().split('\r\n').length, 22);
  });
