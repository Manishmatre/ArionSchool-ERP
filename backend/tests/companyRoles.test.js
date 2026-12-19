const test = require('node:test');
const assert = require('node:assert/strict');
const { randomBytes } = require('node:crypto');
const mongoose = require('mongoose');
const User = require('../models/User');

test('company invitations stay offline without explicit mail settings and a secure portal origin', async () => {
  const send = require('../services/companyInviteMail');
  const token = randomBytes(32).toString('hex');
  const names = ['COMPANY_INVITE_EMAIL_ENABLED','SMTP_HOST','SMTP_USER','SMTP_PASS','SMTP_FROM','SMTP_PORT','PLATFORM_ADMIN_URL'];
  const prior = new Map(names.map(key => [key, process.env[key]]));
  try {
    process.env.COMPANY_INVITE_EMAIL_ENABLED = 'false';
    assert.equal(await send('team@example.org', token), 'off');
    process.env.COMPANY_INVITE_EMAIL_ENABLED = 'true';
    process.env.SMTP_HOST = '';
    assert.equal(await send('team@example.org', token), 'unconfigured');
    Object.assign(process.env, { SMTP_HOST: 'localhost', SMTP_USER: 'local', SMTP_PASS: token,
      SMTP_PORT: '587', SMTP_FROM: 'team@example.org', PLATFORM_ADMIN_URL: 'http://localhost' });
    assert.equal(await send('team@example.org', token), 'unconfigured');
    process.env.PLATFORM_ADMIN_URL = 'https://portal.example.org';
    assert.equal(await send('one@example.org,two@example.org', token), 'unconfigured');
  } finally {
    for (const [name, value] of prior) {
      if (value === undefined) delete process.env[name];
      else process.env[name] = value;
    }
  }
});

test('each employee template enforces independent read boundaries and assignment changes revoke prior sessions',
  { skip: process.env.ARION_ISOLATED_TEST !== '1', timeout: 90000 }, async t => {
    const db = new URL(process.env.MONGODB_URI);
    assert.equal(db.hostname, '127.0.0.1');
    assert.match(db.pathname, /^\/arion_staging_[a-f0-9]{16}$/);
    await mongoose.connect(db.href);
    t.after(() => mongoose.disconnect());
    const password = randomBytes(16).toString('hex');
    const origin = 'http://127.0.0.1:' + process.env.PORT + '/api/';
    async function call(token, endpoint, status = 200, data, method = data ? 'POST' : 'GET') {
      const url = endpoint === 'login' ? 'auth/login' : 'platform-admin/' + endpoint;
      const response = await fetch(origin + url, { method, headers: {
        'Content-Type': 'application/json', ...(token && { Authorization: 'Bearer ' + token })
      }, body: data && JSON.stringify(data) });
      const body = await response.json();
      assert.equal(response.status, status, method + ' ' + endpoint + ' ' + (body.message || ''));
      return body;
    }
    const login = async identifier => (await call(null, 'login', 200, { identifier, portal: 'company', password })).token;
    const owner = await User.create({ name: 'Role owner', role: 'super_admin', email: 'owner169@example.org', password });
    const admin = await login(owner.email);
    const policies = {
      'Operations manager': ['overview','reports','support','sales'], 'Sales manager': ['sales'],
      'Sales executive': ['sales'], 'Support manager': ['support'], 'Support executive': ['support'],
      'Finance manager': ['reports','finance'], 'Finance executive': ['finance'],
      'Technical administrator': ['support','health'], Developer: ['health'],
      'Read-only auditor': ['overview','reports','finance','health']
    };
    const pages = { overview: 'overview', reports: 'reports/schools', support: 'support', sales: 'sales',
      finance: 'finance/expenses', health: 'health', admin: 'team' };
    const { templates } = await call(admin, 'team');
    let idx = 0;
    for (const [job, access] of Object.entries(policies)) {
      await t.test(job, async () => {
        const email = 'role169-' + (++idx) + '@example.org';
        const data = await call(admin, 'team', 201, { job, permissions: templates[job], name: job,
          email, department: 'Test', designation: job });
        assert.equal(data.mail, 'off');
        await call(null, 'public/activate', 200, { token: data.token, password });
        const token = await login(email);
        for (const [area, route] of Object.entries(pages)) await call(token, route, access.includes(area) ? 200 : 403);
        await call(token, 'team-roles', 403, { name: 'forbidden', permissions: ['finance'] });
        await call(token, 'finance/expenses', job === 'Finance manager' ? 400 : 403, {});
      });
    }
    const book = await call(admin, 'team');
    const revision = book.roleRevision;
    const role = { name: 'QA controls', permissions: ['finance','health'], revision };
    await call(admin, 'team-roles', 400, { ...role, permissions: ['admin'] });
    await call(admin, 'team-roles', 400, { ...role, permissions: ['reports.schedule'] });
    await call(admin, 'team-roles', 201, role);
    await call(admin, 'team-roles', 409, role);
    const email = 'roles169@example.org';
    const profile = { job: 'Support executive', roles: ['Support executive',role.name], name: 'Multi role',
      department: 'Test', designation: 'QA', email, roleRevision: revision + 1, permissions: ['support','finance','reports'] };
    await call(admin, 'team', 409, { ...profile, roleRevision: revision });
    const invited = await call(admin, 'team', 201, profile);
    const path = 'team/' + invited.data._id;
    await User.updateOne({ _id: invited.data._id }, { $set: { inviteExpires: new Date(0) } });
    await call(null, 'public/activate', 409, { token: invited.token, password });
    const resend = await call(admin, path, 200, { action: 'invite' }, 'PATCH');
    await call(null, 'public/activate', 409, { token: invited.token, password });
    await call(null, 'public/activate', 200, { token: resend.token, password });
    const first = await login(email);
    await call(first, 'health', 403);
    await call(first, 'finance/expenses');
    await call(first, 'support');
    await call(first, 'reports/schools');
    const edit = { ...role, revision: revision + 1, permissions: ['sales','health'] };
    await call(admin, 'team-roles', 409, edit, 'DELETE');
    await call(admin, 'team-roles', 200, edit, 'PATCH');
    await call(first, 'session', 401);
    const second = await login(email);
    await call(second, 'health', 403);
    await call(second, 'finance/expenses', 403);
    await call(second, 'reports/schools');
    const granted = (await call(second, 'session')).user.permissions;
    assert.deepEqual([...granted].sort(), ['reports','sales','support']);
    await call(admin, path, 200, { action: 'edit', ...profile, roles: [profile.job],
      roleRevision: revision + 2, permissions: ['support'] }, 'PATCH');
    await call(second, 'session', 401);
    await call(admin, 'team-roles', 200, { ...edit, revision: revision + 2 }, 'DELETE');
    const audit = (await call(admin, path + '/activity')).access;
    assert.ok(audit.some(event => event.action === 'role updated'));
    assert.ok(audit.some(event => event.action === 'activated'));
    assert.ok(!JSON.stringify(audit).includes(resend.token));
  });
