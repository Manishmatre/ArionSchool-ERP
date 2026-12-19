const { test } = require('node:test');
const assert = require('node:assert/strict');
const { randomBytes } = require('node:crypto');
const mongoose = require('mongoose');
const User = require('../models/User');
const Plan = require('../models/SubscriptionPlan');
const { bounds, incentive } = require('../services/companySalesPerformance');

test('sales months use IST boundaries and incentives round once in paise', () => {
  assert.deepEqual(bounds('2026-12'), { $gte: new Date('2026-11-30T18:30Z'), $lt: new Date('2026-12-31T18:30Z') });
  assert.throws(() => bounds('2026-13'), { statusCode: 400 });
  assert.equal(incentive(10005, 1000), 1001);
  assert.equal(incentive(999999999999, 10000), 999999999999);
});

test('sales documents, school conversion, target attribution, first paid commission and credit review',
  { skip: process.env.ARION_ISOLATED_TEST !== '1', timeout: 90000 }, async t => {
    const db = new URL(process.env.MONGODB_URI);
    assert.equal(db.hostname, '127.0.0.1');
    assert.match(db.pathname, /^\/arion_staging_[a-f0-9]{16}$/);
    await mongoose.connect(db.href);
    t.after(() => mongoose.disconnect());
    const origin = 'http://127.0.0.1:' + process.env.PORT + '/api/';
    const password = randomBytes(20).toString('hex');
    const month = new Date(Date.now() + 19800000).toISOString().slice(0, 7);
    async function call(token, endpoint, expected = 200, body, method = body ? 'POST' : 'GET') {
      const form = body instanceof FormData;
      const url = endpoint === 'login' ? 'auth/login' : 'platform-admin/' + endpoint;
      const result = await fetch(origin + url, { method, headers: { ...(token && { authorization: 'Bearer ' + token }),
        ...(!form && { 'content-type': 'application/json' }) }, body: form ? body : body && JSON.stringify(body) });
      if (!expected) return result.status;
      const data = result.headers.get('content-type')?.includes('json') ? await result.json() : Buffer.from(await result.arrayBuffer());
      assert.equal(result.status, expected, method + ' ' + endpoint + ' ' + (data.message || ''));
      return data;
    }
    async function signIn(name, admin = false) {
      const email = name + '@example.org';
      const actor = await User.create({ name, email, password, role: admin ? 'super_admin' : 'company_employee',
        ...(!admin && { company: { job: 'Sales executive', permissions: ['sales','sales.edit'] } }) });
      return { id: actor.id, token: (await call(null, 'login', 200, { identifier: email, password, portal: 'company' })).token };
    }
    const { token: owner } = await signIn('salessuper170', true);
    const rep = await signIn('seller170');
    const other = await signIn('different170');
    const lead = (await call(owner, 'leads', 201, { schoolName: 'CRM test school', contactName: 'QA',
      email: 'lead170@example.org', phone: '9622222323', source: 'manual' })).data;
    const path = 'sales/' + lead._id;
    await call(owner, path, 200, { type: 'assignment', assignedTo: rep.id, version: 0 }, 'PATCH');
    const policy = { month, employee: rep.id, target: 10, rateBps: 1000, reason: 'Local verification', revision: -1 };
    await call(rep.token, 'sales/goals', 403, policy, 'PUT');
    await call(owner, 'sales/goals', 400, { ...policy, rateBps: 10001 }, 'PUT');
    await call(owner, 'sales/goals', 200, policy, 'PUT');
    await call(owner, 'sales/goals', 409, policy, 'PUT');
    const performance = 'sales/performance?month=' + month;
    const report = await call(rep.token, performance + '&employee=' + other.id);
    assert.equal(report.goal.target, 10);
    assert.equal(report.people.length, 0);
    assert.equal(report.opened, 1);
    assert.equal(report.converted, 0);
    const PDF = require('pdfkit');
    const pdf = new PDF();
    const bytes = [];
    pdf.on('data', chunk => bytes.push(chunk));
    const ended = new Promise(resolve => pdf.once('end', resolve));
    pdf.text('Isolated quotation');
    pdf.end();
    await ended;
    const original = Buffer.concat(bytes);
    function file(content) {
      const value = new FormData();
      value.set('kind','quotation');
      value.set('document', new Blob([content], { type: 'application/pdf' }), 'price.pdf');
      value.set('version', '1');
      return value;
    }
    await call(rep.token, path + '/documents', 400, file('invalid'));
    await call(other.token, path + '/documents', 409, file(original));
    await call(rep.token, path + '/documents', 201, file(original));
    await call(rep.token, path + '/documents', 409, file(original));
    const row = (await call(rep.token, 'sales')).data[0];
    const url = path + '/documents/' + row.interactions.at(-1).document;
    assert.deepEqual(await call(rep.token, url), original);
    await call(other.token, url, 404);
    const unused = (await call(owner, 'leads', 201, { schoolName: 'Unconverted document', contactName: 'QA',
      email: 'unused170@example.org', phone: '9622222311', source: 'manual' })).data;
    const extra = file(original);
    extra.set('version', '0');
    await call(owner, 'sales/' + unused._id + '/documents', 201, extra);
    const Document = require('../models/CompanySalesDocument');
    assert.equal(await Document.countDocuments({ lead: unused._id }), 1);
    await call(owner, 'leads/' + unused._id, 200, null, 'DELETE');
    assert.equal(await Document.countDocuments({ lead: unused._id }), 0);
    assert.equal(await Document.countDocuments({ lead: lead._id }), 1);
    const plan = await Plan.create({ code: 'COMM170', name: 'Sales verification', price: 100.05, trialDays: 15 });
    const converted = await call(owner, 'leads/' + lead._id + '/convert', 201, { planId: plan.id, name: lead.schoolName,
      code: 'CRM170', ownerName: 'QA', ownerEmail: lead.email, ownerMobile: lead.phone, board: 'CBSE',
      street: 'Test', city: 'Test', state: 'Goa', pincode: '403001' });
    const school = converted.data.school._id;
    const trial = await call(rep.token, performance);
    assert.equal(trial.cohort, 1);
    assert.equal(trial.converted, 1);
    assert.equal(trial.total, 0);
    const receipts = 'subscriptions/' + school + '/invoices';
    const data = { amount: '100.05', paymentMethod: 'bank_transfer', paymentReference: 'CRM170-FIRST' };
    const first = await call(owner, receipts, 201, data);
    await call(owner, receipts, 200, data);
    await call(owner, receipts, 201, { ...data, paymentReference: 'CRM170-RENEW' });
    await call(owner, 'sales/goals', 200, { ...policy, revision: 0, rateBps: 2000 }, 'PUT');
    const statement = await call(rep.token, performance);
    assert.equal(statement.total, 1);
    assert.equal(statement.data[0].amountPaise, 1001);
    assert.equal((await call(other.token, performance + '&employee=' + rep.id)).total, 0);
    const decide = 'sales/commissions/' + school;
    const approval = { amountPaise: 1001, reason: 'Reviewed', status: 'approved' };
    await call(rep.token, decide, 403, approval);
    await call(owner, decide, 409, { ...approval, amountPaise: 1 });
    await call(owner, 'finance/credits/' + first.data._id, 201, { revision: 0, invoiceNumber: first.data.invoiceNumber,
      number: 'CR-COMM-170', amountPaise: 1000, day: new Date(Date.now() + 19800000).toISOString().slice(0,10), reason: 'Adjustment' });
    assert.equal((await call(rep.token, performance)).data[0].hold, true);
    await call(owner, decide, 409, approval);
    const rejected = { ...approval, status: 'rejected' };
    const results = await Promise.all([1,2].map(() => call(owner, decide, null, rejected)));
    assert.deepEqual(results.sort(), [200,409]);
    assert.equal((await call(rep.token, performance + '&status=rejected')).total, 1);
    assert.equal((await call(rep.token, performance + '&status=pending')).total, 0);
  });
