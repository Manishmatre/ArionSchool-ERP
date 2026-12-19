const mongoose = require('mongoose');
const Year = require('../models/AcademicSession');
const Campus = require('../models/SchoolCampus');
const Student = require('../models/Student');
const Enrollment = require('../models/StudentEnrollment');
const Batch = require('../models/StudentPromotion');
const SchoolClass = require('../models/SchoolClass');
const Section = require('../models/Section');
const Exam = require('../models/SchoolExam');
const Mark = require('../models/StudentMark');
const { getRequestCampusId } = require('../utils/tenantAccess');
const { lockCampus, validatePlacement, saveEnrollment, reject, enrollmentError } = require('../services/schoolEnrollment');
const { unresolved, finalizeExit } = require('../services/studentExit');

function id(value) {
  if (!mongoose.isObjectIdOrHexString(value)) reject(400, 'Choose a valid school, year, class or student.');
  return String(value).toLowerCase();
}
const same = (a, b) => String(a || '') === String(b || '');
const open = ['active', 'upcoming'];
const endpoint = handler => async (req, res, next) => {
  try {
    const output = await handler(req, id(getRequestCampusId(req)));
    res.json({ success: true, ...output });
  } catch (error) { enrollmentError(error, res, next); }
};

async function years(franchise, { previousSessionId, nextSessionId }, tx) {
  if (id(previousSessionId) === id(nextSessionId)) reject(400, 'Previous session and next session cannot be the same.');
  const previous = await Year.findOne({ _id: previousSessionId, franchise }).session(tx);
  if (!previous || !open.includes(previous.status)) reject(409, 'Select an open source year at this school.');
  const next = await Year.findOne({ franchise, startDate: { $gt: previous.endDate }, status: { $in: open } })
    .sort('startDate').session(tx);
  if (!next || next.id !== id(nextSessionId)) reject(400, 'Select the next open academic year at this school.');
  return { previous, next };
}

async function source(franchise, year, schoolClass, section, tx) {
  const cls = await SchoolClass.findOne({ franchise, _id: id(schoolClass), isActive: true }).session(tx);
  if (!cls) reject(400, 'Select an active source class at this school.');
  if (section && !await Section.exists({ _id: id(section), franchise, schoolClass, isActive: true }).session(tx)) {
    reject(400, 'Check the source section.');
  }
  const filter = { franchise, academicSession: id(year), schoolClass, status: 'active' };
  if (section) filter.section = section;
  return { cls, filter };
}

// Only the selected year's published marks contribute. A missing mark sheet is
// different from a zero score, and no result automatically decides a promotion.
async function results({ franchise, academicSession, schoolClass }, students, tx) {
  const exams = await Exam.find({ franchise, academicSession, status: 'published' }).select('_id gradingScale').session(tx).lean();
  const scales = new Map(exams.map(e => [String(e._id), e.gradingScale]));
  const marks = await Mark.find({ franchise, schoolClass, student: { $in: students }, exam: { $in: exams.map(e => e._id) } })
    .select('exam student marksObtained maxMarks passMarks isAbsent').session(tx).lean();
  const summaries = new Map();
  for (const row of marks) {
    const key = String(row.student);
    const r = summaries.get(key) || { totalMarks: 0, maxMarks: 0, academicStatus: 'pass', useGrade: true };
    r.totalMarks += row.isAbsent ? 0 : row.marksObtained;
    r.maxMarks += row.maxMarks;
    if (row.isAbsent || row.marksObtained < row.passMarks) r.academicStatus = 'fail';
    if (scales.get(String(row.exam)) !== 'cbse_9_point') r.useGrade = false;
    summaries.set(key, r);
  }
  return student => {
    const r = summaries.get(String(student));
    if (!r?.maxMarks) return { academicStatus: 'pending' };
    const percentage = Math.round(1000 * r.totalMarks / r.maxMarks) / 10;
    return { totalMarks: r.totalMarks, maxMarks: r.maxMarks, percentage, academicStatus: r.academicStatus,
      grade: r.useGrade ? Mark.gradeFor(percentage) : '' };
  };
}

exports.getPromotionEligibleStudents = endpoint(async (req, franchise) => {
  const { sessionId, classId, sectionId } = req.query;
  const { filter } = await source(franchise, sessionId, classId, sectionId, null);
  if (!await Year.exists({ franchise, _id: sessionId, status: { $in: open } })) reject(400, 'Select an open year.');
  const entries = await Enrollment.find(filter).sort('rollNumber student').lean();
  const ids = entries.map(e => e.student);
  const profiles = await Student.find({ ...filter, _id: { $in: ids } })
    .select('personalInfo.firstName personalInfo.lastName studentId enrollmentNumber admissionNumber rollNumber section').lean();
  const byId = new Map(profiles.map(student => [String(student._id), student]));
  const summary = await results(filter, ids, null);
  const data = entries.map(entry => {
    const student = byId.get(String(entry.student));
    if (!student || !same(student.section, entry.section) || !same(student.rollNumber, entry.rollNumber)) {
      reject(409, 'A class record differs from its student profile. Check the student register before continuing.');
    }
    return { ...student, studentName: [student.personalInfo.firstName, student.personalInfo.lastName].filter(Boolean).join(' '),
      version: entry.updatedAt, resultSummary: summary(entry.student), deferred: entry.resultSummary?.academicStatus === 'compartment' };
  });
  return { data };
});

const decisions = ['promoted', 'detained', 'graduated', 'withdrawn', 'compartment'];
exports.processPromotionBatch = endpoint(async (req, franchise) => {
  const { fromClassId, fromSectionId, toClassId, promotions } = req.body;
  if (!Array.isArray(promotions) || !promotions.length) reject(400, 'Provide a non-empty promotions array.');
  if (id(req.body.previousSessionId) === id(req.body.nextSessionId)) reject(400, 'Previous session and next session cannot be the same.');
  if (promotions.length > 100) reject(400, 'Process at most 100 students per batch.');
  const ids = promotions.map(p => id(p?.studentId));
  if (new Set(ids).size !== ids.length) reject(400, 'Each student may appear only once.');
  let batch;
  await mongoose.connection.transaction(async tx => {
    const campus = await lockCampus(franchise, tx);
    const { previous, next } = await years(franchise, req.body, tx);
    const { cls, filter } = await source(franchise, previous.id, fromClassId, fromSectionId, tx);
    const summary = await results(filter, ids, tx);
    const details = [];
    const counts = Object.fromEntries(decisions.map(d => [d + 'Count', 0]));
    for (const item of promotions) {
      const { decision, studentId, remarks = '', rollNumber = '' } = item;
      if (!decisions.includes(decision) || typeof remarks !== 'string' || remarks.length > 500 ||
          typeof rollNumber !== 'string' || rollNumber.length > 40) reject(400, 'Check the decision, roll and remarks.');
      const entry = await Enrollment.findOne({ ...filter, student: studentId }).session(tx);
      const student = await Student.findOne({ ...filter, _id: studentId }).session(tx);
      if (!entry || !student || !same(student.section, entry.section) || !same(student.rollNumber, entry.rollNumber) ||
          (item.version && entry.updatedAt.toISOString() !== item.version)) {
        reject(409, 'The roster changed or the student is unavailable. Reload before processing.');
      }
      if (await Enrollment.exists({ student: studentId, academicSession: next._id }).session(tx)) {
        reject(409, 'A student already has a record in the next year.');
      }
      const marks = summary(studentId);
      const name = [student.personalInfo.firstName, student.personalInfo.lastName].filter(Boolean).join(' ');
      const detail = { student: studentId, studentName: name, enrollmentNumber: student.enrollmentNumber,
        fromClass: cls._id, fromSection: entry.section, fromRollNumber: entry.rollNumber, decision, resultMarks: marks, remarks: remarks.trim() };
      const note = [previous.sessionName, cls.name, remarks.trim()].filter(Boolean).join(' · ');
      const deferred = entry.resultSummary?.academicStatus === 'compartment';
      entry.resultSummary = marks;
      entry.remarks = remarks.trim();
      if (decision === 'graduated' || decision === 'withdrawn') {
        await finalizeExit(student, entry, decision, req.user._id, note, tx);
      } else if (decision === 'compartment') {
        // The review remains on the active roster until a final decision.
        if (deferred) reject(409, 'This student is already awaiting review.');
        entry.resultSummary.academicStatus = 'compartment';
        student.profileTimeline.unshift({ type: 'academic', title: 'Compartment review', createdBy: req.user._id, note });
        await entry.save({ session: tx });
        await student.save({ session: tx });
      } else {
        const schoolClass = decision === 'detained' ? cls.id : id(item.targetClassId || toClassId);
        const section = item.targetSectionId ? id(item.targetSectionId) : null;
        const target = await SchoolClass.findOne({ _id: schoolClass, franchise, isActive: true }).session(tx);
        if (!target || (decision === 'promoted' && (target.id === cls.id || target.order < cls.order))) {
          reject(400, 'Choose a higher class for promotion or retain the student in the same class.');
        }
        const placement = { academicSession: next._id, schoolClass, section, rollNumber: rollNumber.trim() || null };
        await validatePlacement(campus, placement, tx, student);
        entry.status = decision;
        entry.promotedTo = { ...placement, promotedAt: new Date() };
        await entry.save({ session: tx });
        Object.assign(student, placement, { session: next.sessionName });
        student.profileTimeline.unshift({ type: 'academic', title: decision === 'promoted' ? 'Promoted' : 'Class repeated',
          createdBy: req.user._id, note: note + ' → ' + next.sessionName + ' · ' + target.name });
        await saveEnrollment(student, req.user._id, tx, { continuing: true });
        Object.assign(detail, { toClass: schoolClass, toSection: section, toRollNumber: placement.rollNumber });
      }
      counts[decision + 'Count']++;
      details.push(detail);
    }
    const targets = [...new Set(details.map(d => d.toClass).filter(Boolean))];
    batch = await new Batch({ franchise, batchNumber: 'PRM-' + new mongoose.Types.ObjectId(), previousSession: previous._id,
      nextSession: next._id, fromClass: cls._id, toClass: targets.length === 1 ? targets[0] : undefined,
      promotedBy: req.user._id, totalStudents: details.length, ...counts, details }).save({ session: tx });
  });
  return { data: batch, message: 'Decisions saved.' };
});

async function outstanding(franchise, academicSession, tx) {
  const filter = { franchise, academicSession, status: { $in: unresolved } };
  const entries = await Enrollment.find(filter).select('student status').session(tx).lean();
  const profiles = await Student.find(filter).select('status').session(tx).lean();
  const states = new Map(entries.map(row => [String(row.student), row.status]));
  for (const student of profiles) states.set(String(student._id), student.status);
  return { remaining: states.size, paused: [...states.values()].filter(status => status !== 'active').length };
}

exports.getRolloverStatus = endpoint(async (req, franchise) => {
  const { previous } = await years(franchise, req.query, null);
  return { data: await outstanding(franchise, previous.id, null) };
});

exports.closeYear = endpoint(async (req, franchise) => {
  let data;
  await mongoose.connection.transaction(async tx => {
    const campus = await lockCampus(franchise, tx);
    const { previous, next } = await years(franchise, req.body, tx);
    if (![previous.id, next.id].includes(String(campus.academicSession)) || !(previous.isCurrent || next.isCurrent)) {
      reject(409, 'Check the current academic year before closing this year.');
    }
    const { remaining } = await outstanding(franchise, previous.id, tx);
    if (remaining) reject(409, 'Resolve ' + remaining + ' remaining enrollment(s) before closing the year.');
    Object.assign(previous, { status: 'completed', isCurrent: false, closedAt: new Date(), closedBy: req.user._id, rolledInto: next._id });
    await previous.save({ session: tx });
    Object.assign(next, { status: 'active', isCurrent: true });
    await next.save({ session: tx });
    await Campus.updateOne({ _id: franchise }, { $set: { academicSession: next._id } }, { session: tx });
    data = { previous, next };
  });
  return { data, message: 'Academic year closed.' };
});

exports.getPromotionHistory = endpoint(async (req, franchise) => {
  const filter = { franchise };
  if (req.query.sessionId) filter.previousSession = id(req.query.sessionId);
  if (req.query.classId) filter.fromClass = id(req.query.classId);
  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const limit = Math.max(1, Math.min(50, parseInt(req.query.limit, 10) || 10));
  const total = await Batch.countDocuments(filter);
  const data = await Batch.find(filter).sort({ createdAt: -1, _id: -1 }).skip((page - 1) * limit).limit(limit)
    .populate('previousSession nextSession', 'sessionName', null, { franchise })
    .populate('fromClass toClass details.toClass details.fromSection details.toSection', 'name', null, { franchise })
    .populate('promotedBy', 'name').lean();
  return { data, page, total, limit };
});
