const { literal } = require('./schoolIntake');
const mongoose = require('mongoose');
const { randomBytes } = require('node:crypto');
const { reservePlacement, saveEnrollment, enrollmentError, reject } = require('../services/schoolEnrollment');
const Admission = require('../models/Admission');
const Student = require('../models/Student');
const User = require('../models/User');
const Franchise = require('../models/SchoolCampus');
const { isSchoolTenantUser, getSchoolTenantId } = require('../utils/tenantAccess');

const isSingleSchoolTenant = isSchoolTenantUser;

const getAdmissionScope = (user) => isSingleSchoolTenant(user)
  ? { franchise: getSchoolTenantId(user) || null }
  : {};

const findAdmissionForUser = (user, id) => Admission.findOne({
  _id: id,
  ...getAdmissionScope(user)
});

const resolveAdmissionCampus = async (req, center) => {
  const assigned = isSingleSchoolTenant(req.user) ? getSchoolTenantId(req.user) : null;
  const requestedId = assigned || req.body.campusId || req.body.franchise || req.user?.franchise;
  if (requestedId) return Franchise.findOne({ _id: requestedId, status: 'active' });

  const searchTerm = String(center || '').trim();
  if (searchTerm) {
    const exact = await Franchise.findOne({ status: 'active', $or: [
      { name: { $regex: `^${searchTerm.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, $options: 'i' } },
      { code: { $regex: `^${searchTerm.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, $options: 'i' } }
    ] });
    if (exact) return exact;
  }
  const activeCampuses = await Franchise.find({ status: 'active' }).select('_id').limit(2);
  return activeCampuses.length === 1 ? Franchise.findById(activeCampuses[0]._id) : null;
};

// @desc    Create new admission application
// @route   POST /api/admissions
// @access  Public
exports.createAdmission = async (req, res, next) => {
  try {
    const { fullName, email, phone, course, city, state, center, message } = req.body;
    const campus = await resolveAdmissionCampus(req, center);
    if (!campus) return res.status(400).json({ success: false, message: 'Choose an active school campus for this application' });

    // Check if admission already exists with same email or phone
    const existingAdmission = await Admission.findOne({
      franchise: campus._id,
      $or: [{ email }, { phone }],
      status: { $in: ['pending', 'contacted', 'verified', 'approved'] }
    });

    if (existingAdmission) {
      return res.status(400).json({
        success: false,
        message: 'An active admission application already exists with this email or phone number'
      });
    }

    const admission = await Admission.create({
      fullName,
      email,
      phone,
      course,
      city,
      state,
      center,
      franchise: campus._id,
      message,
      source: req.user ? 'Student Panel' : 'Website'
    });

    res.status(201).json({
      success: true,
      message: 'Admission application submitted successfully! We will contact you within 24 hours.',
      data: admission
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get all admission applications
// @route   GET /api/admissions
// @access  Private (Admin)
exports.getAllAdmissions = async (req, res, next) => {
  try {
    let query = {};
    if (isSingleSchoolTenant(req.user)) query.franchise = getSchoolTenantId(req.user) || null;

    // Filter by status
    if (req.query.status) {
      query.status = req.query.status;
    }

    // Filter by priority
    if (req.query.priority) {
      query.priority = req.query.priority;
    }

    // Filter by course
    if (req.query.course) {
      query.course = { $regex: literal(req.query.course), $options: 'i' };
    }

    // Filter by center
    if (req.query.center) {
      query.center = { $regex: literal(req.query.center), $options: 'i' };
    }

    // Filter by assigned user
    if (req.query.assignedTo) {
      query.assignedTo = req.query.assignedTo;
    }

    // Search by name, email, or phone
    if (req.query.search) {
      query.$or = [
        { course: { $regex: literal(req.query.search), $options: 'i' } },
        { admissionNumber: { $regex: literal(req.query.search), $options: 'i' } },
        ...(mongoose.isObjectIdOrHexString(req.query.search) ? [{ _id: req.query.search }] : []),
        { fullName: { $regex: literal(req.query.search), $options: 'i' } },
        { email: { $regex: literal(req.query.search), $options: 'i' } },
        { phone: { $regex: literal(req.query.search), $options: 'i' } }
      ];
    }

    // Date range filter
    if (req.query.startDate || req.query.endDate) {
      query.createdAt = {};
      if (req.query.startDate) {
        query.createdAt.$gte = new Date(req.query.startDate);
      }
      if (req.query.endDate) {
        query.createdAt.$lte = new Date(req.query.endDate);
      }
    }

    // Pagination
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.max(1, Math.min(200, parseInt(req.query.limit, 10) || 20));
    const startIndex = (page - 1) * limit;

    const total = await Admission.countDocuments(query);

    const admissions = await Admission.find(query)
      .populate('assignedTo', 'name email')
      .populate('convertedToStudent', 'studentId personalInfo')
      .populate('notes.addedBy', 'name')
      .sort({ createdAt: -1, _id: -1 })
      .limit(limit)
      .skip(startIndex)
      .lean();

    // Pagination result
    const pagination = {};
    if (startIndex + limit < total) {
      pagination.next = {
        page: page + 1,
        limit
      };
    }
    if (startIndex > 0) {
      pagination.prev = {
        page: page - 1,
        limit
      };
    }

    res.status(200).json({
      success: true,
      count: admissions.length,
      total,
      pagination,
      data: admissions
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get single admission
// @route   GET /api/admissions/:id
// @access  Private (Admin)
exports.getAdmission = async (req, res, next) => {
  try {
    const admission = await findAdmissionForUser(req.user, req.params.id)
      .populate('assignedTo', 'name email mobile')
      .populate('convertedToStudent')
      .populate('notes.addedBy', 'name');

    if (!admission) {
      return res.status(404).json({
        success: false,
        message: 'Admission application not found'
      });
    }

    res.status(200).json({
      success: true,
      data: admission
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Update admission
// @route   PUT /api/admissions/:id
// @access  Private (Admin)
exports.updateAdmission = async (req, res, next) => {
  try {
    let admission = await findAdmissionForUser(req.user, req.params.id);

    if (!admission) {
      return res.status(404).json({
        success: false,
        message: 'Admission application not found'
      });
    }

    if (req.body.status === 'enrolled' || (admission.convertedToStudent && req.body.status !== undefined)) {
      return res.status(409).json({ success: false, message: 'Use the enrollment workflow to confirm a student.' });
    }
    // Update fields
    const allowedFields = ['status', 'priority', 'assignedTo', 'followUpDate'];
    const updates = {};
    
    allowedFields.forEach(field => {
      if (req.body[field] !== undefined) {
        updates[field] = req.body[field];
      }
    });

    if (updates.assignedTo) {
      const assigneeQuery = { _id: updates.assignedTo, isActive: true, franchise: admission.franchise, role: { $in: ['school_admin', 'principal', 'school_owner', 'vice_principal', 'admission_officer', 'franchise_admin'] } };
      const assignee = await User.findOne(assigneeQuery);
      if (!assignee) return res.status(400).json({ success: false, message: 'Assigned user must be active in this school' });
    }

    const filter = { _id: admission._id, ...getAdmissionScope(req.user) };
    if (updates.status !== undefined) {
      if (!['pending', 'contacted', 'verified', 'approved', 'rejected'].includes(updates.status)) {
        return res.status(400).json({ success: false, message: 'Select a valid application status.' });
      }
      updates.pipelineStage = { rejected: 'rejected', verified: 'document_verification', approved: 'fee_payment' }[updates.status] || 'application_submitted';
      filter.convertedToStudent = null;
      filter.status = { $ne: 'enrolled' };
    }
    admission = await Admission.findOneAndUpdate(filter, { $set: updates }, {
      new: true, runValidators: true
    }).populate('assignedTo', 'name email');
    if (!admission) return res.status(409).json({ success: false, message: 'The application changed. Reload it to continue.' });

    res.status(200).json({
      success: true,
      message: 'Admission application updated successfully',
      data: admission
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Add note to admission
// @route   POST /api/admissions/:id/notes
// @access  Private (Admin)
exports.addNote = async (req, res, next) => {
  try {
    const admission = await findAdmissionForUser(req.user, req.params.id);

    if (!admission) {
      return res.status(404).json({
        success: false,
        message: 'Admission application not found'
      });
    }

    admission.notes.push({
      note: req.body.note,
      addedBy: req.user.id
    });

    await admission.save();

    const updatedAdmission = await Admission.findById(req.params.id)
      .populate('notes.addedBy', 'name');

    res.status(200).json({
      success: true,
      message: 'Note added successfully',
      data: updatedAdmission
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Delete admission
// @route   DELETE /api/admissions/:id
// @access  Private (Admin)
exports.deleteAdmission = async (req, res, next) => {
  try {
    const admission = await findAdmissionForUser(req.user, req.params.id);

    if (!admission) {
      return res.status(404).json({
        success: false,
        message: 'Admission application not found'
      });
    }

    const removed = await Admission.findOneAndDelete({
      _id: admission._id, ...getAdmissionScope(req.user), convertedToStudent: null, status: { $ne: 'enrolled' }
    });
    if (!removed) return res.status(409).json({ success: false, message: 'Enrolled applications must be retained.' });

    res.status(200).json({
      success: true,
      message: 'Admission application deleted successfully',
      data: {}
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get admission statistics
// @route   GET /api/admissions/stats
// @access  Private (Admin)
exports.getAdmissionStats = async (req, res, next) => {
  try {
    const match = isSingleSchoolTenant(req.user) ? { franchise: getSchoolTenantId(req.user) || null } : {};
    const stats = await Admission.aggregate([
      { $match: match },
      {
        $group: {
          _id: '$status',
          count: { $sum: 1 }
        }
      }
    ]);

    const totalAdmissions = await Admission.countDocuments(match);
    const todayAdmissions = await Admission.countDocuments({
      ...match,
      createdAt: {
        $gte: new Date(new Date().setHours(0, 0, 0, 0))
      }
    });

    const weekAdmissions = await Admission.countDocuments({
      ...match,
      createdAt: {
        $gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000)
      }
    });

    const monthAdmissions = await Admission.countDocuments({
      ...match,
      createdAt: {
        $gte: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000)
      }
    });

    res.status(200).json({
      success: true,
      data: {
        statusBreakdown: stats,
        total: totalAdmissions,
        today: todayAdmissions,
        thisWeek: weekAdmissions,
        thisMonth: monthAdmissions
      }
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Convert admission to student
// @route   POST /api/admissions/:id/convert
// @access  Private (Admin)
exports.convertToStudent = async (req, res, next) => {
  try {
    let result;
    await mongoose.connection.transaction(async tx => {
      const admission = await findAdmissionForUser(req.user, req.params.id).session(tx);
      if (!admission) reject(404, 'Admission application not found');
      if (admission.convertedToStudent || admission.status === 'enrolled') reject(409, 'Already enrolled');
      if (admission.status === 'rejected') reject(409, 'Reopen the application before enrollment');
      const franchiseId = admission.franchise;
      if (!franchiseId) reject(400, 'The application must belong to a school');
      const targetClassId = req.body.schoolClassId || req.body.schoolClass || admission.schoolClass;
      const targetSectionId = req.body.sectionId || req.body.section || admission.section;
      const targetRollNumber = String(req.body.rollNumber || '').trim() || undefined;
      if (!targetClassId) reject(400, 'Choose a class');
      const placement = await reservePlacement(franchiseId, {
        schoolClass: targetClassId, section: targetSectionId, rollNumber: targetRollNumber,
        academicSession: req.body.academicSessionId || req.body.academicSession || admission.academicSession,
        admissionNumber: admission.admissionNumber
      }, tx);
      const { studentId, enrollmentNumber, admissionNumber, academicSession: targetSessionId } = placement;
      const parts = admission.fullName.trim().split(/\s+/);
      const firstName = String(req.body.personalInfo?.firstName ?? parts[0]).trim();
      const lastName = String(req.body.personalInfo?.lastName ?? parts.slice(1).join(' ')).trim();
      const rawName = [firstName, lastName].filter(Boolean).join(' ');
      const studentEmail = admission.email.trim().toLowerCase();
      if (!firstName || !lastName || !studentEmail) reject(400, 'Enter the student first name, last name and email.');
      const birth = req.body.personalInfo?.dateOfBirth || req.body.dateOfBirth || admission.dob;
      if (birth && (!Number.isFinite(+new Date(birth)) || new Date(birth) > new Date())) reject(400, 'Check the date of birth.');
      if (await User.exists({ email: studentEmail }).session(tx)) {
        reject(409, 'A login already uses this student email. Check the application before continuing.');
      }
      const parentPhone = String(req.body.personalInfo?.fatherMobile ?? admission.fatherMobile ??
        admission.motherMobile ?? admission.guardianMobile ?? admission.phone ?? '').trim();
      const parentEmail = String(req.body.parentEmail || '').trim().toLowerCase();
      if (parentPhone && !/^\d{10}$/.test(parentPhone)) reject(400, 'Enter a ten-digit guardian mobile');
      if (parentEmail && (!parentPhone || parentEmail === studentEmail)) {
        reject(400, 'Give the guardian a separate email address and mobile number');
      }
      const studentPlainPassword = randomBytes(18).toString('base64url');
      const studentUser = await new User({
        name: rawName, email: studentEmail, password: studentPlainPassword, role: 'student', franchise: franchiseId
      }).save({ session: tx });
      let parentUser = null;
      let parentPassword;
      if (parentEmail) {
        parentUser = await User.findOne({ $or: [{ mobile: parentPhone }, { email: parentEmail }] }).session(tx);
        if (parentUser && (parentUser.role !== 'parent' || !parentUser.isActive ||
            parentUser.email !== parentEmail || parentUser.mobile !== parentPhone ||
            String(parentUser.franchise) !== String(franchiseId))) {
          reject(409, 'Guardian contact does not match an active parent at this school.');
        }
        if (!parentUser) {
          const name = req.body.personalInfo?.fatherName || req.body.personalInfo?.motherName ||
            admission.guardianName || admission.fatherName || admission.motherName;
          if (!name) reject(400, 'Enter the parent name for the portal account');
          parentPassword = randomBytes(18).toString('base64url');
          parentUser = new User({ name, email: parentEmail, mobile: parentPhone,
            password: parentPassword, role: 'parent', franchise: franchiseId });
        }
      }
      const father = req.body.personalInfo?.fatherName || req.body.fatherName || admission.fatherName;
      const mother = req.body.personalInfo?.motherName || req.body.motherName || admission.motherName;
      const guardian = admission.guardianName || father || mother;
      const relation = admission.guardianName ? 'Guardian' : father ? 'Father' : mother ? 'Mother' : 'Guardian';
      const student = new Student({
        user: studentUser._id,
        studentId,
        enrollmentNumber,
        admissionNumber,
        admissionDate: new Date(),
        session: placement.sessionName,
        academicSession: targetSessionId,
        schoolClass: targetClassId,
        section: targetSectionId,
        rollNumber: targetRollNumber,
        franchise: franchiseId,
        parent: parentUser ? parentUser._id : undefined,
        personalInfo: {
          firstName: req.body.personalInfo?.firstName || req.body.firstName || firstName,
          lastName: req.body.personalInfo?.lastName || req.body.lastName || lastName,
          fatherName: req.body.personalInfo?.fatherName || req.body.fatherName || admission.fatherName,
          motherName: req.body.personalInfo?.motherName || req.body.motherName || admission.motherName,
          dateOfBirth: req.body.personalInfo?.dateOfBirth || req.body.dateOfBirth || admission.dob,
          gender: req.body.personalInfo?.gender || req.body.gender || admission.gender || 'Other',
          bloodGroup: req.body.personalInfo?.bloodGroup || req.body.bloodGroup || admission.bloodGroup
        },
        parents: {
          father: {
            name: req.body.personalInfo?.fatherName || req.body.fatherName || admission.fatherName,
            mobile: req.body.personalInfo?.fatherMobile || admission.fatherMobile || parentPhone,
            email: parentEmail || undefined
          },
          mother: {
            name: req.body.personalInfo?.motherName || req.body.motherName || admission.motherName,
            mobile: req.body.personalInfo?.motherMobile || admission.motherMobile
          },
          primaryGuardian: {
            name: guardian,
            relation,
            mobile: parentPhone,
            email: parentEmail || undefined
          }
        },
        emergencyContacts: parentPhone ? [{
          name: guardian || 'Primary Contact',
          relation,
          phone: parentPhone,
          isAuthorizedPickup: true
        }] : [],
        medicalHistory: {
          bloodGroup: req.body.personalInfo?.bloodGroup || req.body.bloodGroup || admission.bloodGroup
        },
        previousSchool: admission.previousSchool ? {
          schoolName: admission.previousSchool.schoolName,
          lastClassPassed: admission.previousSchool.lastClass,
          tcNumber: admission.previousSchool.tcNumber,
          percentage: admission.previousSchool.percentage
        } : undefined,
        profileTimeline: [{
          type: 'general',
          title: 'Admission Confirmed',
          note: `Admitted from application #${admission._id} into Class & Section.`,
          createdBy: req.user._id,
          createdAt: new Date()
        }],
        contactInfo: {
          email: studentEmail,
          mobile: admission.phone || undefined,
          address: {
            city: admission.city || '',
            state: admission.state || '',
            country: 'India'
          }
        },
        guardianInfo: {
          name: guardian,
          mobile: parentPhone,
          email: parentEmail || undefined,
          relation
        },
        fees: {
          totalFees: admission.admissionFee?.amount || 0,
          paidAmount: admission.admissionFee?.isPaid ? (admission.admissionFee?.amount || 0) : 0,
          registrationFee: admission.admissionFee?.amount || 0,
          registrationPaid: admission.admissionFee?.isPaid ? (admission.admissionFee?.amount || 0) : 0
        },
        status: 'active'
      });

      await saveEnrollment(student, req.user._id, tx);
      if (parentUser) {
        parentUser.linkedStudents.addToSet(student._id);
        await parentUser.save({ session: tx });
      }
      Object.assign(admission, {
        convertedToStudent: student._id, admissionNumber, pipelineStage: 'confirmed', status: 'enrolled',
        academicSession: targetSessionId, schoolClass: targetClassId, section: targetSectionId
      });
      if (admission.enquiry) {
        const linked = await require('../models/Enquiry').findOneAndUpdate({
          _id: admission.enquiry, franchise: franchiseId, convertedToStudent: null
        }, { $set: { convertedToStudent: student._id, status: 'converted', updatedAt: new Date() },
          $push: { followUps: { notes: 'Enrollment confirmed', contactedBy: req.user._id } } }, { session: tx });
        if (!linked) reject(409, 'The linked enquiry is missing or already converted.');
      }
      await admission.save({ session: tx });
      result = {
        admission, student,
        studentCredentials: { username: studentEmail, temporaryPassword: studentPlainPassword },
        parentCredentials: parentUser ? { username: parentEmail, role: 'parent', temporaryPassword: parentPassword } : null
      };
    });
    res.set('Cache-Control', 'no-store').status(200).json({
      success: true, message: 'Admission confirmed and enrollment saved.', data: result
    });
  } catch (error) {
    return enrollmentError(error, res, next);
  }
};
