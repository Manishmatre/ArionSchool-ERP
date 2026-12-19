const mongoose = require('mongoose');
const Student = require('../models/Student');
const User = require('../models/User');
const Enrollment = require('../models/StudentEnrollment');
const { lockCampus, reject, enrollmentError } = require('./schoolEnrollment');
const { getSchoolTenantId } = require('../utils/tenantAccess');

const unresolved = ['active', 'suspended', 'inactive'];

async function finalizeExit(student, entry, status, actor, note, tx) {
  const login = await User.findOne({ _id: student.user, franchise: student.franchise, role: 'student' }).session(tx);
  if (!login) reject(409, 'The student login must belong to this school.');
  if (login.isActive) {
    login.isActive = false;
    await login.save({ session: tx });
  }
  student.loginDisabledByEnrollment = true;
  student.status = status;
  student.enrollmentClosedAt = new Date();
  student.profileTimeline.unshift({ type: 'academic', title: 'Enrollment closed · ' + status, createdBy: actor, note });
  entry.status = status === 'alumni' ? 'graduated' : status;
  entry.remarks = note;
  await entry.save({ session: tx });
  await student.save({ session: tx });
}

function exitHandler(alumni) {
  return async (req, res, next) => {
    try {
      const { targetSchool = '', tcNumber = '', reason = '', remarks = '', actionType = 'transferred', graduationYear } = req.body;
      const status = alumni ? 'alumni' : actionType;
      if (!alumni && !['withdrawn', 'transferred'].includes(status)) reject(400, 'Choose transfer or withdrawal.');
      if (![targetSchool, tcNumber, reason, remarks].every(v => typeof v === 'string' && v.length <= 500)) reject(400, 'Check the exit details.');
      if (!alumni && !reason.trim()) reject(400, 'Enter a reason.');
      if (status === 'transferred' && (!targetSchool.trim() || !tcNumber.trim())) reject(400, 'Enter the destination school and TC number.');
      if (alumni && graduationYear && !/^\d{4}$/.test(graduationYear)) reject(400, 'Enter the graduation year.');
      const scope = { _id: req.params.id };
      if (req.user.role !== 'super_admin') scope.franchise = getSchoolTenantId(req.user);
      const record = await Student.findOne(scope).select('franchise').lean();
      if (!record) reject(404, 'Student not found.');
      const franchise = record.franchise;
      await mongoose.connection.transaction(async tx => {
        await lockCampus(franchise, tx);
        const student = await Student.findOne({ ...scope, franchise }).session(tx);
        if (!student || !unresolved.includes(student.status) ||
            (req.body.version && student.updatedAt?.toISOString() !== req.body.version)) reject(409, 'This enrollment changed. Reload the student.');
        const entry = await Enrollment.findOne({ student: student._id, franchise, academicSession: student.academicSession,
          schoolClass: student.schoolClass, status: student.status }).session(tx);
        if (!entry) reject(409, 'Check the current enrollment before closing it.');
        const tc = tcNumber.trim().toUpperCase();
        if (!alumni) {
          if (tc && await Student.exists({ franchise, 'transferHistory.tcNumber': tc }).collation({ locale: 'en', strength: 2 }).session(tx)) {
            reject(409, 'This TC number has already been recorded.');
          }
          student.transferHistory.push({ targetSchool, tcNumber: tc, reason, processedBy: req.user._id, remarks });
        }
        const note = alumni ? 'Graduated in ' + (graduationYear || new Date().getFullYear()) + '. ' + remarks
          : [reason, targetSchool, tc && 'TC ' + tc, remarks].filter(Boolean).join(' · ');
        await finalizeExit(student, entry, status, req.user._id, note, tx);
      });
      res.json({ success: true, data: await Student.findOne(scope), message: 'Student status updated to ' + status });
    } catch (error) { enrollmentError(error, res, next); }
  };
}

module.exports = { exitHandler, finalizeExit, unresolved };
