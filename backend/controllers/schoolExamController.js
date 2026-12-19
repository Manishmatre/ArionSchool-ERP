const ExamSeatingPlan = require('../models/ExamSeatingPlan');
const mongoose = require('mongoose');
const Exam = require('../models/SchoolExam');
const Mark = require('../models/StudentMark');
const Student = require('../models/Student');
const Year = require('../models/AcademicSession');
const Grade = require('../models/SchoolClass');
const Section = require('../models/Section');
const Subject = require('../models/Subject');
const Attendance = require('../models/Attendance');
const Enrollment = require('../models/StudentEnrollment');
const { getRequestCampusId, canAccessSchoolClass, canAccessStudentRecord } = require('../utils/tenantAccess');
const { lockCampus, reject, enrollmentError } = require('../services/schoolEnrollment');

const action = fn => async (req, res, next) => {
  try {
    const { status = 200, ...result } = await fn(req, getRequestCampusId(req));
    res.status(status).json({ success: true, ...result });
  } catch (error) { enrollmentError(error, res, next); }
};
const manager = ['super_admin', 'school_admin', 'franchise_admin', 'school_owner', 'principal', 'vice_principal'];
const isTeacher = user => ['teacher', 'class_teacher'].includes(user.role);
const closed = year => ['archived', 'completed'].includes(year?.status);
const scope = franchise => franchise ? { franchise } : {};
const hasClass = (list, id) => !list?.length || list.some(c => String(c) === String(id));

async function loadExam(franchise, id, tx = null) {
  if (!mongoose.isObjectIdOrHexString(id)) reject(400, 'Choose an exam.');
  const exam = await Exam.findOne({ ...scope(franchise), _id: id }).session(tx);
  if (!exam) reject(404, 'Exam not found.');
  return exam;
}

async function openYear(franchise, id, tx) {
  const year = await Year.findOne({ _id: id, franchise }).session(tx);
  if (!year || closed(year)) reject(400, 'Select an open academic year at this school.');
  return year;
}

exports.getExams = action(async (req, franchise) => {
  const filter = scope(franchise);
  if (req.query.academicSession) filter.academicSession = req.query.academicSession;
  if (req.query.status) filter.status = req.query.status;
  if (!manager.includes(req.user.role) && !isTeacher(req.user)) filter.status = 'published';
  const data = await Exam.find(filter).populate('academicSession', 'sessionName isCurrent status')
    .populate('schoolClasses', 'name code order').sort('-startDate -_id');
  return { data, count: data.length };
});

exports.createExam = action(async (req, franchise) => {
  const { academicSession, title, name = title, examType, startDate, endDate, schoolClasses = [],
    gradingScale = 'cbse_9_point' } = req.body;
  if (typeof name !== 'string' || !name.trim() || name.length > 120 ||
      !Array.isArray(schoolClasses) || !schoolClasses.every(c => mongoose.isObjectIdOrHexString(c))) reject(400, 'Check the exam name and classes.');
  if (![startDate, endDate].every(d => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d) &&
    Number.isFinite(+new Date(d)) && new Date(d).toISOString().slice(0, 10) === d)) reject(400, 'Enter valid dates.');
  if (!['percentage_standard', 'cbse_9_point'].includes(gradingScale)) reject(400, 'Choose percentage or CBSE grading.');
  const campusId = franchise || (await Year.findById(academicSession).select('franchise'))?.franchise;
  let data;
  await mongoose.connection.transaction(async tx => {
    const campus = await lockCampus(campusId, tx);
    const year = await openYear(campus._id, academicSession || campus.academicSession, tx);
    if (startDate > endDate || new Date(startDate) < year.startDate || new Date(endDate) > year.endDate) {
      reject(400, 'Exam dates must be in order and within the academic year.');
    }
    if (schoolClasses.length && await Grade.countDocuments({ _id: { $in: schoolClasses }, franchise: campus._id, isActive: true })
      .session(tx) !== schoolClasses.length) reject(400, 'Select active classes at this school.');
    const key = { franchise: campus._id, academicSession: year._id, name: name.trim() };
    if (await Exam.exists(key).collation({ locale: 'en', strength: 2 }).session(tx)) reject(409, 'An exam already uses this name in this year.');
    data = await new Exam({ ...key, examType, startDate, endDate, schoolClasses, gradingScale, status: 'scheduled' }).save({ session: tx });
  });
  return { data, status: 201 };
});

async function sheet(req, exam, params, tx) {
  const { schoolClassId, sectionId, subjectId } = params;
  const { franchise } = exam;
  if (![schoolClassId, subjectId, ...(sectionId ? [sectionId] : [])].every(c => mongoose.isObjectIdOrHexString(c))) {
    reject(400, 'Choose the class, section and subject.');
  }
  const grade = await Grade.findOne({ franchise, _id: schoolClassId, isActive: true }).session(tx);
  if (!grade || !hasClass(exam.schoolClasses, grade.id)) reject(400, 'Choose a class for this exam.');
  const sectionFilter = { franchise, schoolClass: grade._id, isActive: true };
  if (sectionId ? !await Section.exists({ ...sectionFilter, _id: sectionId }).session(tx) :
    await Section.exists(sectionFilter).session(tx)) reject(400, 'Choose the class section.');
  if (!await canAccessSchoolClass(req, grade, sectionId, { academicSession: exam.academicSession, subject: subjectId })) reject(403, 'Class access required.');
  const subject = await Subject.findOne({ franchise, _id: subjectId, isActive: true }).session(tx);
  if (!subject || !hasClass(subject.schoolClasses, grade.id)) reject(400, 'Choose a subject assigned to this class.');
  const placement = { franchise, schoolClass: grade._id, section: sectionId || null, academicSession: exam.academicSession };
  const filter = { franchise, schoolClass: grade._id, section: sectionId || null, exam: exam._id, subject: subject._id };
  return { placement, filter, subject };
}

exports.getMarks = action(async (req, franchise) => {
  const exam = await loadExam(franchise, req.query.examId);
  const { filter, placement } = await sheet(req, exam, req.query, null);
  const data = await Mark.find(filter).populate('student', 'personalInfo.firstName personalInfo.lastName studentId admissionNumber')
    .populate('subject', 'name code').lean();
  const entries = await Enrollment.find({ ...placement, ...(exam.status === 'published'
    ? { student: { $in: data.map(d => d.student?._id).filter(Boolean) } } : { status: 'active' }) })
    .populate({ path: 'student', match: { franchise: exam.franchise }, select: 'personalInfo.firstName personalInfo.lastName studentId' })
    .sort('rollNumber').lean();
  const roster = entries.filter(e => e.student).map(e => ({ ...e.student, rollNumber: e.rollNumber }));
  return { data, count: data.length, roster, version: exam.updatedAt };
});

function checkVersion(exam, version) {
  if (version && version !== exam.updatedAt.toISOString()) reject(409, 'The exam has changed. Reload before saving.');
}

function score(value, max) {
  if (!['number', 'string'].includes(typeof value) || !String(value).trim() ||
      !Number.isFinite(Number(value)) || value < 0 || value > max) reject(400, 'Enter a mark within the allowed range or select absent.');
  return Number(value);
}

exports.saveBulkMarks = action(async (req, franchise) => {
  const { examId, marksData, version } = req.body;
  if (!Array.isArray(marksData) || !marksData.length || marksData.length > 500) reject(400, 'Supply 1–500 marks.');
  const ids = marksData.map(item => item?.studentId);
  if (!ids.every(c => mongoose.isObjectIdOrHexString(c)) || new Set(ids.map(String)).size !== ids.length) reject(400, 'Each student must appear once.');
  const initial = await loadExam(franchise, examId);
  let updated;
  await mongoose.connection.transaction(async tx => {
    await lockCampus(initial.franchise, tx);
    const exam = await loadExam(initial.franchise, examId, tx);
    if (exam.status === 'published') reject(409, 'Published grades are locked.');
    checkVersion(exam, version);
    await openYear(exam.franchise, exam.academicSession, tx);
    const { filter, placement, subject } = await sheet(req, exam, req.body, tx);
    const query = { ...placement, status: 'active' };
    const expected = await Enrollment.find({ ...query, student: { $in: ids } }).select('student').session(tx);
    if (expected.length !== ids.length || await Student.countDocuments({ ...query, _id: { $in: ids } }).session(tx) !== ids.length) {
      reject(409, 'Students must be active in the selected class, section and academic year.');
    }
    const maximum = subject.maxMarks;
    if (!(maximum > 0) || subject.passMarks < 0 || subject.passMarks > maximum) reject(400, 'Check subject marks settings.');
    for (const item of marksData) {
      const key = { ...filter, student: item.studentId };
      const row = await Mark.findOne(key).session(tx) || new Mark(key);
      if (item.isAbsent != null && typeof item.isAbsent !== 'boolean') reject(400, 'Choose present or absent.');
      const absent = item.isAbsent === true;
      const split = item.theoryMarks != null || item.practicalMarks != null;
      const maxTheory = split ? score(item.maxTheoryMarks, maximum) : maximum;
      const theory = absent ? 0 : score(split ? item.theoryMarks : item.marksObtained, maxTheory);
      const practical = absent || !split || maxTheory === maximum ? 0 : score(item.practicalMarks, maximum - maxTheory);
      if (split && maxTheory === maximum && Number(item.practicalMarks || 0) !== 0) reject(400, 'Check the practical mark.');
      if (typeof (item.remarks ?? '') !== 'string' || (item.remarks || '').length > 500) reject(400, 'Check the teacher remarks.');
      Object.assign(row, { marksObtained: theory + practical, maxMarks: maximum, passMarks: subject.passMarks,
        theoryMarks: theory, practicalMarks: practical, maxTheoryMarks: maxTheory, isAbsent: absent,
        remarks: item.remarks?.trim() || '', enteredBy: req.user._id, gradingScale: exam.gradingScale });
      await row.save({ session: tx });
    }
    exam.status = 'ongoing';
    exam.markModified('status');
    await exam.save({ session: tx });
    updated = exam.updatedAt;
  });
  return { count: ids.length, version: updated };
});

exports.publish = action(async (req, franchise) => {
  const initial = await loadExam(franchise, req.params.id);
  let data;
  await mongoose.connection.transaction(async tx => {
    await lockCampus(initial.franchise, tx);
    const exam = await loadExam(initial.franchise, initial.id, tx);
    checkVersion(exam, req.body.version);
    if (exam.status === 'published') reject(409, 'Results already published.');
    await openYear(exam.franchise, exam.academicSession, tx);
    const groups = await Mark.aggregate([
      { $match: { exam: exam._id, franchise: exam.franchise } },
      { $group: { _id: { schoolClass: '$schoolClass', section: '$section', subject: '$subject' }, students: { $addToSet: '$student' } } }
    ]).session(tx);
    if (!groups.length) reject(409, 'Enter marks before publishing.');
    for (const group of groups) {
      const { schoolClass, section } = group._id;
      const remaining = await Enrollment.exists({ franchise: exam.franchise, academicSession: exam.academicSession, schoolClass,
        section: section || null, status: 'active', student: { $nin: group.students } }).session(tx);
      if (remaining) reject(409, 'Some students have no marks. Finish every started section and subject first.');
    }
    Object.assign(exam, { status: 'published', publishedBy: req.user._id, publishedAt: new Date() });
    data = await exam.save({ session: tx });
  });
  return { data };
});

exports.getStudentReportCard = action(async (req, franchise) => {
  const { studentId, examId } = req.params;
  const exam = await loadExam(franchise, examId);
  const filter = { student: studentId, franchise: exam.franchise };
  const student = await Student.findOne({ _id: studentId, franchise: exam.franchise }).populate('franchise', 'name');
  if (!student || !canAccessStudentRecord(req.user, student)) reject(404, 'Student not found.');
  const enrollment = await Enrollment.findOne({ ...filter, academicSession: exam.academicSession })
    .populate('schoolClass', 'name franchise classTeacher').populate('section', 'name').populate('academicSession', 'sessionName');
  if (!enrollment?.schoolClass) reject(404, 'No enrollment for this exam year.');
  if (isTeacher(req.user) && !await canAccessSchoolClass(req, enrollment.schoolClass, enrollment.section?.id, { academicSession: exam.academicSession })) reject(403, 'Class access required.');
  if (exam.status !== 'published' && !manager.includes(req.user.role) && !isTeacher(req.user)) reject(403, 'Results not published.');
  const marks = await Mark.find({ ...filter, exam: exam._id, schoolClass: enrollment.schoolClass._id })
    .populate({ path: 'subject', select: 'name code', match: { franchise: exam.franchise } }).sort('subject').lean();
  if (!marks.length) reject(404, 'No results recorded for this exam.');
  const totalObtained = marks.reduce((sum, m) => sum + m.marksObtained, 0);
  const totalMax = marks.reduce((sum, m) => sum + m.maxMarks, 0);
  const overallPercentage = Math.round(totalObtained * 1000 / totalMax) / 10;
  const attendance = await Attendance.find({ ...filter, academicSession: exam.academicSession, schoolClass: enrollment.schoolClass._id })
    .select('status').lean();
  const present = attendance.reduce((n, a) => n + (a.status === 'half_day' ? 0.5 : Number(['present', 'late'].includes(a.status))), 0);
  const info = student.personalInfo;
  const fullName = [info.firstName, info.lastName].filter(Boolean).join(' ');
  return { data: {
    student: { fullName, studentId: student.studentId, admissionNumber: student.admissionNumber, rollNumber: enrollment.rollNumber,
      schoolClass: enrollment.schoolClass.name, section: enrollment.section?.name, fatherName: info.fatherName,
      motherName: info.motherName, dob: info.dateOfBirth, school: student.franchise.name },
    exam: { name: exam.name, examType: exam.examType, gradingScale: exam.gradingScale, status: exam.status,
      academicSession: enrollment.academicSession },
    marks: marks.map(m => ({ ...m, subjectName: m.subject?.name, subjectCode: m.subject?.code })),
    summary: { totalMax, totalObtained, overallPercentage,
      overallGrade: exam.gradingScale === 'cbse_9_point' ? Mark.gradeFor(overallPercentage) : overallPercentage + '%',
      resultStatus: marks.every(m => m.isPassed) ? 'PASSED' : 'NEEDS IMPROVEMENT',
      attendancePercentage: attendance.length ? Math.round(present * 100 / attendance.length) + '%' : 'Not recorded',
      teacherRemarks: marks.filter(m => m.remarks).map(m => m.subject?.name + ' — ' + m.remarks).join(' · ') }
  } };
});

// ==========================================
// 4. SMART EXAM SEATING PLAN
// ==========================================

exports.generateSeatingPlan = async (req, res, next) => {
  try {
    const assigned = getRequestCampusId(req);
    const { examId, date, session, roomName, rows, cols, classIds, invigilatorId } = req.body;

    const numRows = Number(rows || 5);
    const numCols = Number(cols || 6);
    const totalSeats = numRows * numCols;
    if (![numRows, numCols].every(n => Number.isInteger(n) && n > 0 && n <= 100) ||
        !Array.isArray(classIds) || !classIds.length || new Set(classIds).size !== classIds.length) {
      reject(400, 'Choose classes and enter valid seating dimensions.');
    }
    const exam = await loadExam(assigned, examId);
    const franchiseId = exam.franchise;
    if (invigilatorId && !await require('../models/Staff').exists({ _id: invigilatorId, franchise: franchiseId })) {
      reject(400, 'Select an invigilator from this school.');
    }

    // Fetch students from requested classes
    const studentsByClass = [];
    for (const clsId of classIds || []) {
      if (!hasClass(exam.schoolClasses, clsId) || !await Grade.exists({ _id: clsId, franchise: franchiseId, isActive: true })) {
        reject(400, 'Select a class for this exam.');
      }
      const studs = await Student.find({ franchise: franchiseId, academicSession: exam.academicSession, schoolClass: clsId, status: 'active' })
        .sort({ rollNumber: 1 });
      studentsByClass.push(studs);
    }

    // Interleave students from different classes (Checkerboard seating to eliminate cheating)
    const allocations = [];
    const count = studentsByClass.reduce((n, list) => n + list.length, 0);
    if (!count || count > totalSeats) reject(400, 'Select enrolled classes and provide enough seats for all students.');
    let classToggle = 0;

    for (let r = 1; r <= numRows; r++) {
      for (let c = 1; c <= numCols; c++) {
        if (allocations.length === count) break;
        while (!studentsByClass[classToggle % studentsByClass.length].length) classToggle++;
        const targetClassList = studentsByClass[classToggle % studentsByClass.length];
        const student = targetClassList && targetClassList.length > 0 ? targetClassList.shift() : null;

        if (student) {
          allocations.push({
            student: student._id,
            seatNumber: `R${r}-C${c}`,
            row: r,
            col: c,
            schoolClass: student.schoolClass
          });
        }
        classToggle++;
      }
    }

    const plan = await ExamSeatingPlan.create({
      exam: examId,
      date: date || new Date(),
      session: session || 'morning',
      roomName,
      capacity: totalSeats,
      rows: numRows,
      cols: numCols,
      franchise: franchiseId,
      allocations,
      invigilator: invigilatorId
    });

    const populated = await ExamSeatingPlan.findById(plan._id)
      .populate('allocations.student', 'personalInfo.firstName personalInfo.lastName studentId rollNumber')
      .populate('allocations.schoolClass', 'name code')
      .populate('invigilator', 'personalInfo.firstName personalInfo.lastName');

    res.status(201).json({
      success: true,
      message: `Seating plan generated for ${allocations.length} students with alternating anti-cheat layout`,
      data: populated
    });
  } catch (error) {
    enrollmentError(error, res, next);
  }
};
