const assert = require('node:assert/strict');
const User = require('../models/User');
const Student = require('../models/Student');
module.exports = async function mobileFixtures(campus, credentials) {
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
  return { franchise, account, faculty, guardian, learner, grade, section, other, subject, staff, pupil, sibling, unrelated, admission, concession };
};
