const mongoose = require('mongoose');
const Student = require('../models/Student');
const Enrollment = require('../models/StudentEnrollment');
const User = require('../models/User');
const Admission = require('../models/Admission');
const { getSchoolTenantId } = require('../utils/tenantAccess');
const { lockCampus, validatePlacement, reject } = require('./schoolEnrollment');
const { createObligationsFromSchoolClass } = require('../utils/transactionService');

const fields = {
  firstName: 'personalInfo.firstName', lastName: 'personalInfo.lastName', gender: 'personalInfo.gender',
  aadhaarNumber: 'personalInfo.aadhaarNumber', bloodGroup: 'personalInfo.bloodGroup', dateOfBirth: 'personalInfo.dateOfBirth',
  fatherName: 'personalInfo.fatherName', motherName: 'personalInfo.motherName', fatherPhone: 'parents.father.mobile',
  phone: 'contactInfo.mobile', address: 'contactInfo.address.street', city: 'contactInfo.address.city',
  state: 'contactInfo.address.state', pincode: 'contactInfo.address.pincode',
  guardianName: 'guardianInfo.name', guardianPhone: 'guardianInfo.mobile', guardianEmail: 'guardianInfo.email',
  guardianRelation: 'guardianInfo.relation', lastQualification: 'academicInfo.lastQualification',
  boardOrUniversity: 'academicInfo.boardOrUniversity', schoolOrCollege: 'academicInfo.schoolOrCollege',
  yearOfPassing: 'academicInfo.yearOfPassing', percentage: 'academicInfo.percentage',
  category: 'category', isRTE: 'isRTE', rfidCardId: 'rfidCardId', admissionDate: 'admissionDate'
};
const mirrors = {
  fatherName: 'father.name', motherName: 'mother.name', guardianName: 'primaryGuardian.name',
  guardianPhone: 'primaryGuardian.mobile', guardianEmail: 'primaryGuardian.email', guardianRelation: 'primaryGuardian.relation'
};
const placementFields = ['schoolClass', 'academicSession', 'section', 'house', 'rollNumber', 'status'];
const id = value => String(value || '');
const openStates = ['active', 'inactive', 'suspended', 'withdrawn'];

function applyProfile(student, data) {
  for (const key of ['parents', 'medicalHistory', 'previousSchool', 'customFields', 'emergencyContacts']) {
    if (data[key] !== undefined) student.set(key, data[key], { merge: true });
  }
  for (const [key, path] of Object.entries(fields)) {
    if (data[key] === undefined) continue;
    let value = data[key];
    if (value !== null && !['string', 'number', 'boolean'].includes(typeof value)) reject(400, 'Invalid profile field');
    if (typeof value === 'string') value = value.trim();
    if (key === 'gender' && value) value = value[0].toUpperCase() + value.slice(1).toLowerCase();
    if (['phone', 'guardianPhone', 'fatherPhone'].includes(key) && value && !/^\d{10}$/.test(value)) {
      reject(400, 'Enter a ten-digit mobile number.');
    }
    if (key === 'percentage' && value !== '' && (!Number.isFinite(Number(value)) || value < 0 || value > 100)) {
      reject(400, 'Percentage must be between 0 and 100.');
    }
    student.set(path, value);
    if (mirrors[key]) student.set('parents.' + mirrors[key], value);
  }
}

async function syncHistory(student, previous, actor, tx) {
  const { _id, franchise, academicSession, schoolClass, section, rollNumber, status } = student;
  if (schoolClass && academicSession) {
    const filter = { student: _id, franchise, academicSession };
    const history = await Enrollment.findOne(filter).session(tx);
    if (history && !openStates.includes(history.status)) reject(409, 'This academic record is already finalized.');
    const entry = history || new Enrollment(filter);
    Object.assign(entry, { schoolClass, section, rollNumber, status });
    await entry.save({ session: tx });
    if (!previous.schoolClass && status === 'active') {
      await createObligationsFromSchoolClass(_id, schoolClass, academicSession, franchise, actor._id, tx);
    }
  }
  const changes = placementFields.filter(key => id(previous[key]) !== id(student[key]));
  if (changes.length) {
    student.profileTimeline.push({
      type: 'academic', title: 'Enrollment updated', createdBy: actor._id,
      note: changes.map(key => key + ' from ' + (id(previous[key]) || 'unassigned') + ' to ' + (id(student[key]) || 'unassigned')).join(', ')
    });
  }
}

async function editStudent(actor, studentId, data) {
  if (!mongoose.isObjectIdOrHexString(studentId)) reject(400, 'Invalid student');
  if (!data || typeof data !== 'object' || Array.isArray(data)) reject(400, 'Student details are required');
  if (['payment', 'course', 'fees', 'paidAmount', 'totalFees'].some(key => key in data)) {
    reject(400, 'Use the enrollment or payment workflow to change courses or fees.');
  }
  const scope = actor.role === 'super_admin' ? {} : { franchise: getSchoolTenantId(actor) || null };
  const filter = { _id: studentId, ...scope };
  const initial = await Student.findOne(filter).select('franchise').lean();
  if (!initial) reject(404, 'Student is unavailable');
  if (data.franchise !== undefined && id(data.franchise) !== id(initial.franchise)) {
    reject(403, 'Changing schools requires a transfer.');
  }
  let result;
  await mongoose.connection.transaction(async tx => {
    const campus = await lockCampus(initial.franchise, tx);
    const student = await Student.findOne({ ...filter, franchise: campus._id }).select('+loginDisabledByEnrollment').session(tx);
    if (!student) reject(409, 'Student changed schools. Reload before editing.');
    const previous = Object.fromEntries(placementFields.map(key => [key, student[key]]));
    const next = { ...previous };
    for (const key of placementFields) {
      if (data[key] === undefined) continue;
      if (data[key] !== null && typeof data[key] !== 'string') reject(400, 'Invalid placement field');
      next[key] = (data[key] || '').trim() || null;
    }
    const statusChanged = previous.status !== next.status;
    if (statusChanged) {
      if (actor.role === 'admission_officer') reject(403, 'Only school administrators can change enrollment status.');
      if (!openStates.includes(next.status) || !openStates.includes(previous.status)) {
        reject(409, 'Use the dedicated transfer or graduation workflow for this status.');
      }
    }
    if (previous.academicSession && id(previous.academicSession) !== id(next.academicSession)) {
      reject(400, 'Change the academic year through promotion or rollover.');
    }
    if (previous.schoolClass && !next.schoolClass) reject(400, 'Select a class for this student.');
    const placementChanged = placementFields.some(key => id(previous[key]) !== id(next[key]));
    if (placementChanged) {
      if (student.enrollmentClosedAt || (previous.status === 'withdrawn' && student.transferHistory.length)) reject(409, 'A recorded exit is final.');
      if (!openStates.includes(previous.status)) reject(409, 'This student has a finalized enrollment.');
      if (next.status === 'active' || placementFields.some(key => key !== 'status' && id(previous[key]) !== id(next[key]))) {
        const checked = await validatePlacement(campus, next, tx, student);
        next.academicSession = checked.academicSession;
        if (checked.sessionName) student.session = checked.sessionName;
      }
      Object.assign(student, next);
    }
    const login = await User.findOne({ _id: student.user, franchise: campus._id, role: 'student' }).session(tx);
    if (!login) reject(409, 'The student login must belong to this school.');
    if (data.email !== undefined && String(data.email).toLowerCase().trim() !== student.contactInfo.email) {
      if (actor.role !== 'super_admin') reject(403, 'Only a platform administrator may change the login email.');
      login.email = student.contactInfo.email = String(data.email).trim().toLowerCase();
    }
    if (data.admissionNumber !== undefined && data.admissionNumber !== student.admissionNumber) {
      if (typeof data.admissionNumber !== 'string' || !data.admissionNumber.trim()) reject(400, 'Admission number is required.');
      const admissionNumber = data.admissionNumber.trim();
      if (await Student.exists({ franchise: campus._id, _id: { $ne: studentId }, admissionNumber }).session(tx)) {
        reject(409, 'Admission number already in use.');
      }
      student.admissionNumber = admissionNumber;
      await Admission.updateOne({ franchise: campus._id, convertedToStudent: student._id },
        { $set: { admissionNumber } }, { session: tx, runValidators: true });
    }
    applyProfile(student, data);
    login.name = [student.personalInfo.firstName, student.personalInfo.lastName].filter(Boolean).join(' ');
    // A profile edit must not override an independent account suspension.
    if (statusChanged && next.status !== 'active' && login.isActive) {
      login.isActive = false;
      student.loginDisabledByEnrollment = true;
    } else if (statusChanged && next.status === 'active' && student.loginDisabledByEnrollment) {
      login.isActive = true;
      student.loginDisabledByEnrollment = false;
    }
    if (login.isModified()) await login.save({ session: tx });
    if (placementChanged) await syncHistory(student, previous, actor, tx);
    await student.save({ session: tx });
    const output = student.toObject();
    delete output.loginDisabledByEnrollment;
    result = output;
  });
  return result;
}

module.exports = { editStudent };
