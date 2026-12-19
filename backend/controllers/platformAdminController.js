const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');
const { provisionSchool } = require('../services/provisionSchool');
const SchoolCampus = require('../models/SchoolCampus');
const SchoolSubscription = require('../models/SchoolSubscription');
const SubscriptionPlan = require('../models/SubscriptionPlan');
const SchoolBranding = require('../models/SchoolBranding');
const PlatformLead = require('../models/PlatformLead');
const PlatformConfig = require('../models/PlatformConfig');
const Student = require('../models/Student');
const Staff = require('../models/Staff');
const User = require('../models/User');
const Notification = require('../models/Notification');
const LoginActivity = require('../models/LoginActivity');
const AiUsageLog = require('../models/AiUsageLog');
const pkg = require('../package.json');

const APP_VERSION = pkg.version;

const RESERVED_SUBDOMAINS = new Set([
  'www', 'app', 'admin', 'api', 'console', 'platform', 'mail', 'smtp',
  'ftp', 'cdn', 'static', 'assets', 'docs', 'help', 'support', 'status',
  'billing', 'login', 'register', 'auth', 'arion', 'arionschool', 'arionextech'
]);

const sanitizeSubdomain = (value = '') =>
  String(value).trim().toLowerCase().replace(/[^a-z0-9-]/g, '').replace(/^-+|-+$/g, '');

// ============================================================
// PUBLIC ENDPOINTS (for standalone Landing Page & Domain Check)
// ============================================================

// @desc    Check if a school subdomain is available
// @route   GET /api/platform-admin/public/check-subdomain/:subdomain
exports.checkSubdomainAvailability = async (req, res, next) => {
  try {
    const clean = sanitizeSubdomain(req.params.subdomain);
    const config = await PlatformConfig.findOne({ singletonKey: 'GLOBAL_PLATFORM_CONFIG' }).select('primaryDomain').lean();
    const configuredDomain = config?.primaryDomain || 'seseducare.com';
    const primaryDomain = configuredDomain === 'arionschool.com' ? 'seseducare.com' : configuredDomain;
    if (!clean || clean.length < 3) {
      return res.status(400).json({
        success: false,
        available: false,
        message: 'Subdomain must be at least 3 alphanumeric characters.'
      });
    }
    if (RESERVED_SUBDOMAINS.has(clean)) {
      return res.status(200).json({
        success: true,
        available: false,
        subdomain: clean,
        domain: `${clean}.${primaryDomain}`,
        message: 'This subdomain is reserved by the platform.'
      });
    }

    const existing = await SchoolCampus.findOne({ subdomain: clean }).select('_id name');
    return res.status(200).json({
      success: true,
      available: !existing,
      subdomain: clean,
      domain: `${clean}.${primaryDomain}`,
      message: existing ? 'Subdomain is already registered to another school.' : 'Subdomain is available!'
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get public school platform and domain config
// @route   GET /api/platform-admin/public/config
exports.getPublicPlatformConfig = async (req, res, next) => {
  try {
    let config = await PlatformConfig.findOne({ singletonKey: 'GLOBAL_PLATFORM_CONFIG' });
    if (!config) {
      config = await PlatformConfig.create({ singletonKey: 'GLOBAL_PLATFORM_CONFIG' });
    }
    res.status(200).json({
      success: true,
      data: {
        productName: config.productName === 'Arion School' ? 'Arion School' : config.productName,
        companyName: config.companyName === 'ArionexTech' ? 'STARTOLOGY EDUCARE SERVICES PRIVATE LIMITED' : config.companyName,
        primaryDomain: config.primaryDomain === 'arionschool.com' ? 'seseducare.com' : config.primaryDomain,
        appDomain: config.appDomain === 'app.arionschool.com' ? 'myapp.seseducare.com' : config.appDomain,
        maintenanceMode: config.maintenanceMode,
        maintenanceMessage: config.maintenanceMessage,
        supportEmail: config.supportEmail,
        supportPhone: config.supportPhone,
        version: APP_VERSION
      }
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Submit a school demo request from the public school ERP site
// @route   POST /api/platform-admin/public/leads
exports.createPublicLead = async (req, res, next) => {
  try {
    const {
      schoolName,
      contactName,
      name,
      designation,
      email,
      phone,
      city,
      state,
      studentCount,
      board,
      requestedSubdomain,
      offerCode = 'SCHOOL_DEMO',
      notes = ''
    } = req.body;

    if (!schoolName || !(contactName || name) || !email || !phone) {
      return res.status(400).json({
        success: false,
        message: 'School name, contact name, email, and phone are required.'
      });
    }

    const lead = await PlatformLead.create({
      schoolName,
      contactName: contactName || name,
      designation: designation || 'Principal / Director',
      email,
      phone,
      city: city || '',
      state: state || '',
      studentCount: studentCount || '500-1000',
      board: board || 'CBSE',
      requestedSubdomain: sanitizeSubdomain(requestedSubdomain || ''),
      offerCode,
      source: 'landing_page',
      status: 'new',
      notes
    });

    res.status(201).json({
      success: true,
      message: 'Your school demo request has been received. The Arion School team will contact you shortly.',
      data: lead
    });
  } catch (error) {
    next(error);
  }
};

// ============================================================
// 1. EXECUTIVE SAAS ANALYTICS & SYSTEM HEALTH
// ============================================================

// @desc    Get Platform-level SaaS Overview (Super Admin)
// @route   GET /api/platform-admin/overview
exports.getPlatformOverview = require('../services/companyReports').report;

// ============================================================
// 2. SCHOOLS / TENANTS FULL CRUD & LIFECYCLE CONTROL
// ============================================================

// @desc    Get All Schools with Subscription & Student Details
// @route   GET /api/platform-admin/schools
exports.getAllSchools = async (req, res, next) => {
  try {
    const { status, board } = req.query;
    const page = Number(req.query.page ?? 1);
    const limit = Number(req.query.limit ?? 50);
    if (!Number.isSafeInteger(page) || page < 1 || !Number.isSafeInteger(limit) || limit < 1 || limit > 100 ||
        (status && !['all', 'active', 'suspended', 'pending', 'inactive'].includes(status)) ||
        (board && typeof board !== 'string')) {
      return res.status(400).json({ success: false, message: 'Invalid directory filters or page size.' });
    }
    const search = String(req.query.search || '').trim().slice(0, 100).replace(/[.*+?^{}$()|[\]\\]/g, '\\$&');
    const filter = {};

    if (status && status !== 'all') filter.status = status;
    if (board && board !== 'all') filter.board = board;

    if (search) {
      filter.$or = [
        { name: { $regex: search, $options: 'i' } },
        { code: { $regex: search, $options: 'i' } },
        { subdomain: { $regex: search, $options: 'i' } },
        { customDomain: { $regex: search, $options: 'i' } },
        { 'address.city': { $regex: search, $options: 'i' } },
        { 'owner.email': { $regex: search, $options: 'i' } },
        { 'contactInfo.email': { $regex: search, $options: 'i' } }
      ];
    }

    const skip = (Number(page) - 1) * Number(limit);
    const [schools, total] = await Promise.all([
      SchoolCampus.find(filter)
        .select('name code status subdomain customDomain domainVerified board affiliationNumber address enabledModules owner.name owner.email owner.mobile admin plan planExpiresAt createdAt suspensionReason')
        .populate('admin', 'name email mobile isActive')
        .sort({ createdAt: -1, _id: -1 })
        .skip(skip)
        .limit(Number(limit)),
      SchoolCampus.countDocuments(filter)
    ]);

    const schoolIds = schools.map(s => s._id);
    const [studentCounts, staffCounts, subscriptions] = await Promise.all([
      Student.aggregate([
        { $match: { franchise: { $in: schoolIds }, status: 'active' } },
        { $group: { _id: '$franchise', count: { $sum: 1 } } }
      ]),
      Staff.aggregate([
        { $match: { franchise: { $in: schoolIds } } },
        { $group: { _id: '$franchise', count: { $sum: 1 } } }
      ]),
      SchoolSubscription.find({ school: { $in: schoolIds } }).populate('plan', 'name code price billingCycle maxStudents allowedModules')
    ]);

    const countMap = {};
    studentCounts.forEach(c => { countMap[c._id.toString()] = c.count; });

    const staffMap = {};
    staffCounts.forEach(c => { staffMap[c._id.toString()] = c.count; });

    const subMap = {};
    subscriptions.forEach(s => { subMap[s.school.toString()] = s; });

    const enhancedSchools = schools.map(sch => {
      const schObj = sch.toObject();
      schObj.activeStudentCount = countMap[sch._id.toString()] || 0;
      schObj.staffCount = staffMap[sch._id.toString()] || 0;
      schObj.subscription = subMap[sch._id.toString()] || null;
      return schObj;
    });

    res.status(200).json({
      success: true,
      count: enhancedSchools.length,
      total,
      page: Number(page),
      pages: Math.ceil(total / Number(limit)),
      data: enhancedSchools
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get Single School Tenant Deep Dive
// @route   GET /api/platform-admin/schools/:id
exports.getSchoolById = require('../services/companyProfile').read;

// @desc    Provision New School Tenant (Atomic: Campus + Principal Admin + Subscription + Branding + Session)
// @route   POST /api/platform-admin/schools
async function submitSchool(req, res, next, leadId) {
  try {
    const data = await provisionSchool(req.body, leadId, RESERVED_SUBDOMAINS);
    res.set('Cache-Control', 'no-store').status(201).json({
      success: true, message: 'School provisioned successfully', data
    });
  } catch (error) {
    if (error.statusCode) return res.status(error.statusCode).json({ success: false, message: error.message });
    if (error.code === 11000) return res.status(409).json({ success: false, message: 'School or principal already exists.' });
    if (error.code === 20) return res.status(503).json({ success: false, message: 'School setup requires MongoDB transaction support.' });
    next(error);
  }
}

exports.provisionSchool = (req, res, next) => submitSchool(req, res, next);

// @desc    Update School Tenant Details
// @route   PUT /api/platform-admin/schools/:id
exports.updateSchool = async (req, res, next) => {
  try {
    let school;
    await mongoose.connection.transaction(async session => {
      school = await SchoolCampus.findById(req.params.id).session(session);
      if (!school) return;
      const body = req.body;
      const invalid = message => { throw Object.assign(new Error(message), { statusCode: 400 }); };
      for (const key of ['name', 'code', 'board', 'affiliationNumber', 'street', 'city', 'state', 'pincode',
        'ownerName', 'ownerEmail', 'ownerMobile', 'subdomain', 'customDomain']) {
        if (body[key] === undefined) continue;
        if (typeof body[key] !== 'string') invalid('Invalid ' + key);
        const value = body[key].trim();
        if (!value && !['affiliationNumber', 'subdomain', 'customDomain'].includes(key)) invalid('Required field ' + key);
        if (key === 'code') {
          if (!/^[a-z0-9][a-z0-9_-]{0,31}$/i.test(value)) invalid('Invalid school code');
          school.code = value.toUpperCase();
        } else if (key === 'subdomain') {
          const slug = value.toLowerCase();
          if (slug && (RESERVED_SUBDOMAINS.has(slug) || !/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(slug))) invalid('Invalid school subdomain');
          school.subdomain = slug || undefined;
        } else if (key === 'customDomain') {
          const domain = value.toLowerCase();
          if (domain !== school.customDomain) {
            if (domain && (!/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/.test(domain) ||
                await SchoolCampus.exists({ customDomain: domain, _id: { $ne: school._id } }).session(session))) {
              invalid('Invalid or unavailable custom domain');
            }
            school.customDomain = domain;
            school.domainVerified = false;
          }
        } else if (['street', 'city', 'state', 'pincode'].includes(key)) {
          if (key === 'pincode' && !/^\d{6}$/.test(value)) invalid('Enter a six-digit PIN code');
          school.address[key] = value;
        } else if (key === 'ownerName') school.owner.name = value;
        else if (key === 'ownerEmail') school.owner.email = school.contactInfo.email = value.toLowerCase();
        else if (key === 'ownerMobile') {
          if (!/^\d{10}$/.test(value)) invalid('Enter a ten-digit mobile');
          school.owner.mobile = school.contactInfo.phone = value;
        } else school[key] = value;
      }
      await school.save({ session });
      if (school.admin && (body.ownerName || body.ownerMobile || body.ownerEmail)) {
        const admin = await User.findOne({ _id: school.admin, franchise: school._id }).session(session);
        if (!admin) invalid('Principal account is missing or belongs to another school.');
        if (body.ownerName) admin.name = school.owner.name;
        if (body.ownerEmail) admin.email = school.owner.email;
        if (body.ownerMobile) admin.mobile = school.owner.mobile;
        await admin.save({ session });
      }
      await SchoolBranding.updateOne({ franchise: school._id }, { $set: {
        'identity.schoolName': school.name, 'identity.shortName': school.code,
        'identity.affiliationBoard': school.board, 'identity.registrationNumber': school.affiliationNumber,
        'identity.address': school.address, 'identity.contact.email': school.owner.email,
        'identity.contact.phone': school.owner.mobile, 'whiteLabel.subdomain': school.subdomain || ''
      } }, { session, runValidators: true });
    });
    if (!school) return res.status(404).json({ success: false, message: 'School not found' });
    res.status(200).json({ success: true, message: 'School updated', data: school });
  } catch (error) {
    if (error.statusCode === 400) return res.status(400).json({ success: false, message: error.message });
    if (error.code === 11000) return res.status(409).json({ success: false, message: 'School code, login or domain is already in use.' });
    next(error);
  }
};

// @desc    Update School Status (Activate, Suspend, Deactivate)
// @route   PATCH /api/platform-admin/schools/:id/status
exports.updateSchoolStatus = async (req, res, next) => {
  try {
    const { status, suspensionReason = '' } = req.body;
    if (!['active', 'inactive', 'pending', 'suspended'].includes(status)) {
      return res.status(400).json({ success: false, message: 'Invalid status' });
    }

    const school = await SchoolCampus.findByIdAndUpdate(
      req.params.id,
      { status, suspensionReason: status === 'suspended' ? suspensionReason : '' },
      { new: true }
    );
    if (!school) {
      return res.status(404).json({ success: false, message: 'School not found' });
    }

    // A campus suspension and a billing suspension are independent. Reactivation must never grant paid access.
    res.status(200).json({
      success: true,
      message: `School status updated to ${status}`,
      data: school
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Toggle SaaS Module Feature Flags for a School
// @route   PATCH /api/platform-admin/schools/:id/features
exports.updateSchoolFeatures = async (req, res, next) => {
  try {
    const { enabledModules } = req.body;
    const { moduleKeys } = require('../services/schoolAccess');
    if (!enabledModules || typeof enabledModules !== 'object' || Array.isArray(enabledModules) ||
        !Object.keys(enabledModules).length || Object.entries(enabledModules).some(([key, value]) =>
          !moduleKeys.includes(key) || typeof value !== 'boolean')) {
      return res.status(400).json({ success: false, message: 'Choose supported modules with boolean values.' });
    }

    const fields = Object.fromEntries(Object.entries(enabledModules).map(([k,v]) => ['enabledModules.' + k, v]));
    const school = await SchoolCampus.findByIdAndUpdate(req.params.id, { $set: fields }, { new: true, runValidators: true });
    if (!school) return res.status(404).json({ success: false, message: 'School not found' });

    res.status(200).json({
      success: true,
      message: 'School module permissions updated',
      data: school.enabledModules,
      effectiveModules: (await require("../services/schoolAccess").schoolAccess(school._id)).flags
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Reset School Principal / Admin Password
// @route   POST /api/platform-admin/schools/:id/reset-password
exports.resetSchoolAdminPassword = async (req, res, next) => {
  try {
    const { newPassword } = req.body;
    if (typeof newPassword !== 'string' || newPassword.trim().length < 6 || Buffer.byteLength(newPassword) > 72) {
      return res.status(400).json({ success: false, message: 'Password must be at least 6 characters.' });
    }

    const school = await SchoolCampus.findById(req.params.id);
    if (!school) return res.status(404).json({ success: false, message: 'School not found' });

    const adminUser = await User.findOne({
      ...(school.admin ? { _id: school.admin } : {}),
      franchise: school._id,
      role: { $in: ['school_admin', 'franchise_admin', 'principal'] }
    });
    if (!adminUser) return res.status(404).json({ success: false, message: 'School admin user not found' });

    adminUser.password = newPassword;
    await adminUser.save();

    res.status(200).json({
      success: true,
      message: `Password reset successfully for ${adminUser.email}`
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Generate Short-lived Impersonation Token for Support/Ops
// @route   POST /api/platform-admin/schools/:id/impersonate
exports.impersonateSchoolAdmin = async (req, res, next) => {
  try {
    const school = await SchoolCampus.findById(req.params.id);
    if (!school) return res.status(404).json({ success: false, message: 'School not found' });

    const adminUser = await User.findOne({
      ...(school.admin ? { _id: school.admin } : {}),
      franchise: school._id,
      role: { $in: ['school_admin', 'franchise_admin', 'principal'] }
    });
    if (!adminUser) return res.status(404).json({ success: false, message: 'School administrator account not found' });

    const token = jwt.sign(
      { id: adminUser._id, ver: adminUser.tokenVersion || 0, impersonatedBy: req.user._id },
      process.env.JWT_SECRET,
      { expiresIn: '2h' }
    );

    res.status(200).json({
      success: true,
      message: `Impersonation session created for ${school.name}`,
      data: {
        token,
        user: {
          _id: adminUser._id,
          name: adminUser.name,
          email: adminUser.email,
          role: adminUser.role,
          franchise: school._id
        },
        schoolName: school.name,
        subdomain: school.subdomain
      }
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Delete School Tenant
// @route   DELETE /api/platform-admin/schools/:id
exports.deleteSchool = async (req, res, next) => {
  try {
    const school = await SchoolCampus.findById(req.params.id);
    if (!school) return res.status(404).json({ success: false, message: 'School not found' });

    // Keep billing history and linked records available for recovery.
    school.status = 'inactive';
    await school.save();
    res.status(200).json({ success: true, message: 'School deactivated. Records retained.', data: school });
  } catch (error) {
    next(error);
  }
};

// ============================================================
// 3. SUBSCRIPTION PLANS FULL CRUD
// ============================================================

exports.getPlans = async (req, res, next) => {
  try {
    const plans = await SubscriptionPlan.find().sort({ price: 1 });
    const subCounts = await SchoolSubscription.aggregate([
      { $group: { _id: '$plan', count: { $sum: 1 } } }
    ]);
    const countMap = {};
    subCounts.forEach((c) => { if (c._id) countMap[c._id.toString()] = c.count; });

    const enriched = plans.map((p) => ({
      ...p.toObject(),
      activeTenants: countMap[p._id.toString()] || 0
    }));

    res.status(200).json({ success: true, count: enriched.length, data: enriched, modules: require("../services/schoolAccess").moduleKeys });
  } catch (error) {
    next(error);
  }
};

Object.assign(exports, require('../services/companyPlans'));

// ============================================================
// 4. TENANT SUBSCRIPTIONS & INVOICES LEDGER
// ============================================================

exports.getAllSubscriptions = async (req, res, next) => {
  try {
    const subs = await SchoolSubscription.find()
      .populate('school', 'name code subdomain status')
      .populate('plan', 'name code price billingCycle maxStudents')
      .sort({ updatedAt: -1 });

    const studentCounts = await Student.aggregate([
      { $match: { status: 'active' } },
      { $group: { _id: '$franchise', count: { $sum: 1 } } }
    ]);
    const countMap = {};
    studentCounts.forEach((c) => { if (c._id) countMap[c._id.toString()] = c.count; });

    const data = subs.map((s) => ({
      ...s.toObject(),
      ...require('../services/schoolAccess').subscriptionState(s),
      currentStudents: s.school ? (countMap[s.school._id.toString()] || 0) : 0
    }));

    res.status(200).json({ success: true, count: data.length, data });
  } catch (error) {
    next(error);
  }
};

exports.updateSchoolSubscription = require('../services/companyBilling').change;
exports.recordSubscriptionInvoice = require('../services/companyBilling').payment;

exports.getAllInvoices = async (req, res, next) => {
  try {
    const subs = await SchoolSubscription.find()
      .populate('school', 'name code subdomain owner.email')
      .populate('plan', 'name code');

    const invoices = [];
    subs.forEach((sub) => {
      (sub.invoices || []).forEach((inv) => {
        invoices.push({
          ...inv.toObject(),
          schoolId: sub.school?._id,
          schoolName: sub.school?.name || 'Deleted School',
          schoolCode: sub.school?.code || '-',
          planName: inv.planName || sub.plan?.name || '-'
        });
      });
    });

    invoices.sort((a, b) => new Date(b.paidAt || b.createdAt) - new Date(a.paidAt || a.createdAt));

    res.status(200).json({ success: true, count: invoices.length, data: invoices });
  } catch (error) {
    next(error);
  }
};

// ============================================================
// 5. SUBDOMAINS & CUSTOM DOMAINS REGISTRY
// ============================================================

exports.getDomainsRegistry = async (req, res, next) => {
  try {
    const schools = await SchoolCampus.find()
      .select('name code subdomain customDomain domainVerified status board createdAt')
      .sort({ createdAt: -1 });
    res.status(200).json({ success: true, count: schools.length, data: schools });
  } catch (error) {
    next(error);
  }
};

exports.updateSchoolDomain = async (req, res, next) => {
  try {
    const { subdomain, customDomain, domainVerified } = req.body;
    const school = await SchoolCampus.findById(req.params.schoolId);
    if (!school) return res.status(404).json({ success: false, message: 'School not found' });

    if (subdomain !== undefined) {
      const clean = sanitizeSubdomain(subdomain);
      if (clean && RESERVED_SUBDOMAINS.has(clean)) {
        return res.status(400).json({ success: false, message: 'Subdomain is reserved by platform' });
      }
      school.subdomain = clean || undefined;
    }
    if (customDomain !== undefined) school.customDomain = String(customDomain).trim().toLowerCase();
    if (typeof domainVerified === 'boolean') school.domainVerified = domainVerified;

    await school.save();
    res.status(200).json({ success: true, message: 'Domain mapping updated', data: school });
  } catch (error) {
    next(error);
  }
};

// ============================================================
// 6. SCHOOL ONBOARDING LEADS (FULL CRUD + TENANT PROVISIONING)
// ============================================================

exports.getLeads = async (req, res, next) => {
  try {
    const { status, search } = req.query;
    const filter = {};
    if (status && status !== 'all') filter.status = status;
    if (search) {
      filter.$or = [
        { schoolName: { $regex: search, $options: 'i' } },
        { contactName: { $regex: search, $options: 'i' } },
        { email: { $regex: search, $options: 'i' } },
        { phone: { $regex: search, $options: 'i' } },
        { requestedSubdomain: { $regex: search, $options: 'i' } }
      ];
    }
    const leads = await PlatformLead.find(filter)
      .populate('convertedSchool', 'name code subdomain')
      .sort({ createdAt: -1 });
    res.status(200).json({ success: true, count: leads.length, data: leads });
  } catch (error) {
    next(error);
  }
};

exports.createLead = async (req, res, next) => {
  try {
    if (req.body.status === 'converted' || req.body.convertedSchool) {
      return res.status(400).json({ success: false, message: 'Convert leads using school setup.' });
    }
    const lead = await PlatformLead.create({
      ...Object.fromEntries(Object.entries(req.body).filter(([key]) => [
        'schoolName','contactName','designation','email','phone','city','state','studentCount','board','source','status','notes','offerCode'
      ].includes(key))),
      requestedSubdomain: sanitizeSubdomain(req.body.requestedSubdomain || ''),
      source: req.body.source || 'manual'
    });
    res.status(201).json({ success: true, message: 'Lead created', data: lead });
  } catch (error) {
    next(error);
  }
};

exports.updateLead = async (req, res, next) => {
  try {
    if (req.body.status === 'converted' || req.body.convertedSchool) {
      return res.status(400).json({ success: false, message: 'Use school setup to convert this lead.' });
    }
    const changes = Object.fromEntries(Object.entries(req.body).filter(([key]) =>
      ['schoolName', 'contactName', 'designation', 'email', 'phone', 'city', 'state', 'studentCount',
        'board', 'requestedSubdomain', 'status', 'notes'].includes(key)));
    const lead = await PlatformLead.findOneAndUpdate({ _id: req.params.id, convertedSchool: null },
      { $set: changes }, { new: true, runValidators: true });
    if (!lead) return res.status(404).json({ success: false, message: 'Lead not found' });
    res.status(200).json({ success: true, message: 'Lead updated', data: lead });
  } catch (error) {
    next(error);
  }
};

exports.deleteLead = async (req, res, next) => {
  try {
    const lead = await PlatformLead.findOneAndDelete({ _id: req.params.id, convertedSchool: null });
    if (!lead) return res.status(404).json({ success: false, message: 'Lead not found' });
    res.status(200).json({ success: true, message: 'Lead deleted' });
  } catch (error) {
    next(error);
  }
};

exports.convertLeadToSchool = (req, res, next) => submitSchool(req, res, next, req.params.id);

// ============================================================
// 7. GLOBAL USERS & PLATFORM COMPANY TEAM CRUD
// ============================================================

const leadershipRoles = ['school_owner', 'school_admin', 'principal', 'vice_principal'];
const managedRoles = ['super_admin', ...leadershipRoles];
exports.getAllUsers = async (req, res, next) => {
  try {
    const { role, schoolId, franchise } = req.query;
    const page = Number(req.query.page ?? 1);
    const limit = Number(req.query.limit ?? 25);
    if (!Number.isSafeInteger(page) || page < 1 || !Number.isSafeInteger(limit) || limit < 1 || limit > 100 ||
        (role && typeof role !== 'string')) return res.status(400).json({ success: false, message: 'Invalid account filters.' });
    const search = String(req.query.search || '').trim().slice(0, 100).replace(/[.*+?^{}$()|[\]\\]/g, '\\$&');
    const filter = {};
    if (role && role !== 'all') filter.role = role;
    if (filter.role === 'company_employee') return res.status(403).json({ success: false, message: 'Use company team management.' });
    if (!filter.role) filter.role = { $ne: 'company_employee' };
    const assignedSchoolId = schoolId || franchise;
    if (assignedSchoolId && assignedSchoolId !== 'all' && !mongoose.isObjectIdOrHexString(assignedSchoolId)) {
      return res.status(400).json({ success: false, message: 'Invalid school.' });
    }
    if (req.query.leadership === 'true') {
      const roles = leadershipRoles;
      if (role && role !== 'all' && !roles.includes(role)) return res.status(400).json({ success: false, message: 'Choose a school leadership role.' });
      if (!role || role === 'all') filter.role = { $in: roles };
    }
    if (assignedSchoolId && assignedSchoolId !== 'all') filter.franchise = assignedSchoolId;
    if (search) {
      filter.$or = [
        { name: { $regex: search, $options: 'i' } },
        { email: { $regex: search, $options: 'i' } },
        { mobile: { $regex: search, $options: 'i' } }
      ];
    }

    const users = await User.find(filter)
      .select('name email mobile role isActive franchise createdAt')
      .populate({ path: 'franchise', model: SchoolCampus, select: 'name code subdomain' })
      .sort({ createdAt: -1, _id: -1 }).skip((page - 1) * limit).limit(limit);
    const total = await User.countDocuments(filter);
    const linked = await SchoolCampus.distinct('admin', { admin: { $in: users.map(u => u._id) } });
    const primary = new Set(linked.map(String));

    const data = users.map((user) => {
      const record = user.toObject();
      record.school = record.franchise || null;
      record.primary = primary.has(user.id);
      delete record.franchise;
      return record;
    });
    res.status(200).json({ success: true, count: data.length, data, total, page, pages: Math.ceil(total / limit) });
  } catch (error) {
    next(error);
  }
};

exports.createPlatformUser = async (req, res, next) => {
  try {
    const { name, email, mobile, password, role = 'super_admin', isActive = true } = req.body;
    const schoolId = req.body.schoolId || req.body.franchise;
    if (!name || !email || !password) {
      return res.status(400).json({ success: false, message: 'Name, email, and password are required' });
    }
    if (!managedRoles.includes(role)) {
      return res.status(400).json({ success: false, message: 'Staff, parent, and student accounts must be created from the school ERP so their required profiles are set up.' });
    }
    if (role !== 'super_admin' && !schoolId) {
      return res.status(400).json({ success: false, message: 'Choose the school this account will administer.' });
    }
    if (schoolId && !mongoose.Types.ObjectId.isValid(schoolId)) {
      return res.status(400).json({ success: false, message: 'Choose a valid school.' });
    }
    if (schoolId && !(await SchoolCampus.exists({ _id: schoolId }))) {
      return res.status(404).json({ success: false, message: 'The selected school was not found.' });
    }
    const cleanMobile = mobile ? String(mobile).replace(/\D/g, '').slice(-10) : undefined;
    const user = await User.create({
      name: name.trim(),
      email: email.toLowerCase().trim(),
      ...(cleanMobile && cleanMobile.length === 10 ? { mobile: cleanMobile } : {}),
      password,
      role,
      ...(role !== 'super_admin' && schoolId ? { franchise: schoolId } : {}),
      isActive: Boolean(isActive)
    });

    res.status(201).json({
      success: true,
      message: `User "${user.name}" (${user.role}) created`,
      data: {
        _id: user._id,
        name: user.name,
        email: user.email,
        mobile: user.mobile,
        role: user.role,
        isActive: user.isActive
      }
    });
  } catch (error) {
    next(error);
  }
};

exports.updatePlatformUser = async (req, res, next) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ success: false, message: 'User not found' });

    if (user.role === 'company_employee') return res.status(403).json({ success: false, message: 'Use company team management.' });
    if (!managedRoles.includes(user.role)) return res.status(403).json({ success: false, message: 'Manage this profile in the school ERP.' });
    const { name, email, mobile, role, isActive, password } = req.body;
    if (user.id === String(req.user._id) && (isActive === false || (role && role !== user.role))) {
      return res.status(409).json({ success: false, message: 'You cannot remove your own administrator access.' });
    }
    const schoolId = req.body.schoolId ?? req.body.franchise;
    if (role && role !== user.role && !managedRoles.includes(role)) {
      return res.status(400).json({ success: false, message: 'Staff, parent, and student roles are managed from the school ERP.' });
    }
    const nextRole = role || user.role;
    const nextSchoolId = schoolId || user.franchise?.toString();
    if ((nextRole !== user.role || nextSchoolId !== user.franchise?.toString() || isActive === false) &&
        await SchoolCampus.exists({ admin: user._id })) {
      return res.status(409).json({ success: false, message: 'Keep the primary school administrator assigned and active.' });
    }
    if (nextRole !== 'super_admin' && !nextSchoolId) {
      return res.status(400).json({ success: false, message: 'Choose the school this account will administer.' });
    }
    if (nextRole !== 'super_admin' && nextSchoolId && !mongoose.Types.ObjectId.isValid(nextSchoolId)) {
      return res.status(400).json({ success: false, message: 'Choose a valid school.' });
    }
    if (nextRole !== 'super_admin' && nextSchoolId && !(await SchoolCampus.exists({ _id: nextSchoolId }))) {
      return res.status(404).json({ success: false, message: 'The selected school was not found.' });
    }
    if (name) user.name = name.trim();
    if (email) user.email = email.toLowerCase().trim();
    if (mobile !== undefined) {
      const clean = String(mobile).replace(/\D/g, '').slice(-10);
      if (clean.length === 10) user.mobile = clean;
    }
    if (role) user.role = role;
    if (typeof isActive === 'boolean') user.isActive = isActive;
    if (nextRole === 'super_admin') user.franchise = undefined;
    else user.franchise = nextSchoolId;
    if (password && (typeof password !== 'string' || password.trim().length < 6 || Buffer.byteLength(password) > 72)) {
      return res.status(400).json({ success: false, message: 'Invalid password length.' });
    }
    if (password) user.password = password;

    await user.save();

    res.status(200).json({
      success: true,
      message: 'User updated successfully',
      data: { _id: user._id, name: user.name, email: user.email, role: user.role, isActive: user.isActive }
    });
  } catch (error) {
    next(error);
  }
};

exports.deletePlatformUser = async (req, res, next) => {
  try {
    if (req.params.id === req.user._id.toString()) {
      return res.status(400).json({ success: false, message: 'You cannot delete your own active super admin account.' });
    }
    if (await SchoolCampus.exists({ admin: req.params.id })) {
      return res.status(409).json({ success: false, message: 'A primary school administrator cannot be deleted.' });
    }
    const user = await User.findOneAndDelete({ _id: req.params.id, role: { $in: managedRoles } });
    if (!user) return res.status(404).json({ success: false, message: 'User not found' });
    res.status(200).json({ success: true, message: 'User deleted permanently' });
  } catch (error) {
    next(error);
  }
};

// ============================================================
// 8. PLATFORM BROADCASTS & GLOBAL SYSTEM CONFIG
// ============================================================

exports.getBroadcasts = async (req, res, next) => {
  try {
    const broadcasts = await Notification.find({
      $or: [{ isPlatformGlobal: true }, { type: 'announcement' }]
    })
      .populate('createdBy', 'name email')
      .sort({ createdAt: -1 })
      .limit(50);

    res.status(200).json({ success: true, count: broadcasts.length, data: broadcasts });
  } catch (error) {
    next(error);
  }
};

exports.broadcastAnnouncement = async (req, res, next) => {
  try {
    const { title, message, priority = 'medium', link = '' } = req.body;
    if (!title || !message) {
      return res.status(400).json({ success: false, message: 'Title and message are required' });
    }

    const notification = await Notification.create({
      title,
      message,
      type: 'announcement',
      recipients: 'all',
      isPlatformGlobal: true,
      priority,
      link,
      status: 'sent',
      sentAt: new Date(),
      createdBy: req.user._id
    });

    res.status(201).json({
      success: true,
      message: 'Platform announcement broadcasted successfully to all schools',
      data: notification
    });
  } catch (error) {
    next(error);
  }
};

exports.deleteBroadcast = async (req, res, next) => {
  try {
    await Notification.findByIdAndDelete(req.params.id);
    res.status(200).json({ success: true, message: 'Broadcast deleted' });
  } catch (error) {
    next(error);
  }
};

exports.getPlatformConfig = async (req, res, next) => {
  try {
    let config = await PlatformConfig.findOne({ singletonKey: 'GLOBAL_PLATFORM_CONFIG' });
    if (!config) {
      config = await PlatformConfig.create({ singletonKey: 'GLOBAL_PLATFORM_CONFIG' });
    }
    const data = config.toObject();
    if (data.productName === 'Arion School') data.productName = 'Arion School';
    if (data.companyName === 'ArionexTech') data.companyName = 'STARTOLOGY EDUCARE SERVICES PRIVATE LIMITED';
    if (data.primaryDomain === 'arionschool.com') data.primaryDomain = 'seseducare.com';
    if (data.appDomain === 'app.arionschool.com') data.appDomain = 'myapp.seseducare.com';
    if (data.adminConsoleDomain === 'admin.arionschool.com') data.adminConsoleDomain = 'admin.seseducare.com';
    if (data.supportEmail === 'support@arionschool.com') data.supportEmail = 'seseducare@gmail.com';
    if (String(data.maintenanceMessage || '').includes('Arion School')) {
      data.maintenanceMessage = 'Arion School School ERP is undergoing scheduled maintenance. Please check back soon.';
    }
    res.status(200).json({ success: true, data });
  } catch (error) {
    next(error);
  }
};

exports.updatePlatformConfig = async (req, res, next) => {
  try {
    const config = await PlatformConfig.findOneAndUpdate(
      { singletonKey: 'GLOBAL_PLATFORM_CONFIG' },
      { ...req.body, updatedBy: req.user._id },
      { new: true, upsert: true, runValidators: true }
    );
    res.status(200).json({ success: true, message: 'Platform configuration saved', data: config });
  } catch (error) {
    next(error);
  }
};

// ============================================================
// 9. AUDIT LOGS & AI CONSUMPTION TELEMETRY
// ============================================================

exports.getAuditLogs = async (req, res, next) => {
  try {
    const logs = await LoginActivity.find()
      .populate('user', 'name email role')
      .populate('franchise', 'name code')
      .sort({ createdAt: -1 })
      .limit(100);
    const data = logs.map((log) => {
      const record = log.toObject();
      record.school = record.franchise || null;
      delete record.franchise;
      return record;
    });
    res.status(200).json({ success: true, count: data.length, data });
  } catch (error) {
    next(error);
  }
};

exports.getAiTelemetry = async (req, res, next) => {
  try {
    const [recentLogs, summaryBySchool] = await Promise.all([
      AiUsageLog.find()
        .populate('user', 'name email role')
        .populate('franchise', 'name code')
        .sort({ createdAt: -1 })
        .limit(50),
      AiUsageLog.aggregate([
        {
          $group: {
            _id: '$franchise',
            totalRequests: { $sum: 1 },
            totalTokens: { $sum: { $ifNull: ['$totalTokens', 0] } },
            avgLatencyMs: { $avg: { $ifNull: ['$responseTimeMs', 0] } }
          }
        },
        { $sort: { totalRequests: -1 } },
        { $limit: 20 }
      ])
    ]);

    const schoolScopedLogs = recentLogs.map((log) => {
      const record = log.toObject();
      record.school = record.franchise || null;
      delete record.franchise;
      return record;
    });
    res.status(200).json({
      success: true,
      data: { recentLogs: schoolScopedLogs, summaryBySchool }
    });
  } catch (error) {
    next(error);
  }
};

