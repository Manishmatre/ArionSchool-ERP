const test = require('node:test');
const assert = require('node:assert/strict');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const User = require('../models/User');
const Campus = require('../models/SchoolCampus');
const env = process.env;
test('owner integration checks persist only safe outcomes and perform real database checks',
  { skip: env.ARION_ISOLATED_TEST !== '1' }, async t => {
    const db = new URL(env.MONGODB_URI);
    assert.equal(db.hostname, '127.0.0.1');
    assert.match(db.pathname, /^\/arion_staging_[a-f0-9]{16}$/);
    await mongoose.connect(env.MONGODB_URI);
    t.after(() => mongoose.disconnect());
    const password = require('node:crypto').randomBytes(16).toString('hex');
    const owner = await User.create({ name: 'Operator', email: 'integration174@example.org', role: 'super_admin', password });
    const campus = await Campus.create({ name: 'Probe campus', code: 'CHECK174',
      owner: { name: 'QA', email: 'checks174@example.org', mobile: '9181711833' },
      address: { street: 'First', city: 'Test', state: 'Goa', pincode: '403001' } });
    const school = await User.create({ name: 'Admin', email: 'school174@example.org', role: 'school_admin', password, franchise: campus._id });
    const employee = await User.create({ name: 'Developer', email: 'developer174@example.org', role: 'company_employee', password,
      company: { job: 'Developer', permissions: ['health'] } });
    const collection = mongoose.connection.db.collection('companyintegrationchecks');
    const secrets = [env.COMPANY_RAZORPAY_ACCOUNT_ID, env.COMPANY_RAZORPAY_WEBHOOK_SECRET, env.WHATSAPP_APP_SECRET,
      env.WHATSAPP_VERIFY_TOKEN, env.WHATSAPP_PHONE_ID, env.WHATSAPP_BUSINESS_ACCOUNT_ID, env.MONGODB_URI, env.JWT_SECRET];
    const safe = contents => {
      for (const secret of secrets) assert.ok(secret && !contents.includes(secret), 'Sensitive value exposed');
    };
    const call = async (actor, expected, id = '', body = {}) => {
      const response = await fetch('http://127.0.0.1:' + env.PORT + '/api/platform-admin/integrations' + (id ? '/' + id + '/check' : ''), {
        method: id ? 'POST' : 'GET',
        ...(id && { body: JSON.stringify(body) }),
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + jwt.sign({ id: actor.id }, env.JWT_SECRET, { expiresIn: '3m' }) }
      });
      assert.equal(response.status, expected);
      const text = await response.text();
      safe(text);
      return JSON.parse(text).data;
    };
    for (const actor of [school,employee]) {
      await call(actor, 403);
      await call(actor, 403, 'database');
    }
    await call(owner, 404, 'unknown');
    await call(owner, 400, 'database', { url: 'https://example.invalid' });
    const services = await call(owner, 200);
    assert.deepEqual(services.map(item => item.id).sort(), ['database','email','media','payments','scanner','whatsapp']);
    for (const item of services) {
      if (item.id === 'database') {
        assert.equal(item.issues.length, 0);
        assert.equal((await call(owner, 200, item.id)).state, 'passed');
      } else {
        assert.ok(item.issues.length, 'Isolated testing must block every external provider');
        assert.equal((await call(owner, 200, item.id)).state, 'blocked');
      }
    }
    const stuck = await collection.insertOne({ provider: 'scanner', running: 'scanner', actor: owner._id, state: 'checking',
      at: new Date(Date.now() - 120000) });
    assert.equal((await call(owner, 200, 'scanner')).state, 'blocked');
    const recovered = await collection.findOne({ _id: stuck.insertedId });
    assert.equal(recovered.running, undefined);
    assert.equal(recovered.state, 'interrupted');
    const recorded = await collection.find({ actor: owner._id }).toArray();
    assert.equal(recorded.length, 8);
    safe(JSON.stringify(recorded));
    const checks = (await call(owner, 200)).find(item => item.id === 'database').checks;
    assert.ok(checks.some(row => row.state === 'passed' && row.ms >= 0));
    assert.equal(checks[0].actor, undefined);
  });
