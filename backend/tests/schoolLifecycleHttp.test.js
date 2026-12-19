const test = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const Campus = require('../models/SchoolCampus');
const Student = require('../models/Student');
const Year = require('../models/AcademicSession');
const SchoolClass = require('../models/SchoolClass');
const Section = require('../models/Section');
const Admission = require('../models/Admission');
const Enrollment = require('../models/StudentEnrollment');
const Policy = require('../models/FeePolicy');
const Obligation = require('../models/FeeObligation');
const Enquiry = require('../models/Enquiry');
const Exam = require('../models/SchoolExam');
const Mark = require('../models/StudentMark');
const Batch = require('../models/StudentPromotion');

test('school lifecycle preserves placements, accounts, results and billing across atomic transitions',
  { skip: process.env.ARION_ISOLATED_TEST !== '1', timeout: 60000 }, async t => {
    const db = new URL(process.env.MONGODB_URI);
    assert.equal(db.hostname, '127.0.0.1');
    assert.match(db.pathname, /^\/arion_staging_[a-f0-9]{16}$/);
    await mongoose.connect(db.href);
    t.after(() => mongoose.disconnect());
    const school = async (code, mobile) => Campus.create({
      code, name: code + ' School', owner: { name: 'Admin', email: code + '@example.org', mobile },
      address: { street: 'Test Road', city: 'Test City', state: 'Test State', pincode: '000000' }
    });
    const campus = await school('LCQA', '9451232171');
    const other = await school('LCQB', '9451232172');
    const franchise = campus._id;
    const login = async (role, school) => {
      const actor = await User.create({ role, name: 'Life Admin', email: school.code + role + '@example.org',
        password: 'LocalTest!28465', franchise: school._id });
      return jwt.sign({ id: actor.id }, process.env.JWT_SECRET, { expiresIn: '5m' });
    };
    const admin = await login('school_admin', campus);
    const officer = await login('admission_officer', campus);
    const foreign = await login('school_admin', other);
    const request = async (path, body, status = 200, token = admin, method = body ? 'POST' : 'GET') => {
      const res = await fetch('http://127.0.0.1:' + process.env.PORT + '/api' + path, {
        method, headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
        body: body && JSON.stringify(body)
      });
      const json = await res.json();
      if (status) assert.equal(res.status, status, method + ' ' + path + ' ' + json.message);
      return { ...json, code: res.status };
    };
    const year = await Year.create({ franchise, sessionName: 'Start', startDate: '2026-04-01', endDate: '2027-03-31', isCurrent: true });
    const next = await Year.create({ franchise, sessionName: 'Next', startDate: '2027-04-01', endDate: '2028-03-31', status: 'upcoming' });
    await Campus.updateOne({ _id: franchise }, { academicSession: year.id });
    const grade = await SchoolClass.create({ franchise, name: 'First', code: 'FIRST', order: 1 });
    const upper = await SchoolClass.create({ franchise, name: 'Second', code: 'SECOND', order: 2 });
    const section = await Section.create({ franchise, schoolClass: grade.id, name: 'A', capacity: 6 });
    const dest = await Section.create({ franchise, schoolClass: upper.id, name: 'B', capacity: 1 });
    const outsider = await SchoolClass.create({ franchise: other.id, name: 'Other', code: 'OTHER' });
    const placement = { schoolClass: grade.id, section: section.id, academicSession: year.id };
    for (const [cls, session] of [[grade, year], [upper, next]]) {
      await Policy.create({ franchise, schoolClass: cls.id, academicSession: session.id, scope: 'school_class',
        components: { tuitionFee: 1200, admissionFee: 400 } });
    }
    const leads = '/admissions/enquiries';
    const form = { name: 'First Child', email: 'first-lc@example.org', mobile: '9451232173', city: 'Pune', state: 'MH',
      franchise: other.id, schoolClass: grade.id };
    await request(leads, { ...form, mobile: '1' }, 400);
    await request(leads, { ...form, schoolClass: outsider.id }, 400);
    const lead = (await request(leads, form, 201, officer)).data;
    const path = leads + '/' + lead._id;
    assert.equal(lead.franchise, campus.id);
    await request(leads, form, 409);
    await request(path, form, 404, foreign, 'PUT');
    await request(path, { ...form, status: 'contacted', note: 'Called family' }, 200, officer, 'PUT');
    await request('/enquiries/' + lead._id + '/convert', {}, 404);
    const second = (await request(leads, { ...form, email: 'second-lc@example.org' }, 201)).data;
    assert.equal((await request(leads + '?limit=1&page=2&search=Child')).data[0]._id, lead._id);
    assert.equal((await request(leads + '?status=contacted')).total, 1);
    assert.equal((await request(leads + '?search=%5B')).total, 0);
    const secondPath = leads + '/' + second._id;
    const draft = (await request(secondPath + '/apply', {}, 201)).data;
    await request('/admissions/' + draft._id, null, 200, admin, 'DELETE');
    await request(secondPath, null, 403, officer, 'DELETE');
    await request(secondPath, null, 200, admin, 'DELETE');
    const attempts = await Promise.all([1, 2].map(() => request(path + '/apply', {}, 0, officer)));
    assert.deepEqual(attempts.map(r => r.code).sort(), [201, 409]);
    const application = attempts.find(r => r.code === 201).data;
    await request(path, null, 409, admin, 'DELETE');
    assert.equal((await request('/admissions?search=first-lc')).total, 1);
    await request('/admissions/' + application._id, { status: 'approved' }, 200, officer, 'PUT');
    const admission = (await request('/admissions/' + application._id + '/convert', { ...placement, rollNumber: '1',
      parentEmail: 'parent-lc@example.org', personalInfo: { fatherName: 'Guardian One', fatherMobile: form.mobile } }, 200, officer)).data;
    const child = admission.student._id;
    assert.equal(String((await Enquiry.findById(lead._id)).convertedToStudent), child);
    assert.equal((await Student.findById(child)).guardianInfo.name, 'Guardian One');
    const csv = { ...placement, preview: true, rows: ['Two', 'Three', 'Four', 'Five', 'Six'].map((firstName, i) =>
      ({ firstName, lastName: 'Child', email: firstName.toLowerCase() + '-lc@example.org', rollNumber: String(i + 2) })) };
    const preview = await request('/students/import', csv, 200, officer);
    assert.equal(preview.data.length, 5);
    assert.equal(preview.data[0].temporaryPassword, undefined);
    assert.equal(await Student.countDocuments({ franchise }), 1);
    csv.preview = false;
    await request('/students/import', csv, 400, foreign);
    const fail = await request('/students/import', { ...csv, rows: [csv.rows[0], { ...csv.rows[1], rollNumber: '1' }] }, 409);
    assert.match(fail.message, /Row 3/);
    assert.equal(await User.countDocuments({ email: csv.rows[0].email }), 0);
    assert.equal(await Obligation.countDocuments({ franchise }), 2);
    const imported = (await request('/students/import', csv, 201)).data;
    assert.match(imported[0].admissionNumber, /0002$/);
    await request('/students/import', csv, 409);
    const [two, three, four, five, six] = await Student.find({ franchise, _id: { $ne: child } }).sort('rollNumber');
    const token = (await request('/auth/login', { identifier: imported[0].email, password: imported[0].temporaryPassword })).token;
    const transfer = '/students/' + two.id + '/transfer';
    const exit = { targetSchool: 'New School', reason: 'Relocating', tcNumber: 'TC-LC' };
    await request(transfer, exit, 403, officer);
    await request(transfer, { ...exit, reason: '' }, 400);
    await request(transfer, exit);
    await request(transfer, exit, 409);
    await request('/students/' + three.id + '/transfer', exit, 409);
    assert.equal((await Enrollment.findOne({ student: two.id })).status, 'transferred');
    await request('/students/' + two.id, null, 401, token);
    assert.equal((await request('/students/' + two.id + '/lifecycle')).data.transferHistory.length, 1);
    const exam = async (session, status, marksObtained) => {
      const e = await Exam.create({ name: 'Test', academicSession: session.id, franchise, status,
        startDate: session.startDate, endDate: session.endDate, schoolClasses: [grade.id] });
      await Mark.create({ franchise, student: child, schoolClass: grade.id, section: section.id, exam: e.id,
        subject: new mongoose.Types.ObjectId(), marksObtained, maxMarks: 80 });
    };
    const subject = await require('../models/Subject').create({ name: 'Science', code: 'SCI', franchise, schoolClasses: [grade.id],
      maxMarks: 80, passMarks: 32 });
    const exams = '/school-exams';
    const schedule = { title: 'Spring', academicSession: year.id, examType: 'annual', startDate: '2027-03-01', endDate: '2027-03-10' };
    await request(exams, schedule, 403, officer);
    await request(exams, { ...schedule, endDate: '2028-05-01' }, 400);
    await request(exams, { ...schedule, schoolClasses: [outsider.id] }, 400);
    const spring = (await request(exams, schedule, 201)).data;
    await request(exams, schedule, 409);
    const publish = exams + '/' + spring._id + '/publish';
    const save = exams + '/marks/bulk';
    const selection = { schoolClassId: grade.id, sectionId: section.id, subjectId: subject.id, examId: spring._id };
    const sheet = exams + '/marks?' + new URLSearchParams(selection);
    const card = exams + '/report-card/' + child + '/' + spring._id;
    const childLogin = (await request('/auth/login', { identifier: admission.studentCredentials.username,
      password: admission.studentCredentials.temporaryPassword })).token;
    const teacher = await login('teacher', campus);
    await request(publish, {}, 409);
    await request(sheet, null, 404, foreign);
    await request(sheet, null, 403, teacher);
    await request(sheet, null, 403, childLogin);
    const draftSheet = await request(sheet);
    assert.equal(draftSheet.roster.length, 5);
    const marks = { ...selection, version: draftSheet.version, marksData: [{ studentId: child, marksObtained: 64 }] };
    await request(save, marks, 403, teacher);
    await request(save, marks, 404, foreign);
    await request(save, { ...marks, marksData: [...marks.marksData, { studentId: two.id, marksObtained: 45 }] }, 409);
    await request(save, { ...marks, marksData: [...marks.marksData, { studentId: three.id, marksObtained: 85 }] }, 400);
    assert.equal(await Mark.countDocuments({ exam: spring._id }), 0);
    const staff = await require('../models/Staff').create({ franchise, user: jwt.verify(teacher, process.env.JWT_SECRET).id,
      staffId: 'LC-TEACHER', personalInfo: { firstName: 'Class', lastName: 'Teacher' },
      contactInfo: { email: 'lc-teacher@example.org', mobile: '9543217890' }, salary: { basicSalary: 30000 },
      employmentDetails: { designation: 'Teacher', joiningDate: year.startDate } });
    const lesson = await require('../models/TimetableEntry').create({ ...placement, academicSession: next.id, franchise,
      teacher: staff.id, subject: subject.id, dayOfWeek: 'Monday', periodNumber: 1, startTime: '09:00', endTime: '10:00' });
    await request(sheet, null, 403, teacher);
    lesson.academicSession = year.id;
    await lesson.save();
    await request(sheet, null, 200, teacher);
    await request(save, { ...marks, subjectId: new mongoose.Types.ObjectId() }, 403, teacher);
    const firstSave = await request(save, marks, 200, teacher);
    await request(save, marks, 409);
    await request(publish, {}, 409);
    await request(card, null, 403, childLogin);
    const completed = await request(save, { ...marks, version: firstSave.version, marksData: [
      { studentId: child, theoryMarks: 50, practicalMarks: 14, maxTheoryMarks: 60, remarks: 'Good' },
      { studentId: three.id, isAbsent: true }, ...[four, five, six].map(s => ({ studentId: s.id, marksObtained: 34 }))] });
    await request(publish, {}, 403, teacher);
    await request(publish, { version: firstSave.version }, 409);
    await request(publish, { version: completed.version });
    await request(publish, {}, 409);
    await request(save, marks, 409);
    await request(card, null, 404, foreign);
    const originalReport = (await request(card, null, 200, childLogin)).data;
    assert.equal(originalReport.summary.attendancePercentage, 'Not recorded');
    assert.equal(originalReport.summary.overallPercentage, 80);
    assert.equal(originalReport.summary.teacherRemarks, 'Science — Good');
    assert.equal(originalReport.marks[0].practicalMarks, 14);
    assert.equal((await request(sheet)).data.length, 5);
    const otherReport = exams + '/report-card/' + three.id + '/' + spring._id;
    await request(otherReport, null, 404, childLogin);
    assert.equal((await request(otherReport)).data.summary.resultStatus, 'NEEDS IMPROVEMENT');
    const seating = { examId: spring._id, classIds: [grade.id], rows: 2, cols: 3, roomName: 'Hall' };
    await request(exams + '/seating-plan', { ...seating, classIds: [outsider.id] }, 400);
    await request(exams + '/seating-plan', { ...seating, rows: 1 }, 400);
    assert.equal((await request(exams + '/seating-plan', seating, 201)).data.allocations.length, 5);
    await exam(year, 'draft', 0);
    await exam(next, 'published', 0);
    const roster = '/promotions/eligible-students?classId=' + grade.id + '&sessionId=';
    await request(roster + year.id, null, 403, officer);
    await request(roster + year.id, null, 400, foreign);
    assert.equal((await request(roster + next.id)).data.length, 0);
    const students = (await request(roster + year.id)).data;
    assert.equal(students.length, 5);
    assert.equal(students[0].resultSummary.percentage, 80);
    assert.equal(students[1].resultSummary.academicStatus, 'fail');
    const pair = { previousSessionId: year.id, nextSessionId: next.id };
    const close = '/promotions/rollover';
    await request(close, pair, 409);
    const processBatch = (promotions, status = 200, params = {}) => request('/promotions/process-batch',
      { ...pair, fromClassId: grade.id, fromSectionId: section.id, ...params, promotions }, status);
    const move = { studentId: child, targetClassId: upper.id, targetSectionId: dest.id, decision: 'promoted', rollNumber: '11' };
    await processBatch([move, move], 400);
    await processBatch([move], 400, { previousSessionId: next.id, nextSessionId: year.id });
    await processBatch([{ ...move, targetClassId: outsider.id }], 400);
    await processBatch([{ ...move, targetSectionId: section.id }], 400);
    await processBatch([move, { ...move, studentId: three.id, rollNumber: '22' }], 400);
    assert.equal(await Batch.countDocuments({ franchise }), 0);
    assert.equal(await Enrollment.countDocuments({ franchise, academicSession: next.id }), 0);
    assert.equal(await Obligation.countDocuments({ franchise, academicSession: next.id }), 0);
    assert.equal(String((await Student.findById(child)).schoolClass), grade.id);
    const defer = { studentId: three.id, decision: 'compartment' };
    await processBatch([defer]);
    await processBatch([defer], 409);
    const repeat = { studentId: three.id, decision: 'detained', targetSectionId: section.id, rollNumber: '1' };
    await processBatch([{ ...repeat, version: students[1].version }], 409);
    const mixed = [move, repeat, { studentId: four.id, decision: 'graduated' }, { studentId: five.id, decision: 'withdrawn' }];
    const race = await Promise.all([processBatch(mixed, 0), processBatch(mixed, 0)]);
    assert.deepEqual(race.map(r => r.code).sort(), [200, 409], race.map(r => r.message).join(' '));
    const saved = race.find(r => r.code === 200).data;
    assert.equal(saved.graduatedCount, 1);
    assert.equal(saved.withdrawnCount, 1);
    const history = await request('/promotions/history?limit=1');
    assert.equal(history.total, 2);
    assert.equal(history.data[0].details[0].toSection.name, dest.name);
    assert.equal((await request('/promotions/history', null, 200, foreign)).total, 0);
    const record = (await request('/students/' + child + '/lifecycle')).data;
    assert.equal(record.student.schoolClass.name, upper.name);
    assert.equal(record.student.session, next.sessionName);
    assert.equal(record.enrollments.length, 2);
    assert.equal(record.enrollments.find(e => e.status === 'promoted').resultSummary.grade, 'B1');
    assert.equal(record.feeObligations.length, 3);
    assert.equal(record.feeObligations.filter(f => f.component === 'admission').length, 1);
    assert.equal((await Student.findById(three.id)).session, next.sessionName);
    assert.equal((await User.findById(four.user)).isActive, false);
    await request('/students/' + five.id, { status: 'active' }, 409, admin, 'PUT');
    await request('/students/' + six.id + '/alumni', { graduationYear: '2027' });
    await request(close, pair, 403, officer);
    await request(close, pair);
    await request(close, pair, 409);
    assert.equal((await Year.findById(year.id)).status, 'completed');
    assert.equal(String((await Campus.findById(franchise)).academicSession), next.id);
    const afterReport = (await request(card, null, 200, childLogin)).data;
    assert.deepEqual(afterReport, originalReport);
    assert.equal(afterReport.student.schoolClass, grade.name);
    assert.equal(afterReport.student.rollNumber, '1');
    assert.equal(await Year.countDocuments({ franchise, isCurrent: true }), 1);
    await request('/academics/sessions/' + year.id, { isCurrent: true }, 409, admin, 'PUT');
    await request('/students/import', { ...csv, rows: [{ ...csv.rows[0], email: 'late-lc@example.org' }] }, 400);
    assert.equal(await User.exists({ email: 'late-lc@example.org' }), null);
  });
