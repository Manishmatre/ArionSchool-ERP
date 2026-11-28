const ClinicVisit = require('../models/ClinicVisit');
const Student = require('../models/Student');

const getTenantFranchise = (req) => {
  if (['super_admin', 'school_owner'].includes(req.user.role) && req.query.franchise) {
    return req.query.franchise;
  }
  return req.user.franchise || req.body.franchise;
};

exports.getVisits = async (req, res, next) => {
  try {
    const franchiseId = getTenantFranchise(req);
    const query = franchiseId ? { franchise: franchiseId } : {};

    if (req.query.status) query.status = req.query.status;
    if (req.query.visitorType) query.visitorType = req.query.visitorType;
    if (req.query.student) query.student = req.query.student;

    const visits = await ClinicVisit.find(query)
      .populate('student', 'personalInfo.firstName personalInfo.lastName studentId rollNumber medicalProfile currentClass')
      .populate('staff', 'personalInfo.firstName personalInfo.lastName staffId department')
      .sort({ visitDate: -1 });

    res.status(200).json({ success: true, count: visits.length, data: visits });
  } catch (error) {
    next(error);
  }
};

exports.createVisit = async (req, res, next) => {
  try {
    const franchiseId = getTenantFranchise(req);
    const visit = await ClinicVisit.create({
      ...req.body,
      franchise: franchiseId
    });

    const populated = await ClinicVisit.findById(visit._id)
      .populate('student', 'personalInfo.firstName personalInfo.lastName studentId medicalProfile')
      .populate('staff', 'personalInfo.firstName personalInfo.lastName staffId');

    res.status(201).json({
      success: true,
      message: 'Clinic visit recorded successfully',
      data: populated
    });
  } catch (error) {
    next(error);
  }
};

exports.updateVisit = async (req, res, next) => {
  try {
    const visit = await ClinicVisit.findByIdAndUpdate(req.params.id, req.body, { new: true })
      .populate('student', 'personalInfo.firstName personalInfo.lastName studentId')
      .populate('staff', 'personalInfo.firstName personalInfo.lastName staffId');

    if (!visit) return res.status(404).json({ success: false, message: 'Visit record not found' });

    res.status(200).json({
      success: true,
      message: 'Clinic record updated',
      data: visit
    });
  } catch (error) {
    next(error);
  }
};

exports.getHealthAlerts = async (req, res, next) => {
  try {
    const franchiseId = getTenantFranchise(req);
    const query = {
      $or: [
        { 'medicalProfile.allergies.0': { $exists: true } },
        { 'medicalProfile.chronicConditions.0': { $exists: true } }
      ]
    };
    if (franchiseId) query.franchise = franchiseId;

    const students = await Student.find(query)
      .select('personalInfo studentId rollNumber currentClass medicalProfile')
      .populate('currentClass', 'name');

    res.status(200).json({
      success: true,
      count: students.length,
      data: students
    });
  } catch (error) {
    next(error);
  }
};
