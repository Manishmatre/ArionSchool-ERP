const test = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const { randomBytes } = require('node:crypto');
const School = require('../models/SchoolCampus');
const User = require('../models/User');
const Plan = require('../models/SubscriptionPlan');
const Subscription = require('../models/SchoolSubscription');
const Event = require('../models/CompanySubscriptionEvent');
const { Promotion } = require('../models/CompanyPromotion');
const { calculate, due } = require('../services/companyPromotions');
const { build } = require('../services/companyReports');

test('promotion arithmetic rounds half paise once and refuses zero or negative invoices', () => {
  assert.equal(calculate(105, { type: 'percent', value: 1000 }), 11);
  assert.equal(calculate(104, { type: 'percent', value: 1000 }), 10);
  assert.equal(calculate(999999999999, { type: 'percent', value: 9999 }), 999899999999);
  assert.equal(calculate(105, { type: 'fixed', value: 10 }), 10);
  assert.throws(() => calculate(99, { type: 'fixed', value: 99 }));
  assert.throws(() => calculate(1, { type: 'percent', value: 1 }));
});

test('discount reservation and manual invoice settlement preserve usage limits and historical pricing',
  { skip: process.env.ARION_ISOLATED_TEST !== '1', timeout: 60000 }, async t => {
    const uri = new URL(process.env.MONGODB_URI);
    assert.equal(uri.hostname, '127.0.0.1');
    assert.match(uri.pathname, /^\/arion_staging_[a-f0-9]{16}$/);
    await mongoose.connect(uri.href);
    t.after(() => mongoose.disconnect());
    const password = randomBytes(20).toString('hex');
    const base = 'http://127.0.0.1:' + process.env.PORT + '/api';
    const root = '/platform-admin/promotions';
    const subs = '/platform-admin/subscriptions/';
    const call = async (token, url, expected = 200, body, method = body ? 'POST' : 'GET') => {
      const res = await fetch(base + url, { method, headers: { 'Content-Type': 'application/json',
        ...(token && { authorization: 'Bearer ' + token }) }, body: body && JSON.stringify(body) });
      const json = await res.json();
      if (expected) assert.equal(res.status, expected, method + ' ' + url + ' ' + (json.message || ''));
      return { ...json, status: res.status };
    };
    const operator = async (name, permissions) => {
      const email = 'promo.' + name + '@example.org';
      await User.create({ name, email, password, role: permissions ? 'company_employee' : 'super_admin',
        ...(permissions && { company: { job: 'Finance manager', permissions } }) });
      return (await call(null, '/auth/login', 200, { identifier: email, password, portal: 'company' })).token;
    };
    const owner = await operator('owner');
    const writer = await operator('writer', ['finance','finance.write']);
    const reader = await operator('reader', ['finance']);
    const plan = await Plan.create({ name: 'Promotion plan', code: 'PROMO-QA', price: 999.95 });
    const alternate = await Plan.create({ name: 'Alternate promo plan', code: 'ALT-PROMO-QA', price: 99 });
    const make = async (code, tier) => {
      const school = await School.create({ name: 'Promo ' + code, code, owner: { name: 'QA', email: code + '@example.org', mobile: '9432111777' },
        address: { street: 'Street', city: 'Test', state: 'Goa', pincode: '403001' } });
      return Subscription.create({ school: school.id, plan: tier._id, status: 'trial' });
    };
    const a = await make('OFFER-A', plan), b = await make('OFFER-B', plan), c = await make('OFFER-C', alternate);
    const day = n => new Date(Date.now() + 19800000 + n * 86400000).toISOString().slice(0,10);
    const settings = { code: 'term_10', type: 'percent', value: '10', plan: plan.id, from: day(-1), to: day(1), limit: 1 };
    await call(reader, root, 403, settings);
    await call(writer, root, 403, settings);
    await call(owner, root, 400, { ...settings, value: 100 });
    await call(owner, root, 400, { ...settings, limit: 0 });
    await call(owner, root, 400, { ...settings, to: day(-2) });
    const saved = (await call(owner, root, 201, settings)).data;
    assert.equal(saved.code, 'TERM_10');
    await call(owner, root, 409, settings);
    await call(owner, root + '/' + saved._id, 400, { ...settings, code: 'DIFFERENT', revision: 1 }, 'PATCH');
    const unused = await Plan.create({ name: 'Promotion only', code: 'PROMO-ONLY', price: 100 });
    await call(owner, root, 201, { ...settings, code: 'LINKEDPLAN', plan: unused.id });
    await call(owner, '/platform-admin/plans/' + unused.id, 409, undefined, 'DELETE');
    assert.equal((await call(reader, root + '?search=term_10')).count, 1);
    await call(owner, root + '?page=-1', 400);
    const reserve = (sub, status, code = settings.code, token = writer, method = 'PUT') =>
      call(token, subs + sub.school + '/discount', status, { code, version: sub.updatedAt }, method);
    await reserve(a, 403, settings.code, reader);
    await reserve(c, 409);
    const race = await Promise.all([reserve(a, null), reserve(b, null)]);
    assert.deepEqual(race.map(x => x.status).sort(), [200,409]);
    const winner = race[0].status === 200 ? a : b;
    const reload = () => Subscription.findById(winner.id);
    const first = await reload();
    assert.equal(first.discount.saving, 10000);
    assert.equal(due(first, plan), 89995);
    assert.equal(due(first, alternate), null);
    await reserve(winner, 409, '', writer, 'DELETE');
    await reserve(first, 200, '', writer, 'DELETE');
    assert.equal((await Promotion.findById(saved._id)).reserved, 0);
    await reserve(await reload(), 200);
    await call(owner, '/platform-admin/plans/' + plan.id, 409, { price: 1000 }, 'PUT');
    await call(owner, subs + winner.school, 409, { planId: alternate.id }, 'PUT');
    const url = root + '/' + saved._id;
    const version = (await Promotion.findById(saved._id)).revision;
    await call(owner, url, 409, { ...settings, revision: 1 }, 'PATCH');
    await call(owner, url, 200, { ...settings, revision: version, value: 20, limit: 2 }, 'PATCH');
    const current = await reload();
    const invoice = { amount: 899.95, paymentMethod: 'bank_transfer', paymentReference: 'PROMO-QA-101', version: current.updatedAt };
    const post = (status, body) => call(writer, subs + winner.school + '/invoices', status, body);
    await post(400, { ...invoice, amount: 999.95 });
    assert.equal((await reload()).invoices.length, 0);
    const receipt = (await post(201, invoice)).data;
    assert.equal(receipt.discount.value, 1000);
    assert.equal(receipt.amount, 899.95);
    assert.equal((await post(200, invoice)).replay, true);
    assert.equal((await reload()).discount, undefined);
    await reserve(await reload(), 409);
    const ledger = await build({ search: receipt.invoiceNumber }, new Date(), 'revenue');
    assert.equal(ledger.total, 1);
    assert.equal(ledger.rows[0].amountINR, 899.95);
    const used = await Promotion.findById(saved._id);
    assert.deepEqual([used.used, used.reserved], [1,0]);
    await call(owner, url, 200, { revision: used.revision }, 'DELETE');
    const loser = race[0].status === 200 ? b : a;
    await reserve(loser, 409);
    assert.equal((await call(reader, root + '?archived=true&search=term_10')).count, 1);
    const closed = await call(owner, root, 201, { ...settings, code: 'CLOSED', from: day(-3), to: day(-1) });
    await reserve(loser, 409, closed.data.code);
    const fixed = (await call(owner, root, 201, { ...settings, code: 'FIXED', type: 'fixed', value: '15.25' })).data;
    assert.equal((await reserve(loser, 200, fixed.code)).data.amountPaise, 98470);
    const latest = await Subscription.findById(loser.id);
    await call(owner, subs + loser.school + '/lifecycle', 200, { action: 'cancel', version: latest.updatedAt, reason: 'Closing account' });
    assert.equal((await Promotion.findById(fixed._id)).reserved, 0);
    assert.equal(await Event.countDocuments({ school: winner.school, action: 'discount_reserved' }), 2);
    assert.equal((await reload()).invoices[0].discount.saving, 10000);
  });
