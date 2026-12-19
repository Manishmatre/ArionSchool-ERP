const Student = require('../models/Student');
const Staff = require('../models/Staff');
const VisitorPass = require('../models/VisitorPass');
const { emitToCampus } = require('../utils/socket');

const { getRequestCampusId: getTenantFranchise } = require('../utils/tenantAccess');

exports.getPasses = async (req, res, next) => {
  try {
    const franchiseId = getTenantFranchise(req);
    const query = franchiseId ? { franchise: franchiseId } : {};

    if (req.query.status) query.status = req.query.status;
    if (typeof req.query.search === 'string' && req.query.search.trim()) {
      const literal = req.query.search.trim().slice(0, 100).replace(/[.*+?^{}$()|[\]\\]/g, '\\$&');
      query.$or = [
        { visitorName: { $regex: literal, $options: 'i' } },
        { mobileNumber: { $regex: literal, $options: 'i' } },
        { passNumber: { $regex: literal, $options: 'i' } }
      ];
    }

    const passes = await VisitorPass.find(query)
      .populate('student', 'personalInfo.firstName personalInfo.lastName studentId rollNumber')
      .populate('staff', 'personalInfo.firstName personalInfo.lastName staffId')
      .populate('issuedBy', 'name email')
      .sort({ checkInTime: -1 });

    res.status(200).json({ success: true, count: passes.length, data: passes });
  } catch (error) {
    next(error);
  }
};

exports.createPass = async (req, res, next) => {
  try {
    const franchiseId = getTenantFranchise(req);
    const { visitorName, mobileNumber, purpose, visitingPersonType, student, staff,
      personToMeet, numberOfPersons, remarks, idProofType, idProofNumber, photo } = req.body;
    if (!franchiseId || ![visitorName, mobileNumber, purpose].every(value => typeof value === 'string' && value.trim()) ||
        (numberOfPersons != null && (!Number.isSafeInteger(Number(numberOfPersons)) || Number(numberOfPersons) < 1))) {
      return res.status(400).json({ success: false, message: 'Check school, visitor details and party size' });
    }
    if ((student && !await Student.exists({ _id: student, franchise: franchiseId })) ||
        (staff && !await Staff.exists({ _id: staff, franchise: franchiseId }))) {
      return res.status(400).json({ success: false, message: 'Choose a person from this school' });
    }
    const pass = await VisitorPass.create({
      visitorName, mobileNumber, purpose, visitingPersonType, student: student || undefined, staff: staff || undefined,
      personToMeet, numberOfPersons, remarks, idProofType, idProofNumber, photo,
      franchise: franchiseId,
      issuedBy: req.user._id,
      checkInTime: new Date(),
      status: 'inside'
    });

    const populated = await VisitorPass.findById(pass._id)
      .populate('student', 'personalInfo.firstName personalInfo.lastName studentId')
      .populate('staff', 'personalInfo.firstName personalInfo.lastName staffId');

    emitToCampus(pass.franchise, 'visitor:checkin', { id: pass._id });

    res.status(201).json({
      success: true,
      message: `Visitor Gate Pass ${pass.passNumber} issued successfully`,
      data: populated
    });
  } catch (error) {
    next(error);
  }
};

exports.checkoutPass = async (req, res, next) => {
  try {
    const franchise = getTenantFranchise(req);
    const pass = await VisitorPass.findOneAndUpdate(
      { _id: req.params.id, status: 'inside', ...(franchise ? { franchise } : {}) },
      {
        status: 'checked_out',
        checkOutTime: new Date()
      },
      { new: true }
    );

    if (!pass) return res.status(404).json({ success: false, message: 'Visitor pass not found' });

    res.status(200).json({
      success: true,
      message: `Visitor ${pass.visitorName} checked out successfully`,
      data: pass
    });
  } catch (error) {
    next(error);
  }
};
