const test = require('node:test');
const assert = require('node:assert/strict');
const { randomBytes } = require('node:crypto');
const mongoose = require('mongoose');
const User = require('../models/User');
const School = require('../models/SchoolCampus');
const Ticket = require('../models/CompanyTicket');
const { scan } = require('../services/companyFileScan');

test('production file policy blocks missing or invalid scanners and an unavailable local listener', async () => {
  const bytes = Buffer.from('attachment');
  assert.equal(await scan(bytes, { NODE_ENV: 'production' }), 'blocked');
  assert.equal(await scan(bytes, { COMPANY_SCAN_REQUIRED: 'true' }), 'blocked');
  assert.equal(await scan(bytes, { COMPANY_CLAMD_PORT: '70000' }), 'blocked');
  assert.equal(await scan(bytes, { NODE_ENV: 'development' }), 'development');
  const listener = require('node:net').createServer();
  await new Promise(resolve => listener.listen(0, '127.0.0.1', resolve));
  const port = listener.address().port;
  await new Promise(resolve => listener.close(resolve));
  assert.equal(await scan(bytes, { COMPANY_CLAMD_PORT: String(port) }), 'blocked');
});

test('overdue support escalation serializes worker runs, rechecks grants and protects school visibility',
  { skip: process.env.ARION_ISOLATED_TEST !== '1', timeout: 90000 }, async t => {
    const db = new URL(process.env.MONGODB_URI);
    assert.equal(db.hostname, '127.0.0.1');
    assert.match(db.pathname, /^\/arion_staging_[a-f0-9]{16}$/);
    await mongoose.connect(db.href);
    t.after(() => mongoose.disconnect());
    const password = randomBytes(20).toString('hex');
    const origin = 'http://127.0.0.1:' + process.env.PORT + '/api';
    async function call(token, endpoint, expected = 200, body, method = body ? 'POST' : 'GET') {
      const response = await fetch(origin + endpoint, { method, headers: {
        'Content-Type': 'application/json', ...(token && { Authorization: 'Bearer ' + token })
      }, body: body && JSON.stringify(body) });
      const data = await response.json();
      assert.equal(response.status, expected, method + ' ' + endpoint + ' ' + (data.message || ''));
      return data;
    }
    const school = await School.create({ name: 'Support automation school', code: 'SLA171',
      owner: { name: 'Owner', email: 'sla171@example.org', mobile: '9817171717' },
      address: { street: 'School', city: 'QA', state: 'Goa', pincode: '403001' } });
    async function signIn(name, role, permissions) {
      const email = name + '@example.org';
      const actor = await User.create({ name, email, role, password, ...(role === 'school_owner' && { franchise: school.id }),
        ...(permissions && { company: { job: 'Support executive', permissions } }) });
      const account = await call(null, '/auth/login', 200, { identifier: email, password, portal: role === 'school_owner' ? 'help' : 'company' });
      return { id: actor.id, token: account.token };
    }
    const { token: admin } = await signIn('supportowner171', 'super_admin');
    const agent = await signIn('supportagent171', 'company_employee', ['support','support.manage']);
    const { token: schoolToken } = await signIn('supportschool171', 'school_owner');
    const desk = '/platform-admin/support';
    const rule = desk + '/escalations/rule';
    const checkNow = desk + '/escalations/check';
    const current = (await call(admin, desk + '/options')).data.escalation;
    const config = { enabled: true, agent: agent.id, afterMinutes: 10, email: true, revision: current.__v };
    await call(agent.token, rule, 403, config, 'PUT');
    await call(schoolToken, '/company-help/escalations/check', 403, {});
    await call(admin, rule, 400, { ...config, afterMinutes: 1500 }, 'PUT');
    await call(admin, rule, 400, { ...config, agent: school.id }, 'PUT');
    await call(admin, rule, 200, config, 'PUT');
    await call(admin, rule, 409, config, 'PUT');
    const write = async (subject, minutes, extra = {}) => {
      const ticket = await call(schoolToken, '/company-help', 201, { subject, category: 'technical', message: 'Review requested' });
      await Ticket.updateOne({ _id: ticket.id }, { $set: { dueAt: new Date(Date.now() - minutes * 60000), ...extra } });
      return ticket.id;
    };
    const id = await write('Overdue automation', 11);
    const excluded = [
      await write('Grace interval', 5), await write('Response sent', 15, { firstReplyAt: new Date() }),
      await write('Resolved ticket', 15, { status: 'resolved' })
    ];
    await Promise.all([call(admin, checkNow, 200, {}), call(admin, checkNow, 200, {})]);
    const ticket = (await call(agent.token, desk + '/' + id)).data;
    assert.equal(ticket.priority, 'urgent');
    assert.equal(ticket.assignee._id, agent.id);
    assert.equal(ticket.events.filter(e => e.system).length, 1);
    assert.equal(ticket.alert.status, 'off');
    assert.equal(ticket.alert.attempts, 1);
    const alert = desk + '/escalations/' + id + '/resend';
    await call(agent.token, alert, 403, {});
    assert.equal((await call(admin, alert, 200, {})).status, 'off');
    assert.equal((await call(agent.token, desk + '?filter=escalated')).total, 1);
    const own = (await call(schoolToken, '/company-help/' + id)).data;
    assert.equal(own.assignee, undefined);
    assert.equal(own.alert, undefined);
    assert.equal(own.events.length, 1);
    assert.equal((await call(schoolToken, '/company-help/options')).data.escalation, undefined);
    assert.equal(await Ticket.countDocuments({ _id: { $in: excluded }, escalatedAt: { $ne: null } }), 0);
    await User.updateOne({ _id: agent.id }, { $set: { isActive: false } });
    const next = await write('Revoked destination', 15);
    assert.ok((await call(admin, checkNow, 200, {})).data.unavailable);
    assert.equal((await Ticket.findById(next)).escalatedAt, undefined);
    await call(admin, rule, 200, { enabled: false, email: false, afterMinutes: 0, revision: config.revision + 1 }, 'PUT');
    assert.equal((await call(admin, checkNow, 200, {})).data.escalated, 0);
  });
