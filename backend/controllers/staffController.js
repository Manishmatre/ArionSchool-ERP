const Staff = require('../models/Staff');
const { isSchoolTenantUser, getSchoolTenantId } = require('../utils/tenantAccess');
const User = require('../models/User');
const mongoose = require('mongoose');
const { lockCampus, reject } = require('../services/schoolEnrollment');
const Subscription = require('../models/SchoolSubscription');
const { wrap } = require('../services/companyAccess');
const { randomBytes } = require('node:crypto');

const staffScope = (user) => isSchoolTenantUser(user)
  ? { franchise: getSchoolTenantId(user) || '__missing_school__' }
  : {};

const roleForStaff = (department, designation) => {
  const value = `${department || ''} ${designation || ''}`.toLowerCase();
  if (/teach|faculty|instruct|academic|trainer/.test(value)) return 'teacher';
  if (/account|finance|payroll/.test(value)) return 'accountant';
  if (/admission|admissions|counsel/.test(value)) return 'admission_officer';
  if (/human resource|\bhr\b|management|admin/.test(value)) return 'hr_manager';
  if (/transport|driver/.test(value)) return 'transport_manager';
  if (/librar/.test(value)) return 'librarian';
  return 'security_staff';
};

async function reserveStaffSlot(franchise, session) {
  await lockCampus(franchise, session);
  const sub = await Subscription.findOne({ school: franchise }).select('plan').session(session)
    .populate('plan', 'maxStaff');
  if (sub && !sub.plan) reject(409, 'Restore the school subscription plan before adding staff.');
  const max = sub?.plan?.maxStaff;
  if (max && await Staff.countDocuments({ franchise, status: 'active' }).session(session) >= max) {
    reject(409, 'The school has reached its active staff limit. Contact the company administrator to change plans.');
  }
}

// @desc    Get all staff
// @route   GET /api/staff
// @access  Private (Super Admin / School Admin)
exports.getAllStaff = async (req, res, next) => {
  try {

    let query = {};

    // If school admin, only show their franchise staff
    if (isSchoolTenantUser(req.user)) {
      query.franchise = getSchoolTenantId(req.user) || '__missing_school__';
    }

    // Filter by school
    if (!isSchoolTenantUser(req.user) && req.query.franchise) {
      query.franchise = req.query.franchise;
    }

    // Filter by status
    if (req.query.status) {
      query.status = req.query.status;
    }

    // Filter by designation - case-insensitive and multi-alias matching
    if (req.query.designation) {
      const des = req.query.designation.toLowerCase().trim();
      if (['teacher', 'trainer', 'faculty', 'instructor'].includes(des)) {
        query['employmentDetails.designation'] = {
          $in: [
            new RegExp('^teacher$', 'i'),
            new RegExp('^trainer$', 'i'),
            new RegExp('^faculty$', 'i'),
            new RegExp('^instructor$', 'i'),
            new RegExp('admin', 'i')
          ]
        };
      } else {
        query['employmentDetails.designation'] = new RegExp(`^${req.query.designation}$`, 'i');
      }
    }

    const staff = await Staff.find(query)
      .populate('user', 'name email mobile')
      .populate('franchise', 'name code')
      .populate('employmentDetails.reportingTo', 'personalInfo.firstName personalInfo.lastName')
      .sort('-createdAt');

    res.status(200).json({
      success: true,
      count: staff.length,
      data: staff
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get single staff
// @route   GET /api/staff/:id
// @access  Private
exports.getStaff = async (req, res, next) => {
  try {
    const staff = await Staff.findOne({ _id: req.params.id, ...staffScope(req.user) })
      .populate('user', 'name email mobile role isActive')
      .populate('franchise', 'name code')
      .populate('employmentDetails.reportingTo')
      .populate('leaves.approvedBy', 'name')
      .populate('performance.reviews.reviewedBy', 'name');

    if (!staff) {
      return res.status(404).json({
        success: false,
        message: 'Staff not found'
      });
    }

    res.status(200).json({
      success: true,
      data: staff
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Create new staff
// @route   POST /api/staff
// @access  Private (Super Admin / School Admin)
exports.createStaff = wrap(async (req, res) => {
  const {
    firstName, lastName, email, phone, dateOfBirth, gender,
    bloodGroup, aadharNumber, panNumber, alternatePhone,
    address, city, state, pincode,
    designation, department, employeeType, joiningDate,
    basicSalary, hra, ta, da, otherAllowances,
    pf, esi, tax, otherDeductions,
    accountNumber, ifscCode, bankName, branchName, paymentMode,
    franchise, password
  } = req.body;

  if (![firstName, lastName, email, phone, designation, password].every(value => typeof value === 'string' && value.trim()) ||
      password.length < 8 || !/^[0-9]{10}$/.test(phone)) reject(400, 'Enter staff contact details, designation and a password of at least eight characters.');
  const staffId = 'STF-' + randomBytes(8).toString('hex').toUpperCase();
  const assignedSchool = isSchoolTenantUser(req.user) ? getSchoolTenantId(req.user) : franchise;
  if (!assignedSchool) return res.status(400).json({ success: false, message: 'A school campus is required' });
  let staff;
  await mongoose.connection.transaction(async session => {
    await reserveStaffSlot(assignedSchool, session);
    const user = new User({
      name: `${firstName} ${lastName}`,
      email,
      mobile: phone,
      password,
      role: roleForStaff(department, designation),
      franchise: assignedSchool
    });

    await user.save({ session });
    staff = new Staff({
      user: user._id,
      staffId,
      franchise: assignedSchool,
      personalInfo: {
        firstName,
        lastName,
        dateOfBirth,
        gender,
        bloodGroup,
        aadharNumber,
        panNumber
      },
      contactInfo: {
        email,
        mobile: phone,
        alternatePhone,
        address: {
          street: address,
          city,
          state,
          pincode,
          country: 'India'
        }
      },
      employmentDetails: {
        designation,
        department,
        employeeType: employeeType || 'full-time',
        joiningDate: joiningDate || new Date()
      },
      salary: {
        basicSalary: basicSalary || 0,
        allowances: {
          hra: hra || 0,
          ta: ta || 0,
          da: da || 0,
          other: otherAllowances || 0
        },
        deductions: {
          pf: pf || 0,
          esi: esi || 0,
          tax: tax || 0,
          other: otherDeductions || 0
        },
        paymentMode: paymentMode || 'bank_transfer',
        bankDetails: {
          accountNumber,
          ifscCode,
          bankName,
          branchName
        }
      },
      status: 'active'
    });
    await staff.save({ session });
  });
  let welcome = 'unconfigured';
  if ((process.env.SMTP_HOST || process.env.EMAIL_HOST) && process.env.FRONTEND_URL) {
    try {
      await require('../utils/emailService').sendStaffWelcomeEmail({ email: staff.contactInfo.email });
      welcome = 'accepted';
    } catch {
      welcome = 'failed';
    }
  }
  res.status(201).json({ success: true, message: 'Staff created successfully', data: staff, welcome });
});

const protectedRoles = ['school_owner','school_admin','principal','vice_principal','franchise_admin','super_admin','company_employee'];
async function staffAccount(staff, session) {
  const account = await User.findById(staff.user).session(session);
  if (!account || protectedRoles.includes(account.role) || String(account.franchise) !== String(staff.franchise)) {
    reject(409, 'Review this linked account with a company administrator.');
  }
  return account;
}

function editStaff(statusOnly) {
  return wrap(async (req, res) => {
    let staff;
    await mongoose.connection.transaction(async session => {
      staff = await Staff.findOne({ _id: req.params.id, ...staffScope(req.user) }).session(session);
      if (!staff) reject(404, 'Staff not found.');
      const account = await staffAccount(staff, session);
      const before = staff.status;
      if (statusOnly && !req.body.status) reject(400, 'Choose a staff status.');
      if (!statusOnly) {
        for (const field of ['personalInfo','contactInfo','employmentDetails','salary','emergencyContact']) {
          if (req.body[field] !== undefined) staff.set(field, req.body[field], { merge: true });
        }
      }
      if (req.body.status !== undefined) staff.status = req.body.status;
      if (!staff.status) reject(400, 'Choose a staff status.');
      if (before !== 'active' && staff.status === 'active') await reserveStaffSlot(staff.franchise, session);
      if (before !== staff.status) account.isActive = staff.status === 'active';
      await staff.validate();
      account.email = staff.contactInfo.email;
      account.mobile = staff.contactInfo.mobile;
      account.name = [staff.personalInfo.firstName, staff.personalInfo.lastName].join(' ');
      if (staff.isModified('employmentDetails.designation') || staff.isModified('employmentDetails.department')) {
        account.role = roleForStaff(staff.employmentDetails.department, staff.employmentDetails.designation);
      }
      await account.save({ session });
      await staff.save({ session });
    });
    res.json({ success: true, message: 'Staff updated successfully', data: staff });
  });
}
exports.updateStaff = editStaff(false);
exports.updateStaffStatus = editStaff(true);

exports.deleteStaff = wrap(async (req, res) => {
  await mongoose.connection.transaction(async session => {
    const staff = await Staff.findOne({ _id: req.params.id, ...staffScope(req.user) }).session(session);
    if (!staff) reject(404, 'Staff not found.');
    const account = await staffAccount(staff, session);
    await account.deleteOne({ session });
    await staff.deleteOne({ session });
  });
  res.json({ success: true, message: 'Staff deleted successfully' });
});

// @desc    Mark staff attendance
// @route   POST /api/staff/:id/attendance
// @access  Private
exports.markAttendance = async (req, res, next) => {
  try {
    const { date, status, checkIn, checkOut, remarks } = req.body;

    const staff = await Staff.findOne({ _id: req.params.id, ...staffScope(req.user) });

    if (!staff) {
      return res.status(404).json({
        success: false,
        message: 'Staff not found'
      });
    }

    // Calculate working hours if check-in and check-out provided
    let workingHours = 0;
    if (checkIn && checkOut) {
      const inTime = new Date(`2000-01-01 ${checkIn}`);
      const outTime = new Date(`2000-01-01 ${checkOut}`);
      workingHours = (outTime - inTime) / (1000 * 60 * 60);
    }

    staff.attendance.push({
      date: date || new Date(),
      status,
      checkIn,
      checkOut,
      workingHours,
      remarks
    });

    await staff.save();

    res.status(200).json({
      success: true,
      message: 'Attendance marked successfully',
      data: staff
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Apply for leave
// @route   POST /api/staff/:id/leave
// @access  Private
exports.applyLeave = async (req, res, next) => {
  try {
    const { type, from, to, reason } = req.body;

    const staff = await Staff.findOne({ _id: req.params.id, ...staffScope(req.user) });

    if (!staff) {
      return res.status(404).json({
        success: false,
        message: 'Staff not found'
      });
    }

    // Calculate days
    const fromDate = new Date(from);
    const toDate = new Date(to);
    const days = Math.ceil((toDate - fromDate) / (1000 * 60 * 60 * 24)) + 1;

    staff.leaves.push({
      type,
      from: fromDate,
      to: toDate,
      days,
      reason,
      status: 'pending'
    });

    await staff.save();

    res.status(200).json({
      success: true,
      message: 'Leave application submitted successfully',
      data: staff
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get staff stats
// @route   GET /api/staff/stats
// @access  Private (Super Admin / School Admin)
exports.getStaffStats = async (req, res, next) => {
  try {
    let query = {};

    if (isSchoolTenantUser(req.user)) {
      query.franchise = getSchoolTenantId(req.user) || '__missing_school__';
    }

    const totalStaff = await Staff.countDocuments(query);
    const activeStaff = await Staff.countDocuments({ ...query, status: 'active' });
    const onLeave = await Staff.countDocuments({ ...query, status: 'on-leave' });
    const inactive = await Staff.countDocuments({ ...query, status: 'inactive' });

    res.status(200).json({
      success: true,
      data: {
        totalStaff,
        activeStaff,
        onLeave,
        inactive
      }
    });
  } catch (error) {
    next(error);
  }
};
