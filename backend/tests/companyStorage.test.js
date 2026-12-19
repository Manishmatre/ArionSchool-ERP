const test = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const { randomBytes } = require('node:crypto');
const School = require('../models/SchoolCampus');
const User = require('../models/User');
const Subscription = require('../models/SchoolSubscription');
const Plan = require('../models/SubscriptionPlan');
const Ticket = require('../models/CompanyTicket');
const storage = require('../services/companyStorage');

test('storage quotas use exact source bytes and never round the allowance up', () => {
  assert.equal(storage.capacity({ storageLimitGb: 1 }), 1000000000);
  assert.equal(storage.capacity(null), null);
  assert.throws(() => storage.capacity({ storageLimitGb: 0 }));
  assert.throws(() => storage.capacity({ storageLimitGb: 99999999 }));
});

test('school uploads enforce quotas and isolate file reservations, failures and downgrade races',
  { skip: process.env.ARION_ISOLATED_TEST !== '1', timeout: 60000 }, async t => {
    const uri = new URL(process.env.MONGODB_URI);
    assert.equal(uri.hostname, '127.0.0.1');
    assert.match(uri.pathname, /^\/arion_staging_[a-f0-9]{16}$/);
    await mongoose.connect(uri.href);
    t.after(() => mongoose.disconnect());
    const root = 'http://127.0.0.1:' + process.env.PORT + '/api';
    const password = randomBytes(22).toString('hex');
    async function request(token, endpoint, expected, body, method = body ? 'POST' : 'GET') {
      const file = body instanceof FormData;
      const response = await fetch(root + endpoint, { method, headers: {
        ...(token && { authorization: 'Bearer ' + token }), ...(!file && { 'content-type': 'application/json' }) },
        body: file ? body : body && JSON.stringify(body) });
      const data = await response.json();
      if (expected) assert.equal(response.status, expected, method + ' ' + endpoint + ' ' + (data.message || ''));
      return { ...data, status: response.status };
    }
    const login = async (name, franchise) => {
      const email = name + '@example.org';
      const account = await User.create({ name, email, password, franchise, role: franchise ? 'school_admin' : 'super_admin' });
      const session = await request(null, '/auth/login', 200, { identifier: email, password, portal: franchise ? 'help' : 'company' });
      return { account, token: session.token };
    };
    const owner = await login('meterowner');
    const tier = await Plan.create({ name: 'Metered files', code: 'USAGE', storageLimitGb: 2 });
    const small = await Plan.create({ name: 'Small files', code: 'SMALLFILE', storageLimitGb: 1 });
    async function customer(code) {
      const school = await School.create({ code, name: code, owner: { name: 'QA', email: code + '@example.org', mobile: '9123456789' },
        address: { street: 'One', city: 'Two', state: 'Goa', pincode: '403001' } });
      await Subscription.create({ school: school.id, plan: tier.id, status: 'active' });
      return { ...await login(code, school.id), school };
    }
    const a = await customer('USAGE-A'), b = await customer('USAGE-B');
    const profile = entity => '/platform-admin/schools/' + entity.school.id;
    const usage = async entity => (await request(owner.token, profile(entity), 200)).data.usage.storage;
    const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=', 'base64');
    const file = () => new Blob([png], { type: 'image/png' });
    const attach = (customer, expected) => {
      const data = new FormData();
      data.set('category', 'billing');
      data.set('subject', 'File quota test');
      data.set('message', 'Attachment allocation');
      data.set('school', b.school.id);
      data.set('attachment', file(), 'receipt.png');
      return request(customer.token, '/company-help', expected, data);
    };
    // Hold a real reservation without allocating a multi-gigabyte test buffer.
    let held;
    await mongoose.connection.transaction(async tx => {
      held = await storage.reserve(tx, { school: a.school._id, actor: a.account._id },
        storage.capacity(tier) - png.length, 'upload');
    });
    assert.equal((await usage(a)).reserved, 2000000000 - png.length);
    assert.equal((await usage(b)).bytes, 0);
    const race = await Promise.all([attach(a), attach(a)]);
    assert.deepEqual(race.map(r => r.status).sort(), [201,413]);
    const full = await usage(a);
    assert.equal(full.bytes, full.limit);
    assert.equal(full.support, png.length);
    assert.equal(full.files, 1);
    assert.equal(await Ticket.countDocuments({ school: a.school.id }), 1);
    assert.equal((await usage(b)).bytes, 0);
    await request(a.token, profile(b), 403);
    await attach(b, 201);
    assert.equal((await usage(b)).bytes, png.length);

    const photo = new FormData();
    photo.set('photo', file(), 'receipt.png');
    const denial = await request(a.token, '/users/profile/photo', 413, photo);
    assert.match(denial.message, /storage limit/);
    await request(owner.token, '/platform-admin/plans/' + tier.id, 409, { storageLimitGb: 1 }, 'PUT');
    await request(owner.token, '/platform-admin/subscriptions/' + a.school.id, 409, { planId: small.id }, 'PUT');
    assert.equal(await storage.File.countDocuments({ school: a.school.id }), 2);
    await storage.File.collection.updateOne({ _id: held._id }, { $set: { createdAt: new Date(Date.now() - 16 * 60000) } });
    assert.equal((await usage(a)).review, held.bytes);
    assert.equal((await usage(a)).bytes, full.limit);
    await storage.File.deleteOne({ _id: held.id });
    await request(owner.token, '/platform-admin/plans/' + tier.id, 200, { storageLimitGb: 1 }, 'PUT');
    assert.equal((await usage(a)).limit, 1000000000);
    assert.equal((await usage(a)).bytes, png.length);
    // No external request. The isolated harness removes the cloud credentials.
    assert.ok(!process.env.CLOUDINARY_API_KEY && !process.env.CLOUDINARY_CLOUD_NAME);
    const { uploadGeneratedImage } = require('../utils/cloudinary');
    await assert.rejects(storage.scoped(a.account, () => uploadGeneratedImage(png)), /not configured/);
    assert.equal((await usage(a)).reserved, 0);
    assert.equal((await usage(a)).bytes, png.length);
  });
