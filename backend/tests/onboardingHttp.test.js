const test = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');
const { schoolYear, billingEnd } = require('../services/provisionSchool');
const Campus = require('../models/SchoolCampus');
const Plan = require('../models/SubscriptionPlan');
const Subscription = require('../models/SchoolSubscription');
const User = require('../models/User');
const Session = require('../models/AcademicSession');
const Branding = require('../models/SchoolBranding');
const Lead = require('../models/PlatformLead');

test('academic years respect April in India and billing handles leap years and month-end', () => {
  assert.equal(schoolYear(new Date('2027-03-31T18:29:59Z')).sessionName, '2026-2027');
  assert.equal(schoolYear(new Date('2027-03-31T18:30:00Z')).sessionName, '2027-2028');
  assert.equal(billingEnd(new Date('2024-01-31'), 'monthly').toISOString().slice(0, 10), '2024-02-29');
  assert.equal(billingEnd(new Date('2024-02-29'), 'annual').toISOString().slice(0, 10), '2025-02-28');
  assert.equal(billingEnd(new Date('2024-01-31'), 'quarterly').toISOString().slice(0, 10), '2024-04-30');
  assert.equal(billingEnd(new Date(), 'lifetime'), null);
});

test('school creation and lead conversion commit as one unit and reject duplicates',
  { skip: process.env.ARION_ISOLATED_TEST !== '1' }, async t => {
    const db = new URL(process.env.MONGODB_URI);
    assert.equal(db.hostname, '127.0.0.1');
    assert.match(db.pathname, /^\/arion_staging_[a-f0-9]{16}$/);
    await mongoose.connect(db.href);
    t.after(() => mongoose.disconnect());
    const platform = await User.create({
      name: 'QA Operations', email: 'qa-operator@example.com', password: 'Integration123!', role: 'super_admin'
    });
    const plan = await Plan.create({ code: 'QA_MONTH', name: 'QA Monthly', billingCycle: 'monthly', trialDays: 5 });
    const inactive = await Plan.create({ code: 'QA_OFF', name: 'QA Inactive', isActive: false });
    const input = {
      name: 'QA School', code: 'QA-01', subdomain: 'qa-school', board: 'ICSE',
      street: 'Road 1', city: 'Bhopal', state: 'Madhya Pradesh', pincode: '462001',
      ownerName: 'Principal QA', ownerEmail: 'principal-qa@example.com', ownerMobile: '9777700001',
      planId: plan._id, subscriptionStatus: 'trial', adminPassword: 'LocalSetup!456'
    };
    const base = 'http://127.0.0.1:' + process.env.PORT + '/api';
    const request = async (actor, route, status, body, method = body ? 'POST' : 'GET') => {
      const token = jwt.sign({ id: actor._id, ver: actor.tokenVersion }, process.env.JWT_SECRET, { expiresIn: '2m' });
      const response = await fetch(base + route, {
        method, headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
        body: body && JSON.stringify(body)
      });
      const result = await response.json();
      assert.equal(response.status, status, method + ' ' + route + ' ' + result.message);
      return result.data;
    };
    const schools = '/platform-admin/schools';
    for (const fields of [{ planId: inactive._id }, { planId: '' }, { subdomain: 'admin' }, { pincode: '' },
      { street: '' }, { ownerEmail: 'invalid' }, { adminPassword: 'weak' }, { subscriptionStatus: 'invalid' }]) {
      await request(platform, schools, 400, { ...input, ...fields });
    }
    assert.equal(await Campus.countDocuments({ code: input.code }), 0);
    const result = await request(platform, schools, 201, input);
    assert.equal(result.adminCredentials.password, undefined);
    const school = await Campus.findById(result.school._id);
    const admin = await User.findById(school.admin).select('+password');
    assert.equal(admin.role, 'school_admin');
    assert.equal(String(admin.franchise), school.id);
    assert.ok(await admin.comparePassword(input.adminPassword));
    const session = await Session.findOne({ franchise: school._id, isCurrent: true });
    assert.equal(String(school.academicSession), session.id);
    const branding = await Branding.findOne({ franchise: school._id });
    assert.equal(branding.identity.affiliationBoard, input.board);
    assert.equal(branding.identity.contact.email, input.ownerEmail);
    assert.equal(branding.identity.address.pincode, input.pincode);
    const sub = await Subscription.findOne({ school: school._id });
    assert.equal(sub.trialEndsAt - sub.trialStartsAt, 5 * 86400000);
    assert.equal(+sub.trialEndsAt, +school.planExpiresAt);
    assert.equal(sub.invoices.length, 0);
    await request(admin, schools, 403, input);
    await request(platform, schools, 409, input);

    const lead = await Lead.create({ schoolName: 'QA Lead', contactName: 'QA Lead', email: 'qa-lead@example.com', phone: '9777700002' });
    const convert = '/platform-admin/leads/' + lead.id + '/convert';
    const fromLead = {
      ...input, name: lead.schoolName, ownerEmail: lead.email, ownerMobile: lead.phone, adminPassword: '',
      code: 'QA-02', subdomain: 'qa-lead', subscriptionStatus: 'active'
    };
    // This conflict occurs after claiming the lead in the transaction.
    await request(platform, convert, 409, { ...fromLead, ownerEmail: input.ownerEmail });
    assert.equal((await Lead.findById(lead.id)).convertedSchool, null);
    assert.equal(await Campus.countDocuments({ code: fromLead.code }), 0);
    const created = await request(platform, convert, 201, fromLead);
    assert.equal((await Lead.findById(lead.id)).convertedSchool.toString(), created.school._id);
    assert.ok(await (await User.findById(created.school.admin).select('+password')).comparePassword(created.adminCredentials.password));
    assert.equal(+new Date(created.subscription.currentPeriodEnd), +billingEnd(new Date(created.subscription.currentPeriodStart), 'monthly'));
    await request(platform, convert, 409, fromLead);
    assert.equal(await Campus.countDocuments({ code: fromLead.code }), 1);
    const details = schools + '/' + school.id;
    const edited = await request(platform, details, 200, { name: 'QA School Edited', ownerEmail: 'edited-qa@example.com' }, 'PUT');
    assert.equal(edited.name, 'QA School Edited');
    assert.equal((await User.findById(admin.id)).email, 'edited-qa@example.com');
    assert.equal((await Branding.findById(branding.id)).identity.schoolName, edited.name);
    await request(admin, '/school-fees/receipts', 401);
    admin.tokenVersion = (await User.findById(admin.id)).tokenVersion;
    await request(platform, details, 409, { name: 'Rolled back', ownerEmail: fromLead.ownerEmail }, 'PUT');
    assert.equal((await Campus.findById(school.id)).name, edited.name);
    const listing = await request(platform, schools + '?search=QA-&limit=1&page=1&status=active', 200);
    const nextPage = await request(platform, schools + '?search=QA-&limit=1&page=2&status=active', 200);
    assert.equal(listing.length, 1);
    assert.equal(nextPage.length, 1);
    assert.notEqual(listing[0]._id, nextPage[0]._id);
    await request(platform, schools + '?limit=0', 400);
    assert.deepEqual(await request(platform, schools + '?search=.*', 200), []);
    const changeStatus = status => request(platform, schools + '/' + school.id + '/status', 200, { status }, 'PATCH');
    await request(platform, details, 200, undefined, 'DELETE');
    assert.equal((await Campus.findById(school.id)).status, 'inactive');
    assert.ok(await Subscription.exists({ _id: sub._id }));
    assert.ok(await User.exists({ _id: admin._id }));
    assert.ok(await Session.exists({ _id: session._id }));
    assert.ok(await Branding.exists({ _id: branding._id }));
    await request(admin, '/visitor-pass', 403);
    await changeStatus('active');
    await request(admin, '/visitor-pass', 200);
    await changeStatus('suspended');
    await request(admin, '/campuses/' + school.id, 403);
    await request(admin, '/school-fees/receipts', 403);
    await request(admin, '/visitor-pass', 403);
    await request(admin, '/subscriptions/my-subscription', 200);
    await changeStatus('active');
    assert.equal((await Subscription.findById(sub._id)).status, 'trial');
    await request(admin, '/campuses/' + school.id, 200);
    const toggle = fees => request(platform, schools + '/' + school.id + '/features', 200, { enabledModules: { fees } }, 'PATCH');
    await toggle(false);
    await request(admin, '/school-fees/receipts', 403);
    await request(admin, '/visitor-pass', 200);
    await toggle(true);
    await request(admin, '/school-fees/receipts', 200);
    await Subscription.updateOne({ _id: sub._id }, { trialEndsAt: new Date(Date.now() - 10000), gracePeriodDays: 0 });
    await request(admin, '/school-fees/receipts', 402);
    await request(admin, '/subscriptions/my-subscription', 200);
    await Subscription.updateOne({ _id: sub._id }, { gracePeriodDays: 1 });
    await request(admin, '/school-fees/receipts', 200);
    await Subscription.updateOne({ _id: sub._id }, { status: 'suspended' });
    await changeStatus('suspended');
    await changeStatus('active');
    await request(admin, '/visitor-pass', 403);
    assert.equal((await Subscription.findById(sub._id)).status, 'suspended');
  });

test('school subscription boundaries include zero grace, expiry and perpetual access', () => {
  const { evaluateAccess } = require('../services/schoolAccess');
  const campus = { status: 'active', plan: 'assigned' };
  const deadline = new Date('2026-09-01T00:00:00Z');
  const sub = { status: 'active', gracePeriodDays: 0, currentPeriodEnd: deadline };
  assert.equal(evaluateAccess(campus, null).code, 'SUBSCRIPTION_MISSING');
  assert.equal(evaluateAccess(campus, sub, +deadline - 1), null);
  assert.equal(evaluateAccess(campus, sub, +deadline).status, 402);
  assert.equal(evaluateAccess(campus, { ...sub, status: 'past_due', gracePeriodDays: 1 }, +deadline), null);
  assert.equal(evaluateAccess(campus, { ...sub, status: 'past_due', gracePeriodDays: 1 }, +deadline + 86400000).status, 402);
  assert.equal(evaluateAccess(campus, { ...sub, status: 'expired' }, +deadline - 1).status, 402);
  assert.equal(evaluateAccess(campus, { status: 'active', plan: { billingCycle: 'lifetime' } }), null);
  assert.equal(evaluateAccess({ status: 'pending' }, sub).status, 403);
});
