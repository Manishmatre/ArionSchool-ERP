const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const mongoose = require('mongoose');
const User = require('../models/User');
const Lead = require('../models/PlatformLead');
const Plan = require('../models/SubscriptionPlan');

test('company publication controls public prices and attributed enquiries reach only company sales', {
  skip: process.env.ARION_ISOLATED_TEST !== '1'
}, async t => {
  const uri = new URL(process.env.MONGODB_URI);
  assert.equal(uri.hostname, '127.0.0.1');
  assert.match(uri.pathname, /^\/arion_staging_[a-f0-9]{16}$/);
  await mongoose.connect(process.env.MONGODB_URI);
  const base = 'http://127.0.0.1:' + process.env.PORT + '/api';
  const company = '/platform-admin';
  const intake = company + '/public/leads';
  const catalog = company + '/public/plans';
  const id = crypto.randomBytes(8).toString('hex');
  const password = crypto.randomUUID();
  const owner = await User.create({ role: 'super_admin', email: id + '@example.org', name: 'Website test', password });
  const plan = { name: 'Test plan ' + id, code: 'S' + id, price: 2500, billingCycle: 'monthly',
    maxStudents: 100, allowedModules: ['fees', 'attendance'], features: ['Fee records'] };
  t.after(async () => {
    await Lead.deleteMany({ 'enquiry.campaign': id });
    await User.deleteOne({ _id: owner._id });
    await Plan.deleteOne({ name: plan.name });
    await mongoose.disconnect();
  });
  async function request(path, status, body, token, method = body ? 'POST' : 'GET') {
    const response = await fetch(base + path, { method, headers: { 'Content-Type': 'application/json',
      ...(token && { Authorization: 'Bearer ' + token }) }, body: body && JSON.stringify(body) });
    const result = await response.json();
    assert.equal(response.status, status, method + ' ' + path + ' ' + (result.message || ''));
    return result;
  }
  const { token } = await request('/auth/login', 200, { identifier: owner.email, password, portal: 'company' });
  const { data } = await request(company + '/plans', 201, plan, token);
  const path = company + '/plans/' + data._id;
  const find = async url => (await request(url, 200)).data.find(row => row.name === plan.name);
  assert.equal(await find(catalog), undefined);
  assert.equal(await find('/subscriptions/plans'), undefined);
  await request(path, 401, { isPublic: true }, null, 'PUT');
  await request(path, 400, { isPublic: 'yes' }, token, 'PUT');
  await request(path, 200, { isPublic: true }, token, 'PUT');
  const item = await find(catalog);
  assert.equal(item.price, plan.price);
  assert.deepEqual(item.allowedModules, plan.allowedModules);
  for (const key of ['_id', 'code', 'isActive', '__v', 'createdAt', 'activeTenants']) assert.equal(key in item, false);
  await Lead.init();
  const index = (await Lead.collection.indexes()).find(i => i.key.requestId === 1);
  assert.ok(index?.unique && index.sparse, 'The request ID index must support encrypted backup and restore');
  const contact = { schoolName: 'Test school', contactName: 'Test contact', phone: '+91 98765 43210',
    email: 'enquiry' + id + '@example.org', plan: plan.name, intent: 'quote', utmCampaign: id, sourcePage: '/pricing/',
    requestId: crypto.randomUUID(), status: 'converted', source: 'manual' };
  const results = await Promise.all([request(intake, 201, contact), request(intake, 201, contact)]);
  for (const result of results) assert.deepEqual(Object.keys(result).sort(), ['message', 'success']);
  assert.equal(await Lead.countDocuments({ email: contact.email }), 1);
  await request(intake, 400, { ...contact, phone: 'abc' });
  await request(intake, 400, { ...contact, website: 'spam' });
  await request(intake, 400, { ...contact, email: {} });
  await request(intake, 400, { ...contact, contactName: ' ' });
  await request(company + '/leads', 401);
  const inbox = await request(company + '/leads?limit=1&page=1&status=new&search=' + id, 200, null, token);
  assert.equal(inbox.total, 1);
  const saved = inbox.data[0];
  assert.equal(saved.source, 'landing_page');
  assert.equal(saved.enquiry.intent, 'quote');
  assert.equal(saved.enquiry.plan, plan.name);
  assert.equal(saved.board, '');
  assert.equal(saved.designation, '');
  assert.equal(saved.studentCount, '');
  assert.equal(saved.requestId, undefined);
  await request(company + '/leads?page=-1', 400, null, token);
  await request(path, 200, { isActive: false }, token, 'PUT');
  assert.equal(await find(catalog), undefined);
  await request(intake, 409, { ...contact, requestId: crypto.randomUUID() });
  await request(path, 200, { isPublic: false, isActive: true }, token, 'PUT');
  assert.equal(await find(catalog), undefined);
});
