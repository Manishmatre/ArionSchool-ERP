const mongoose = require('mongoose');
const Campus = require('../models/SchoolCampus');
const Student = require('../models/Student');
const Section = require('../models/Section');
const StudentEnrollment = require('../models/StudentEnrollment');
const Subscription = require('../models/SchoolSubscription');
const Plan = require('../models/SubscriptionPlan');
const Year = require('../models/AcademicSession');
const { placementError } = require('./classDirectory');
const { createObligationsFromSchoolClass } = require('../utils/transactionService');

function reject(statusCode, message) {
  throw Object.assign(new Error(message), { statusCode });
}

// Acquire the same campus write lock used for section and academic-year changes.
// MongoDB retries the entire callback if a concurrent placement commits first.
async function lockCampus(franchise, tx) {
  if (!mongoose.isObjectIdOrHexString(franchise)) reject(400, 'Select a school');
  const campus = await Campus.findOneAndUpdate({ _id: franchise, status: 'active' },
    { $inc: { academicRevision: 1 } }, { new: true, session: tx })
    .select('code academicSession +studentSequence').lean();
  if (!campus) reject(403, 'An active school is required');
  return campus;
}

async function validatePlacement(campus, data, tx, existing = {}) {
  const franchise = campus._id;
  let academicSession = data.academicSession || (data.schoolClass && campus.academicSession) || null;
  if (data.schoolClass && !academicSession) {
    academicSession = (await Year.findOne({ franchise, isCurrent: true }).select('_id').session(tx))?._id;
  }
  const issue = await placementError(franchise, { ...data, academicSession }, existing, tx);
  if (issue) reject(400, issue);
  if (data.schoolClass && !data.section && await Section.exists({
    franchise, schoolClass: data.schoolClass, isActive: true
  }).session(tx)) reject(400, 'Choose a section for this class.');
  const schoolYear = academicSession ? await Year.findOne({ _id: academicSession, franchise }).session(tx) : null;
  if (data.schoolClass && (!schoolYear || ['completed', 'archived'].includes(schoolYear.status))) {
    reject(400, 'Select an open academic year for this class.');
  }
  const rollNumber = String(data.rollNumber || '').trim();
  const active = !data.status || data.status === 'active';
  if (active && rollNumber && data.schoolClass && await StudentEnrollment.exists({
    ...(existing._id ? { student: { $ne: existing._id } } : {}),
    franchise, academicSession, schoolClass: data.schoolClass, section: data.section || null,
    rollNumber, status: 'active'
  }).session(tx)) reject(409, 'This roll number is already assigned in the class and section.');
  const sub = active && existing.status !== 'active' && await Subscription.findOne({ school: franchise }).session(tx);
  if (sub) {
    const plan = await Plan.findById(sub.plan).session(tx);
    const quota = sub.studentQuotaOverride ?? plan?.maxStudents;
    if (quota == null) reject(409, 'Subscription plan is unavailable');
    if (quota > 0 && await Student.countDocuments({ franchise, status: 'active' }).session(tx) >= quota) {
      reject(409, 'The active student limit for this school has been reached.');
    }
  }
  return { academicSession, sessionName: schoolYear?.sessionName };
}

async function reservePlacement(franchise, data, tx) {
  const campus = await lockCampus(franchise, tx);
  const placement = await validatePlacement(campus, data, tx);
  const year = new Date().getFullYear();
  const code = campus.code.toUpperCase().replace(/[^A-Z0-9]/g, '');
  let sequence = campus.studentSequence ?? await Student.countDocuments({ franchise }).session(tx);
  let studentId, enrollmentNumber, generated;
  do {
    const suffix = year + '-' + String(++sequence).padStart(4, '0');
    studentId = code + '-STU-' + suffix;
    enrollmentNumber = code + '-ENR-' + suffix;
    generated = code + '-ADM-' + suffix;
  } while (await Student.exists({ franchise, $or: [{ studentId }, { enrollmentNumber }, { admissionNumber: generated }] }).session(tx));
  const admissionNumber = String(data.admissionNumber || '').trim() || generated;
  if (admissionNumber !== generated && await Student.exists({ franchise, admissionNumber }).session(tx)) {
    reject(409, 'Admission number already in use.');
  }
  await Campus.updateOne({ _id: franchise }, { $set: { studentSequence: sequence } }, { session: tx });
  return { studentId, enrollmentNumber, admissionNumber, ...placement };
}

async function saveEnrollment(student, actor, tx, { continuing = false } = {}) {
  await student.save({ session: tx });
  if (student.schoolClass && student.academicSession) {
    await new StudentEnrollment({
      student: student._id, academicSession: student.academicSession, schoolClass: student.schoolClass,
      section: student.section, rollNumber: student.rollNumber, status: 'active', franchise: student.franchise
    }).save({ session: tx });
    await createObligationsFromSchoolClass(student._id, student.schoolClass, student.academicSession, student.franchise, actor, tx, continuing);
  }
  await Campus.updateOne({ _id: student.franchise }, { $addToSet: { students: student._id } }, { session: tx });
}

function enrollmentError(error, res, next) {
  if (error.statusCode) return res.status(error.statusCode).json({ success: false, message: error.message });
  if (error.code === 11000) return res.status(409).json({ success: false, message: 'A login or enrollment identifier is already registered.' });
  if (error.name === 'CastError' || error.name === 'ValidationError') {
    return res.status(400).json({ success: false, message: 'Check student, guardian and placement details.' });
  }
  if (error.code === 20) return res.status(503).json({ success: false, message: 'Enrollment requires MongoDB transactions.' });
  return next(error);
}

module.exports = { lockCampus, validatePlacement, reservePlacement, saveEnrollment, reject, enrollmentError };
