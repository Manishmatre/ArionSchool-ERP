const Leave = require('../models/LeaveApplication');
const Student = require('../models/Student');
const Staff = require('../models/Staff');
const Attendance = require('../models/Attendance');
const StaffAttendance = require('../models/StaffAttendance');
const { family, admin, check, id, campus, day, handler, children, staffId } = require('../utils/schoolDesk');

const reviewer = role => admin(role) || role === 'hr_manager';
const dates = (start, n) => Array.from({ length: n }, (_, i) => new Date(+start + i * 86400000));

// A single sparse index also supports older rows and the full backup/restore format.
function reservations(scope, range) {
  return range.map(date => [scope.franchise, scope.applicantType, scope[scope.applicantType],
    date.toISOString().slice(0, 10)].join('/'));
}

exports.getLeaves = handler(async (req, res) => {
  const query = { franchise: campus(req) };
  const { status, applicantType, student, staff } = req.query;
  if (status) {
    check(['approved', 'pending', 'rejected'].includes(status), 'Unknown leave status.');
    query.status = status;
  }
  if (applicantType) query.applicantType = String(applicantType);
  if (family(req.user.role)) {
    query.applicantType = 'student';
    query.student = { $in: (await children(req, student)).map(row => row._id) };
  } else if (!reviewer(req.user.role)) {
    query.applicantType = 'staff';
    query.staff = await staffId(req);
  } else {
    if (student) query.student = id(student);
    if (staff) query.staff = id(staff);
  }
  const data = await Leave.find(query)
    .populate('student', 'personalInfo.firstName personalInfo.lastName studentId rollNumber')
    .populate('staff', 'personalInfo.firstName personalInfo.lastName staffId')
    .populate('reviewedBy', 'name').sort({ createdAt: -1 });
  res.json({ success: true, count: data.length, data });
});

exports.applyLeave = handler(async (req, res) => {
  const franchise = campus(req);
  const { applicantType = 'staff', leaveType, reason, attachments } = req.body;
  check(['student', 'staff'].includes(applicantType), 'Select an applicant type.');
  check(Leave.schema.path('leaveType').enumValues.includes(leaveType), 'Select a valid leave type.');
  check(typeof reason === 'string' && reason.trim() && reason.length <= 2000, 'Enter a reason up to 2000 characters.');
  const startDate = day(req.body.startDate);
  const endDate = day(req.body.endDate);
  const totalDays = 1 + (endDate - startDate) / 86400000;
  check(totalDays >= 1 && totalDays <= 366, 'Choose an ordered date range of up to 366 days.');
  let applicant = req.body[applicantType + 'Id'];
  if (reviewer(req.user.role)) {
    const Model = applicantType === 'student' ? Student : Staff;
    check(await Model.exists({ _id: id(applicant), franchise }), 'Applicant not found.', 404);
  } else if (family(req.user.role)) {
    check(applicantType === 'student', 'Student leave only.', 403);
    const records = await children(req, applicant);
    check(records.length === 1, 'Select a linked student.');
    applicant = records[0]._id;
  } else {
    const own = await staffId(req);
    check(applicantType === 'staff' && (!applicant || own.equals(applicant)), 'Apply for your own leave only.', 403);
    applicant = own;
  }
  const scope = { franchise, applicantType, [applicantType]: applicant };
  check(!await Leave.exists({ ...scope, status: { $in: ['pending', 'approved'] },
    startDate: { $lte: endDate }, endDate: { $gte: startDate } }), 'Leave already covers these dates.', 409);
  const data = await Leave.create({ ...scope, leaveType, reason, attachments, startDate, endDate, totalDays,
    reservedDays: reservations(scope, dates(startDate, totalDays)) });
  res.status(201).json({ success: true, data });
});

exports.reviewLeave = handler(async (req, res) => {
  const { status, reviewRemarks = '' } = req.body;
  check(reviewer(req.user.role), 'Leave review is restricted.', 403);
  check(['approved', 'rejected'].includes(status), 'Choose approve or reject.');
  check(typeof reviewRemarks === 'string' && reviewRemarks.length <= 2000, 'Review notes are too long.');
  const franchise = campus(req);
  const data = await Leave.db.transaction(async session => {
    const leave = await Leave.findOne({ franchise, _id: id(req.params.id) }).select("+reservedDays").session(session);
    check(leave, 'Application not found.', 404);
    check(leave.status === 'pending', 'Leave has already been reviewed.', 409);
    if (status === 'approved') {
      const student = leave.applicantType === 'student';
      const type = leave.applicantType;
      const person = await (student ? Student : Staff).findOne({ franchise, _id: leave[type] }).session(session);
      check(person, 'Applicant is no longer in this school.', 409);
      check(!person.user?.equals(req.user._id), 'Another reviewer must approve your leave.', 403);
      const count = 1 + Math.round((leave.endDate - leave.startDate) / 86400000);
      check(count > 0 && count <= 366, 'Invalid leave period.');
      const range = dates(leave.startDate, count);
      const Model = student ? Attendance : StaffAttendance;
      const filter = { franchise, [type]: person._id, ...(student && { session: 'full_day' }) };
      const records = await Model.find({ ...filter, date: { $gte: leave.startDate,
        $lt: new Date(+leave.endDate + 86400000) } }).session(session);
      check(records.every(item => ['absent', 'leave'].includes(item.status)),
        'Attendance already recorded. Check the register before approving.', 409);
      const existing = new Map(records.map(row => [row.date.toISOString().slice(0, 10), row]));
      await Model.bulkWrite(range.map(date => {
        const previous = existing.get(date.toISOString().slice(0, 10));
        return { updateOne: { filter: { ...filter, date: previous?.date || date },
          update: { $set: { status: 'leave', markedBy: req.user._id, remarks: 'Approved leave',
            ...(student && { schoolClass: person.schoolClass, section: person.section }) } }, upsert: true } };
      }), { session });
      leave.reservedDays = reservations(leave, range);
    } else {
      leave.reservedDays = undefined;
    }
    Object.assign(leave, { status, reviewedBy: req.user._id, reviewedAt: new Date(), reviewRemarks });
    return leave.save({ session });
  });
  res.json({ success: true, data });
});
