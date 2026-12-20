const SchoolCampus = require('../models/SchoolCampus');
const SchoolSubscription = require('../models/SchoolSubscription');

const modules = {
  fees: ['fees', 'fee-policies', 'fee-obligations', 'school-fees', 'payments', 'transactions'],
  exams: ['exams', 'school-exams', 'results', 'marksheets'],
  attendance: ['attendance', 'staff-attendance'],
  aiCopilot: ['ai'],
  certificates: ['certificates', 'school-certificates', 'student-certificates'],
  seating: ['seating', 'seat-requests', 'seating-plans'],
  library: ['library'],
  transport: ['transport'],
  lms: ['online-classes', 'homework'],
  hostel: ['hostel'],
  payroll: ['staff-salary', 'advance-payment', 'payroll']
};
const moduleKeys = [...Object.keys(modules), 'parentPortal'];
function licensedModules(plan, subscription, now = Date.now()) {
  const active = (subscription?.modulePeriods || []).filter(period => +period.start <= +now && (!period.end || +period.end > +now));
  return [...new Set([...(plan?.allowedModules ?? moduleKeys), ...active.map(period => period.key)])];
}
function effectiveModules(campus, plan, subscription) {
  const enabled = licensedModules(plan, subscription);
  return Object.fromEntries(moduleKeys.map(key => [
    key, (campus?.enabledModules?.[key] ?? key !== 'hostel') &&
      enabled.includes(key)
  ]));
}
const endpointModules = new Map(Object.entries(modules).flatMap(([key, names]) => names.map(name => [name, key])));
const moduleFor = path => endpointModules.get(path.split('/')[2]?.toLowerCase());

function denial(status, code, message) {
  return { status, code, message };
}

function evaluateAccess(campus, subscription, now = Date.now()) {
  if (!campus) return denial(403, 'TENANT_MISSING', 'The assigned school could not be found.');
  if (campus.status !== 'active') {
    return denial(403, 'TENANT_' + String(campus.status).toUpperCase(), 'This school is ' + campus.status + '. Contact the school administrator.');
  }
  const expired = denial(402, 'SUBSCRIPTION_EXPIRED', 'The school subscription has expired. Contact the administrator to renew access.');
  if (!subscription) {
    // Preserve pre-SaaS campuses without a plan. Do not silently grant new trials.
    if (campus.planExpiresAt) return +campus.planExpiresAt <= now ? expired : null;
    return campus.plan ? denial(402, 'SUBSCRIPTION_MISSING', 'The assigned plan has no subscription record.') : null;
  }
  if (subscription.status === 'cancelled' || subscription.cancelledAt) {
    return denial(402, 'SUBSCRIPTION_CANCELLED', 'School subscription cancelled. Contact billing support.');
  }
  if (subscription.status === 'suspended') {
    return denial(403, 'SUBSCRIPTION_SUSPENDED', 'The school subscription is suspended. Contact billing support.');
  }
  if (!['active', 'trial', 'past_due'].includes(subscription.status)) return expired;
  const trial = subscription.status === 'trial';
  const end = trial ? subscription.trialEndsAt : subscription.currentPeriodEnd;
  if (!end) return !trial && subscription.status === 'active' && subscription.plan?.billingCycle === 'lifetime' ? null : expired;
  const grace = Math.max(0, subscription.gracePeriodDays ?? 7);
  if (!Number.isFinite(+end) || !Number.isFinite(grace) || now >= +end + grace * 86400000) {
    return trial ? denial(402, 'TRIAL_EXPIRED', 'The school trial has ended. Contact the administrator to activate a plan.') : expired;
  }
  return null;
}

// Calculate the contract and grace boundaries at read time so access and reports
// agree even when background workers are unavailable.
function subscriptionState(sub, now = Date.now()) {
  if (!sub) return { effectiveStatus: 'unassigned', graceEndsAt: null };
  const access = evaluateAccess({ status: 'active' }, sub, +now);
  if (access) return { effectiveStatus: access.code === 'SUBSCRIPTION_CANCELLED' ? 'cancelled' :
    access.status === 403 ? 'suspended' : 'expired', graceEndsAt: null };
  const end = sub.status === 'trial' ? sub.trialEndsAt : sub.currentPeriodEnd;
  return end && +now >= +end
    ? { effectiveStatus: 'grace', graceEndsAt: new Date(+end + (sub.gracePeriodDays ?? 7) * 86400000) }
    : { effectiveStatus: sub.status, graceEndsAt: null };
}

async function schoolAccess(id) {
  const [campus, subscription] = await Promise.all([
    SchoolCampus.findById(id).select('status plan planExpiresAt enabledModules').lean(),
    SchoolSubscription.findOne({ school: id }).select('modulePeriods plan status cancelledAt trialEndsAt currentPeriodEnd gracePeriodDays').populate('plan', 'billingCycle allowedModules').lean()
  ]);
  const plan = subscription ? subscription.plan : campus?.plan
    ? await require('../models/SubscriptionPlan').findById(campus.plan).select('allowedModules').lean() : null;
  const unavailable = subscription && !plan ? denial(402, 'PLAN_MISSING', 'Contact billing support to restore this plan.') : null;
  return { denial: evaluateAccess(campus, subscription) || unavailable, flags: effectiveModules(campus, plan, subscription) };
}

function accountDenial(access, role) {
  if (access.denial) return access.denial;
  if (role === 'parent' && access.flags.parentPortal === false) {
    return denial(403, 'PARENT_PORTAL_DISABLED', 'Parent access is disabled for this school.');
  }
  return null;
}

async function workspaceAccess(user, student) {
  if (user.role === 'super_admin') return { workspaceDenied: null };
  const id = user.franchise || student?.franchise?._id || student?.franchise;
  if (!id) return { workspaceDenied: require('../utils/tenantAccess').isSchoolTenantUser(user)
    ? denial(403, 'TENANT_MISSING', 'A school assignment is required.') : null };
  const access = await schoolAccess(id);
  return { workspaceDenied: accountDenial(access, user.role), moduleAccess: access.flags };
}

module.exports = { licensedModules, subscriptionState, moduleKeys, effectiveModules, accountDenial, workspaceAccess, schoolAccess, moduleFor, evaluateAccess };
