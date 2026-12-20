const assert = require('node:assert/strict');
const User = require('../models/User');
const Student = require('../models/Student');
const Attendance = require('../models/Attendance');
const Homework = require('../models/Homework');
const Submission = require('../models/HomeworkSubmission');
const Leave = require('../models/LeaveApplication');

module.exports = async function exerciseSchool({ page, host, campus, credentials, calls, errors }) {
  assert.equal(process.env.ARION_ISOLATED_TEST, '1');
  const franchise = campus._id;
  const account = (name, role, other = franchise) => User.create({
    name, email: name.toLowerCase() + '@mobile.example.org', role, franchise: other, password: credentials.password
  });
  const faculty = await account('Faculty', 'teacher');
  const guardian = await account('Guardian', 'parent');
  const learner = await account('Learner', 'student');
  const grade = await require('../models/SchoolClass').create({ franchise, name: 'Year Six', code: 'M6' });
  const section = await require('../models/Section').create({ franchise, schoolClass: grade.id, name: 'Blue' });
  const other = await require('../models/Section').create({ franchise, schoolClass: grade.id, name: 'Green' });
  const subject = await require('../models/Subject').create({ franchise, name: 'Geometry', code: 'GEO', schoolClasses: [grade.id] });
  const staff = await require('../models/Staff').create({ franchise, user: faculty.id, staffId: 'M-F1',
    personalInfo: { firstName: 'Mobile', lastName: 'Faculty' }, contactInfo: { email: faculty.email, mobile: '9000000033' },
    salary: { basicSalary: 18000 }, employmentDetails: { designation: 'Teacher', joiningDate: new Date() } });
  await require('../models/TimetableEntry').create({ franchise, schoolClass: grade.id, section: section.id, teacher: staff.id,
    subject: subject.id, dayOfWeek: 'Monday', periodNumber: 1, startTime: '10:00', endTime: '10:45' });
  const enroll = (name, user, section, parent) => Student.create({
    user, section, franchise, parent, contactInfo: { email: name.toLowerCase() + '@student.example.org' }, studentId: 'M-' + name, enrollmentNumber: 'EN-' + name,
    schoolClass: grade.id, personalInfo: { firstName: name, lastName: 'Child' }
  });
  const pupil = await enroll('First', learner.id, section.id, guardian.id);
  const sibling = await enroll('Second', (await account('Sibling', 'student')).id, other.id, guardian.id);
  const unrelated = await enroll('Third', (await account('Unrelated', 'student')).id, other.id);
  const FeeObligation = require('../models/FeeObligation');
  const charge = new FeeObligation({ franchise, student: pupil.id, component: 'tuition', amountDue: 915, amountPaid: 15 });
  charge.recalculate();
  await charge.save();

  const admission = await require('../models/Admission').create({ franchise, fullName: 'Verified Applicant', center: campus.name, city: 'Test', state: 'Test', schoolClass: grade.id,
    email: 'applicant@example.org', phone: '9222222222', status: 'verified', pipelineStage: 'document_verification' });
  const concession = await require('../models/FeeConcession').create({
    franchise, student: pupil.id, status: 'pending', value: 8, reason: 'Review tuition' });
  const vehicle = await require('../models/Vehicle').create({
    franchise, vehicleNumber: 'REG-QA', busNumber: 'School Bus 6', driverName: 'Driver', driverMobile: '9777777777' });
  const route = await require('../models/TransportRoute').create({ franchise, routeName: 'Test route', vehicle: vehicle.id, monthlyFee: 0 });
  await require('../models/StudentTransportAllocation').create({ franchise, student: pupil.id, route: route.id, stopName: 'Market' });
  const exact = title => page.getByText(title, { exact: true }).first();
  const click = title => exact(title).click();
  const see = title => exact(title).waitFor();
  const enter = (name, value) => page.getByPlaceholder(name, { exact: true }).first().fill(value);
  const tap = label => page.getByRole('button', { name: label, exact: true }).first().click();
  const back = () => tap('Back to workspace');
  const signIn = async user => {
    await page.reload({ waitUntil: 'domcontentloaded' });
    await enter('Student ID, Roll No, Mobile or Email', user?.email || credentials.identifier);
    await enter('Enter your password', credentials.password);
    await click('Sign In');
    await see(user ? user.name : 'School Mobile');
  };
  const request = async (user, path, method = 'GET', body, expected = 200) => {
    if (!user.token) {
      const login = await fetch(host + '/api/auth/login', { method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ identifier: user.email || credentials.identifier, password: credentials.password }) });
      assert.equal(login.status, 200);
      user.token = (await login.json()).token;
    }
    const response = await fetch(host + '/api' + path, { method, headers: { authorization: 'Bearer ' + user.token,
      'content-type': 'application/json' }, body: body && JSON.stringify(body) });
    const result = await response.json();
    assert.equal(response.status, expected, path + ': ' + result.message);
    return result.data;
  };
  const future = new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 10);
  const leave = { applicantType: 'student', studentId: pupil.id, startDate: future, endDate: future, reason: 'Clinic visit', leaveType: 'medical' };
  const run = async (name, action) => {
    console.log('Checking', name);
    try {
      await action();
      assert.deepEqual(errors, []);
      assert.deepEqual(calls.filter(([, status]) => status >= 400), []);
      console.log('Passed', name);
    } catch (error) {
      console.log('Screen:', (await page.locator('body').innerText()).slice(-900));
      await page.screenshot({ path: 'logs/mobile-failure.png' });
      throw error;
    }
  };

  await run('assigned register, publish and withdraw', async () => {
    await signIn(faculty);
    await tap('Class register');
    await see('First Child');
    await page.screenshot({ path: 'logs/register.png' });
    assert.equal(await exact('Second Child').count(), 0);
    await tap('present');
    await tap('Save attendance');
    await see('Attendance saved');
    assert.equal((await Attendance.findOne({ student: pupil.id })).status, 'present');
    await click('Homework');
    await tap('Post homework');
    await enter('Assignment title', 'Withdraw me');
    await tap('Publish homework');
    await see('Withdraw me');
    await tap('Review submissions');
    await tap('Remove assignment');
    await tap('Confirm removal');
    await see('No published assignments.');
    assert.equal(await Homework.countDocuments({ franchise }), 0);
    await tap('Post homework');
    await enter('Assignment title', 'Triangle angles');
    await enter('Instructions', 'Sum the interior angles.');
    await tap('Publish homework');
    await see('Triangle angles');
    assert.equal((await Homework.findOne({ franchise })).teacher.toString(), staff.id);
  });
  const assignment = await Homework.findOne({ franchise });
  await run('student answer and scope checks', async () => {
    await signIn(learner);
    await tap('Homework');
    await see('Triangle angles');
    await enter('Your answer', '90 degrees');
    await tap('Submit answer');
    await see('Submitted');
    const answer = await Submission.findOne({ student: pupil.id });
    assert.equal(answer.studentNotes, '90 degrees');
    await request(learner, '/homework/' + assignment.id + '/submissions', 'GET', null, 403);
    await request(learner, '/homework/submit', 'POST', { homeworkId: assignment.id, studentNotes: 'rewrite' }, 409);
    await request(learner, '/homework/submit', 'POST', { homeworkId: assignment.id, studentId: sibling.id, studentNotes: 'wrong' }, 403);
    await request(faculty, '/homework/submissions/' + answer.id + '/evaluate', 'PUT', { marksObtained: 11 }, 400);
    await request(faculty, '/homework/' + assignment.id, 'DELETE', null, 409);
    await request(faculty, '/homework', 'POST', { schoolClass: grade.id, section: other.id, subject: subject.id }, 403);
    await request(faculty, '/attendance/school-daily?schoolClass=' + grade.id + '&section=' + other.id, 'GET', null, 403);
    await request(guardian, '/homework?student=' + unrelated.id, 'GET', null, 403);
    await request(guardian, '/timetable?student=' + unrelated.id, 'GET', null, 403);
    assert.equal((await request(guardian, '/timetable?student=' + pupil.id)).length, 1);
    assert.equal((await request(guardian, '/timetable?student=' + sibling.id)).length, 0);
  });
  await run('revision, resubmission and grade', async () => {
    await signIn(faculty);
    await tap('Assignments');
    await tap('Review submissions');
    await see('90 degrees');
    await enter('Feedback', 'Check the third angle');
    await tap('Request revision');
    await see('Revision requested');
    await signIn(learner);
    await tap('Homework');
    await see('Check the third angle');
    await enter('Your answer', '180 degrees');
    await tap('Submit revision');
    await see('Submitted');
    await signIn(faculty);
    await tap('Assignments');
    await tap('Review submissions');
    await see('180 degrees');
    await enter('Feedback', 'Correct now');
    await enter('Marks out of 10', '9');
    await tap('Save grade');
    await see('9 / 10 marks');
    await page.screenshot({ path: 'logs/teacher-grade.png' });
    assert.equal(await Submission.countDocuments({ student: pupil.id }), 1);
    assert.equal((await Submission.findOne({ student: pupil.id })).marksObtained, 9);
  });
  await run('family switch, fees, request and conflicts', async () => {
    await signIn(guardian);
    await tap('Second Child');
    await page.getByText(/^M-Second/).waitFor();
    await tap('Homework');
    await see('No assignments for this section.');
    await back();
    await click('Bus Track');
    await see('No active bus assigned.');
    await click('Home');
    await tap('First Child');
    await page.getByText(/^M-First/).waitFor();
    await tap('Fees and receipts');
    await see('Outstanding · ₹900.00');
    await back();
    await click('Bus Track');
    await see('School Bus 6');
    await see('No location has been reported.');
    await click('Home');
    await tap('Timetable');
    await click('Mon');
    await see('Geometry');
    await back();
    await tap('Attendance');
    await see('present · full day');
    await tap('absent');
    await see('No matching records.');
    await tap('all');
    await see('present · full day');
    await back();
    await tap('Homework');
    await see('Correct now');
    assert.equal(await page.getByPlaceholder('Your answer').count(), 0);
    await back();
    await tap('Report cards');
    await see('No Marksheets Issued Yet');
    await back();
    await tap('Certificates');
    await see('No Certificates Issued Yet');
    await back();
    await page.screenshot({ path: 'logs/parent-workspace.png' });
    await tap('Leave requests');
    await enter('From (YYYY-MM-DD)', future);
    await enter('Until (YYYY-MM-DD)', future);
    await enter('Reason', leave.reason);
    await tap('Request leave');
    await see('pending');
    const row = await Leave.findOne({ student: pupil.id });
    assert.ok(row);
    await request(guardian, '/leaves/apply', 'POST', leave, 409);
    await request(guardian, '/leaves/apply', 'POST', { ...leave, startDate: '2026-02-31' }, 400);
    await request(guardian, '/leaves/apply', 'POST', { ...leave, studentId: unrelated.id }, 403);
    await request(guardian, '/leaves/' + row.id + '/review', 'PUT', { status: 'approved' }, 403);
    assert.deepEqual(await request(faculty, '/leaves'), []);
    assert.deepEqual(await request(guardian, '/leaves?student=' + sibling.id), []);
    const secondSchool = await require('../models/SchoolCampus').create({ name: 'Other School', code: 'MOB2',
      owner: { name: 'Office', email: 'other@example.org', mobile: '9000000022' },
      address: { street: 'Street', city: 'Test', state: 'Test', pincode: '000000' } });
    const external = await account('External', 'school_admin', secondSchool.id);
    await request(external, '/leaves/' + row.id + '/review', 'PUT', { status: 'approved' }, 404);
    await request(external, '/workflows/action', 'POST', { moduleType: 'leave', itemId: row.id, action: 'approve' }, 404);
    await request(external, '/homework/' + assignment.id, 'DELETE', null, 404);
  });
  await run('admin review, attendance sync, visitor check-in and release', async () => {
    await signIn();
    await click('School Fee Collections & Dues');
    await see('Collected today');
    await back();
    await click('Approvals');
    await see(leave.reason);
    await enter('Review note', 'Office approved');
    await tap('Approve');
    await tap('Confirm approve');
    await see('No pending requests.');
    const row = await Leave.findOne({ student: pupil.id });
    assert.equal(row.status, 'approved');
    assert.equal((await Attendance.findOne({ student: pupil.id, date: new Date(future) })).status, 'leave');
    await request(credentials, '/leaves/' + row.id + '/review', 'PUT', { status: 'rejected' }, 409);
    await request(faculty, '/attendance/school-daily', 'POST', { schoolClass: grade.id, section: section.id,
      date: future, records: [{ studentId: pupil.id, status: 'present' }] }, 409);
    await tap('Fee concessions');
    await see('Review tuition');
    await tap('Approve');
    await tap('Confirm approve');
    await see('No pending requests.');
    assert.equal((await concession.constructor.findById(concession.id)).status, 'approved');
    await tap('Admissions');
    await see('Verified Applicant');
    await tap('Approve');
    await tap('Confirm approve');
    await see('No pending requests.');
    const application = await admission.constructor.findById(admission.id);
    assert.equal(application.status, 'approved');
    assert.equal(application.pipelineStage, 'fee_payment');
    assert.ok(application.convertedToStudent == null);
    assert.equal(await Student.countDocuments({ franchise }), 3);
    await click('Gate Pass');
    await enter('Visitor name', 'Visiting Guest');
    await enter('Mobile number', '9123456710');
    await enter('Purpose of visit', 'Meeting');
    await tap('Check in');
    await see('Visiting Guest');
    await tap('Check out');
    await tap('Confirm checkout');
    await see('Visitor checked out');
    await tap('Checked out');
    await see('Visiting Guest');
    assert.equal(await require('../models/VisitorPass').countDocuments({ franchise, status: 'checked_out' }), 1);
    await click('Attendance');
    await see('First Child');
  });
  await run('teacher leave and admin rejection', async () => {
    await signIn(faculty);
    await tap('Staff leave');
    await enter('Reason', 'Staff request');
    await tap('Request leave');
    await see('pending');
    await signIn();
    await click('Approvals');
    await see('Staff request');
    await tap('Reject');
    await tap('Confirm reject');
    await see('No pending requests.');
    assert.equal((await Leave.findOne({ staff: staff.id })).status, 'rejected');
    await signIn(learner);
    await tap('Leave requests');
    await see('Office approved');
    await back();
    await tap('Homework');
    await see('Correct now');
    await see('9 / 10 marks');
    await back();
    await tap('School notices');
    await see('No Announcements');
    await back();
    for (const [button, message] of [
      ['Events', 'No Events Found'], ['Online exams', 'No Official Exams Scheduled'],
      ['Practice tests', 'No Enrolled Courses'], ['Online classes', 'No Live Classes Scheduled'],
      ['My reviews', 'You haven’t submitted any reviews yet.']
    ]) {
      await tap(button);
      await see(message);
      await back();
    }
    await click('Classes');
    await see('No Enrolled Courses Found');
    await click('Profile');
    await click('Sign out');
    await see('Sign In');
  });
  await run('simultaneous leave, rejection release, protected attendance and repeat decisions', async () => {
    await Leave.init();
    const date = new Date(Date.now() + 8 * 86400000).toISOString().slice(0, 10);
    const dates = { ...leave, startDate: date, endDate: date };
    const apply = async () => fetch(host + '/api/leaves/apply', {
      method: 'POST', headers: { authorization: 'Bearer ' + guardian.token, 'content-type': 'application/json' },
      body: JSON.stringify(dates)
    });
    const results = await Promise.all([apply(), apply()]);
    assert.deepEqual(results.map(r => r.status).sort(), [201, 409]);
    const saved = (await results.find(r => r.ok).json()).data;
    await request(credentials, '/workflows/action', 'POST', { moduleType: 'leave', itemId: saved._id, action: 'reject' });
    await request(guardian, '/leaves/apply', 'POST', dates, 201);
    const marked = await Attendance.findOne({ student: pupil.id, status: 'present' });
    const present = marked.date.toISOString().slice(0, 10);
    const conflict = await request(guardian, '/leaves/apply', 'POST', { ...leave, startDate: present, endDate: present }, 201);
    await request(credentials, '/leaves/' + conflict._id + '/review', 'PUT', { status: 'approved' }, 409);
    assert.equal((await Leave.findById(conflict._id)).status, 'pending');
    assert.equal((await Attendance.findById(marked.id)).status, 'present');
    await request(credentials, '/workflows/action', 'POST', { moduleType: 'admission', itemId: admission.id, action: 'reject' }, 404);
    await request(credentials, '/workflows/action', 'POST', { moduleType: 'concession', itemId: concession.id, action: 'reject' }, 404);
    await request(guardian, '/transport/live-fleet?student=' + unrelated.id, 'GET', null, 403);
  });
};
