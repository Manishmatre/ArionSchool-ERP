const mongoose = require('mongoose');
const crypto = require('node:crypto');
const SchoolCampus = require('../models/SchoolCampus');
const User = require('../models/User');
const AcademicSession = require('../models/AcademicSession');
const SchoolBranding = require('../models/SchoolBranding');
const SchoolSubscription = require('../models/SchoolSubscription');
const SubscriptionPlan = require('../models/SubscriptionPlan');
const PlatformLead = require('../models/PlatformLead');

function reject(statusCode, message) {
  throw Object.assign(new Error(message), { statusCode });
}

function billingEnd(start, cycle) {
  if (cycle === 'lifetime') return null;
  const months = { monthly: 1, quarterly: 3, annual: 12 }[cycle];
  if (!months) reject(400, 'Unsupported billing cycle');
  const end = new Date(start);
  end.setUTCMonth(start.getUTCMonth() + months + 1, 0);
  end.setUTCDate(Math.min(start.getUTCDate(), end.getUTCDate()));
  return end;
}

function schoolYear(now) {
  // April to March in India. January through March belong to the previous start year.
  const local = new Date(now.getTime() + 330 * 60000);
  const year = local.getUTCFullYear() - (local.getUTCMonth() < 3 ? 1 : 0);
  return {
    sessionName: year + '-' + (year + 1),
    startDate: new Date(year + '-04-01T00:00:00+05:30'),
    endDate: new Date((year + 1) + '-03-31T23:59:59.999+05:30')
  };
}

const clean = (value) => typeof value === 'string' ? value.trim() : '';

async function provisionSchool(body, leadId, reserved) {
  if (leadId && !mongoose.isObjectIdOrHexString(leadId)) reject(400, 'Invalid lead ID');
  const name = clean(body.name);
  const code = clean(body.code).toUpperCase();
  const subdomain = (clean(body.subdomain) || code).toLowerCase();
  const customDomain = clean(body.customDomain).toLowerCase();
  const owner = {
    name: clean(body.ownerName), email: clean(body.ownerEmail).toLowerCase(),
    mobile: clean(body.ownerMobile).replace(/^\+91[\s-]?/, '')
  };
  const address = {
    street: clean(body.street), city: clean(body.city), state: clean(body.state),
    pincode: clean(body.pincode), country: 'India'
  };
  const board = clean(body.board);
  const affiliationNumber = clean(body.affiliationNumber);
  const status = body.subscriptionStatus || 'trial';
  if (!name || !owner.name || !board || !address.street || !address.city || !address.state) {
    reject(400, 'School, board, principal and full campus address are required.');
  }
  if (!/^\d{6}$/.test(address.pincode) || !/^\d{10}$/.test(owner.mobile) ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(owner.email)) reject(400, 'Check PIN code, mobile number and principal email.');
  if (!/^[A-Z0-9][A-Z0-9_-]{0,31}$/.test(code)) reject(400, 'Enter a valid school code.');
  if (!/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(subdomain) || reserved.has(subdomain)) {
    reject(400, 'Enter an available, non-reserved school subdomain.');
  }
  if (customDomain && (customDomain.length > 253 ||
      !/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/.test(customDomain))) {
    reject(400, 'Enter a domain without protocol or path.');
  }
  if (!mongoose.isObjectIdOrHexString(body.planId) || !['trial', 'active'].includes(status)) {
    reject(400, 'Select an active plan and a valid starting state.');
  }
  if (body.adminPassword && (typeof body.adminPassword !== 'string' ||
      body.adminPassword.trim().length < 8 || Buffer.byteLength(body.adminPassword) > 72)) {
    reject(400, 'Use at least eight characters and at most 72 bytes for the password.');
  }
  const password = body.adminPassword || crypto.randomBytes(18).toString('base64url');
  const now = new Date();

  let result;
  await mongoose.connection.transaction(async session => {
    const plan = await SubscriptionPlan.findOneAndUpdate({ _id: body.planId, isActive: true }, { $inc: { __v: 1 } }, { session, timestamps: false });
    if (!plan) reject(400, 'Selected plan is inactive or unavailable.');
    if (status === 'trial' && (!Number.isSafeInteger(plan.trialDays) || plan.trialDays <= 0)) {
      reject(400, 'This plan has no trial period.');
    }
    const end = status === 'trial' ? new Date(now.getTime() + plan.trialDays * 86400000) : billingEnd(now, plan.billingCycle);
    const school = new SchoolCampus({
      name, code, subdomain, customDomain, board, affiliationNumber, owner, address,
      contactInfo: { phone: owner.mobile, email: owner.email }, status: 'active',
      plan: plan._id, planExpiresAt: end
    });
    if (leadId) {
      const claimed = await PlatformLead.findOneAndUpdate(
        { _id: leadId, convertedSchool: null, status: { $ne: 'converted' } },
        { $set: { status: 'converted', convertedSchool: school._id, convertedAt: now }, $inc: { __v: 1 } }, { session, runValidators: true }
      );
      if (!claimed) reject(409, 'Lead is unavailable or has already been converted.');
    }
    const conflicts = [{ code }, { subdomain }];
    if (customDomain) conflicts.push({ customDomain });
    if (await SchoolCampus.exists({ $or: conflicts }).session(session)) reject(409, 'School code or domain is already in use.');
    if (await User.exists({ $or: [{ email: owner.email }, { mobile: owner.mobile }] }).session(session)) {
      reject(409, 'Principal email or mobile is already registered.');
    }
    const admin = new User({ ...owner, password, role: 'school_admin', franchise: school._id });
    const academic = new AcademicSession({
      ...schoolYear(now), isCurrent: true, franchise: school._id, status: 'active'
    });
    school.admin = admin._id;
    school.academicSession = academic._id;
    await school.save({ session });
    await admin.save({ session });
    await academic.save({ session });
    await new SchoolBranding({
      franchise: school._id,
      identity: {
        schoolName: name, shortName: code, affiliationBoard: board, registrationNumber: affiliationNumber,
        address, contact: { email: owner.email, phone: owner.mobile, websiteUrl: '' }
      },
      whiteLabel: { subdomain }
    }).save({ session });
    const subscription = await new SchoolSubscription({
      school: school._id, plan: plan._id, status,
      trialStartsAt: status === 'trial' ? now : null, trialEndsAt: status === 'trial' ? end : null,
      currentPeriodStart: now, currentPeriodEnd: end
    }).save({ session });
    result = {
      school, subscription,
      adminCredentials: { email: admin.email, role: admin.role, ...(!body.adminPassword ? { password } : {}) }
    };
  });
  return result;
}

module.exports = { provisionSchool, billingEnd, schoolYear };
