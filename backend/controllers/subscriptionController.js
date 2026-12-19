const SubscriptionPlan = require('../models/SubscriptionPlan');
const SchoolSubscription = require('../models/SchoolSubscription');
const Student = require('../models/Student');

// Default SaaS Tiers for Indian K-12 Schools
const DEFAULT_PLANS = [
  {
    name: 'Starter School',
    code: 'PLAN_STARTER',
    description: 'Perfect for small primary schools and single-branch preschools up to 500 students.',
    billingCycle: 'annual',
    price: 36000,
    maxStudents: 500,
    maxCampuses: 1,
    maxStaff: 30,
    storageLimitGb: 10,
    trialDays: 14,
    features: [
      'student_admissions',
      'academic_calendar',
      'classes_and_sections',
      'student_attendance',
      'razorpay_fees',
      'transfer_certificates',
      'notice_board'
    ],
    isPopular: false,
    isActive: true
  },
  {
    name: 'Growth Academy',
    code: 'PLAN_GROWTH',
    description: 'Ideal for K-12 CBSE/ICSE schools up to 1,500 students with AI Pedagogy and RFID.',
    billingCycle: 'annual',
    price: 72000,
    maxStudents: 1500,
    maxCampuses: 2,
    maxStaff: 80,
    storageLimitGb: 50,
    trialDays: 14,
    features: [
      'student_admissions',
      'academic_calendar',
      'classes_and_sections',
      'student_attendance',
      'razorpay_fees',
      'transfer_certificates',
      'notice_board',
      'cce_report_cards',
      'anti_cheat_seating',
      'ai_pedagogy',
      'rfid_attendance',
      'transport_gps',
      'digital_library',
      'staff_payroll'
    ],
    isPopular: true,
    isActive: true
  },
  {
    name: 'Enterprise Institution',
    code: 'PLAN_ENTERPRISE',
    description: 'For large educational institutions & multi-campus trusts with unlimited students and full suite.',
    billingCycle: 'annual',
    price: 140000,
    maxStudents: 0, // unlimited
    maxCampuses: 10,
    maxStaff: 300,
    storageLimitGb: 250,
    trialDays: 30,
    features: [
      'student_admissions',
      'academic_calendar',
      'classes_and_sections',
      'student_attendance',
      'razorpay_fees',
      'transfer_certificates',
      'notice_board',
      'cce_report_cards',
      'anti_cheat_seating',
      'ai_pedagogy',
      'rfid_attendance',
      'transport_gps',
      'digital_library',
      'staff_payroll',
      'hostel_management',
      'visitor_gate_pass',
      'multi_branch_hq',
      'white_label_custom_domain',
      'priority_dedicated_support'
    ],
    isPopular: false,
    isActive: true
  }
];

// Helper: seed plans if database is empty
exports.ensureDefaultPlans = async () => {
  const count = await SubscriptionPlan.countDocuments();
  if (count === 0) {
    await SubscriptionPlan.insertMany(DEFAULT_PLANS);
    console.log('Default SaaS Subscription Plans seeded successfully');
  }
};

// @desc    Get all subscription plans
// @route   GET /api/subscriptions/plans
exports.getPlans = async (req, res, next) => {
  try {
    await exports.ensureDefaultPlans();
    const query = ['super_admin', 'school_owner'].includes(req.user?.role) ? {} : { isActive: true };
    const plans = await SubscriptionPlan.find(query).sort({ price: 1 });
    res.status(200).json({ success: true, count: plans.length, data: plans });
  } catch (error) {
    next(error);
  }
};

// @desc    Create a new subscription plan (Super Admin)
// @route   POST /api/subscriptions/plans
Object.assign(exports, require('../services/companyPlans'));

exports.getMySchoolSubscription = async (req, res, next) => {
  try {
    const schoolId = req.tenantId || req.user?.franchise?._id || req.user?.franchise;
    if (!schoolId) {
      return res.status(400).json({ success: false, message: 'School tenant context not found' });
    }

    const subscription = await SchoolSubscription.findOne({ school: schoolId }).populate('plan');

    // Compute live quota usage
    const activeStudentCount = await Student.countDocuments({
      franchise: schoolId,
      status: 'active'
    });

    const maxStudents = subscription?.studentQuotaOverride ?? subscription?.plan?.maxStudents ?? null;
    const quotaUsedPercent = maxStudents > 0 ? Math.round((activeStudentCount / maxStudents) * 100) : 0;

    res.status(200).json({
      success: true,
      data: {
        subscription: subscription && { ...subscription.toObject(), ...require('../services/schoolAccess').subscriptionState(subscription) },
        usage: {
          activeStudents: activeStudentCount,
          maxStudents,
          quotaUsedPercent,
          isQuotaExceeded: maxStudents > 0 && activeStudentCount >= maxStudents
        }
      }
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Assign plan to school / Update school subscription (Super Admin)
// @route   POST /api/subscriptions/assign
exports.assignPlanToSchool = (req, res, next) => {
  const { schoolId, planId, ...fields } = req.body;
  if (!schoolId || !planId || Object.keys(fields).some(key => !['status', 'autoRenew', 'currentPeriodEnd', 'trialEndsAt'].includes(key))) {
    return res.status(400).json({ success: false, message: 'Use a plan and school ID. Record payments separately through the invoice ledger.' });
  }
  req.params.schoolId = schoolId;
  return require('../services/companyBilling').change(req, res, next);
};
