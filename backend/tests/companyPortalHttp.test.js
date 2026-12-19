const test = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const { randomBytes } = require('node:crypto');
const { range, csvCell } = require('../services/companyReports');
const User = require('../models/User');
const School = require('../models/SchoolCampus');
const Plan = require('../models/SubscriptionPlan');
const Subscription = require('../models/SchoolSubscription');
const { billingEnd } = require('../services/provisionSchool');

test('company reporting accepts calendar dates in India and exports safe literal CSV cells', () => {
  const now = new Date('2026-02-28T19:05:00Z');
  const window = range({}, now);
  assert.equal(window.to, '2026-03-01');
  assert.equal(new Date(window.end).toISOString(), '2026-03-01T18:30:00.000Z');
  assert.throws(() => range({ from: '2026-02-29' }, now));
  assert.throws(() => range({ from: '2024-01-01', to: '2026-01-01' }, now));
  assert.equal(csvCell(' =2,"3"'), '"\' =2,""3"""');
});

test('company employee grants, sales ownership, support isolation, payment replay and reporting',
  { skip: process.env.ARION_ISOLATED_TEST !== '1', timeout: 90000 }, async t => {
    const db = new URL(process.env.MONGODB_URI);
    assert.equal(db.hostname, '127.0.0.1');
    assert.match(db.pathname, /^\/arion_staging_[a-f0-9]{16}$/);
    await mongoose.connect(db.href);
    t.after(() => mongoose.disconnect());
    const base = 'http://127.0.0.1:' + process.env.PORT + '/api';
    const company = '/platform-admin';
    const password = randomBytes(20).toString('hex');
    async function request(token, path, expected = 200, body, method = body ? 'POST' : 'GET') {
      const form = body instanceof FormData;
      const response = await fetch(base + path, { method, headers: {
        ...(form ? {} : { 'Content-Type': 'application/json' }),
        ...(token ? { Authorization: 'Bearer ' + token } : {})
      }, body: form ? body : body && JSON.stringify(body) });
      const result = response.headers.get('content-type')?.includes('json') ? await response.json() : await response.text();
      if (expected) assert.equal(response.status, expected, method + ' ' + path + ' ' + (result.message || ''));
      return { status: response.status, ...typeof result === 'string' ? { text: result } : result };
    }
    async function login(email, portal = 'company') {
      return (await request(null, '/auth/login', 200, { identifier: email, password, portal })).token;
    }
    const existing = async (name, role, franchise) => {
      const account = await User.create({ name, role, franchise, password, email: name + '@example.org' });
      return login(account.email, franchise ? 'help' : 'company');
    };
    const school = async (code, mobile) => School.create({ name: 'Company ' + code, code,
      owner: { name: 'QA', email: code + '@example.org', mobile },
      address: { street: 'Test', city: 'QA', state: 'Goa', pincode: '403001' } });
    const schoolA = await school('PCONE','9695111211');
    const schoolB = await school('PCTWO','9695111212');
    const admin = await existing('companyqa','super_admin');
    const first = await existing('customerqa','school_admin', schoolA._id);
    const second = await existing('customerqb','school_owner', schoolB._id);
    await request(first, company + '/reports/schools', 403);
    await request(first, company + '/support', 403);
    await request(null, company + '/overview', 401);
    await request(admin, company + '/reports/schools?limit=0', 400);
    await request(admin, company + '/overview?from=2026-02-30', 400);
    await request(admin, company + '/reports/unknown', 400);
    await request(admin, company + '/team', 400, { job: 'Developer', permissions: ['admin'], name: 'Unauthorized', email: 'bad@example.org' });
    const team = (await request(admin, company + '/team')).templates;
    async function employee(name, job) {
      const member = { job, name, email: name + '@example.org', department: 'QA', designation: job, permissions: team[job] };
      const response = await request(admin, company + '/team', 201, member);
      const body = { token: response.token, password };
      assert.equal(response.data.status, 'invited');
      await request(null, company + '/public/activate', 200, body);
      await request(null, company + '/public/activate', 409, body);
      const token = await login(member.email);
      const account = (await request(token, company + '/session')).user;
      assert.equal(account.role, 'company_employee');
      assert.ok(!JSON.stringify(account).includes(body.token));
      return { id: response.data._id, token, member };
    }
    const support = await employee('supportqa','Support executive');
    const sales = await employee('salesqa','Sales executive');
    const finance = await employee('financeqa','Finance manager');
    const auditor = await employee('auditqa','Read-only auditor');
    for (const path of ['/students','/users','/platform-admin/schools','/platform-admin/team','/platform-admin/overview','/platform-admin/subscriptions']) {
      await request(support.token, path, 403);
    }
    await request(sales.token, company + '/support', 403);
    await request(auditor.token, company + '/health');
    await request(auditor.token, company + '/team', 403, {});
    const salesApi = company + '/sales';
    const lead = (await request(admin, company + '/leads', 201, { schoolName: 'Scope QA', contactName: 'Sales QA',
      phone: '9695111232', email: 'scopeqa@example.org', source: 'manual' })).data;
    const leadPath = salesApi + '/' + lead._id;
    assert.equal((await request(sales.token, salesApi)).total, 0);
    await request(sales.token, leadPath, 403, { type: 'assignment', assignedTo: sales.id, version: 0 }, 'PATCH');
    await request(admin, leadPath, 200, { type: 'assignment', assignedTo: sales.id, version: 0 }, 'PATCH');
    const contact = { type: 'proposal', stage: 'negotiation', quote: 4200, note: 'School requested annual offer', version: 1,
      nextFollowUp: new Date(Date.now() - 30000).toISOString() };
    await request(sales.token, leadPath, 200, contact, 'PATCH');
    await request(sales.token, leadPath, 409, contact, 'PATCH');
    const due = (await request(sales.token, salesApi + '?stage=due')).data;
    assert.equal(due.length, 1);
    assert.equal(due[0].interactions[1].quote, 4200);
    await request(admin, company + '/support/sla', 400, { normal: 1, high: 3, urgent: 6 }, 'PUT');
    await request(admin, company + '/support/sla', 200, { normal: 12, high: 4, urgent: 1 }, 'PUT');
    const ticket = await request(first, '/company-help', 201, { school: schoolB.id, subject: 'Check invoice', category: 'billing', message: 'Please confirm.' });
    const path = company + '/support/' + ticket.id;
    const customer = '/company-help/' + ticket.id;
    await request(second, customer, 404);
    await request(support.token, path, 404);
    assert.equal((await request(first, customer)).data.school._id, schoolA.id);
    await request(admin, path, 200, { action: 'assign', agent: support.id, version: 0 }, 'PATCH');
    await request(support.token, path, 409, { action: 'reply', version: 0, message: 'Late' }, 'PATCH');
    const file = new FormData();
    file.set('action','note'); file.set('message','For internal use'); file.set('version', '1');
    file.set('attachment', new Blob(['%PDF-1.4\nQA']), 'note.pdf');
    await request(support.token, path, 200, file, 'PATCH');
    const internal = (await request(support.token, path)).data.events.at(-1);
    assert.ok(internal.attachment);
    const suffix = '/files/' + internal.attachment;
    await request(first, customer + suffix, 404);
    assert.equal((await request(support.token, path + suffix)).text, '%PDF-1.4\nQA');
    assert.equal((await request(first, customer)).data.events.length, 1);
    await request(support.token, path, 200, { action: 'escalate', version: 2 }, 'PATCH');
    await request(support.token, path, 200, { action: 'reply', message: 'Confirmed.', version: 3 }, 'PATCH');
    await request(support.token, path, 200, { action: 'status', status: 'resolved', version: 4 }, 'PATCH');
    await request(first, customer, 200, { action: 'rating', rating: 4, version: 5 }, 'PATCH');
    const closed = (await request(first, customer)).data;
    assert.equal(closed.rating, 4);
    assert.ok(closed.firstReplyAt && closed.resolvedAt);
    assert.ok(!JSON.stringify(closed).includes('For internal use'));
    await request(first, customer, 400, { action: 'rating', rating: 2, version: 6 }, 'PATCH');

    const plan = await Plan.create({ name: 'Billing QA', code: 'BILLQA', price: 1200.75, billingCycle: 'quarterly' });
    const planPath = company + '/subscriptions/' + schoolA.id;
    const invoice = planPath + '/invoices';
    await request(admin, planPath, 200, { planId: plan.id, status: 'trial' }, 'PUT');
    const data = { amount: 1200.75, paymentMethod: 'bank_transfer', paymentReference: 'QA-PORTAL-001' };
    await request(auditor.token, invoice, 403, data);
    await request(finance.token, invoice, 400, { ...data, amount: -1 });
    const payments = await Promise.all([1,2].map(() => request(finance.token, invoice, null, data)));
    assert.deepEqual(payments.map(p => p.status).sort(), [200, 201], payments.map(p => p.message).join(' '));
    const paid = await Subscription.findOne({ school: schoolA.id });
    assert.equal(paid.invoices.length, 1);
    assert.equal(paid.invoices[0].kind, 'conversion');
    assert.equal(+paid.currentPeriodEnd, +billingEnd(paid.currentPeriodStart, plan.billingCycle));
    assert.equal(+(await School.findById(schoolA.id)).planExpiresAt, +paid.currentPeriodEnd);
    await request(finance.token, invoice, 409, { ...data, amount: 10 });
    await request(finance.token, invoice, 201, { ...data, paymentReference: 'QA-PORTAL-002' });
    const overview = (await request(auditor.token, company + '/overview')).data;
    assert.ok(overview.metrics.periodRevenue >= 2401.5);
    assert.ok(overview.metrics.renewals && overview.metrics.conversions);
    assert.ok(overview.systemHealth.databaseBytes > 0);
    const reports = company + '/reports/';
    assert.equal((await request(finance.token, reports + 'recurring?search=PCONE')).data.rows[0].monthlyINR, 400.25);
    const revenue = (await request(auditor.token, reports + 'revenue?search=PCONE&page=2&limit=1')).data;
    assert.equal(revenue.total, 2);
    assert.equal(revenue.rows.length, 1);
    const csv = (await request(auditor.token, reports + 'revenue?search=PCONE&format=csv')).text;
    assert.equal(csv.trim().split('\n').length, 3);
    assert.ok(!csv.includes('PCTWO'));
    const accountPath = company + '/team/' + support.id;
    await request(admin, accountPath, 200, { ...support.member, permissions: ['health'], action: 'edit' }, 'PATCH');
    await request(support.token, path, 401);
    const updated = await login(support.member.email);
    await request(updated, path, 403);
    await request(updated, company + '/health');
    await request(admin, accountPath, 200, { action: 'disable' }, 'PATCH');
    await request(updated, company + '/health', 401);
    const renewed = await request(admin, accountPath, 200, { action: 'invite' }, 'PATCH');
    await request(null, company + '/public/activate', 200, { token: renewed.token, password });
    assert.ok((await request(admin, accountPath + '/activity')).data.length > 0);
  });
