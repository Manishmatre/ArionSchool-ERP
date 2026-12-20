const Homework = require('../models/Homework');
const Submission = require('../models/HomeworkSubmission');
const Staff = require('../models/Staff');
const { family, teacher, admin, check, id, campus, day, handler, children, staffId, groups } = require('../utils/schoolDesk');

async function instructor(req) {
  if (teacher(req.user.role)) return staffId(req);
  check(admin(req.user.role), 'Teaching or school administration access required.', 403);
  return null;
}
async function owned(req, key) {
  const staff = await instructor(req);
  const row = await Homework.findOne({ franchise: campus(req), _id: id(key), ...(staff && { teacher: staff }) });
  check(row, 'Assignment not found.', 404);
  return row;
}
const details = query => query.populate('schoolClass', 'name code').populate('section', 'name')
  .populate('subject', 'name code').populate('teacher', 'personalInfo.firstName personalInfo.lastName staffId');

exports.getGroups = handler(async (req, res) => {
  const data = await groups(req, await instructor(req));
  res.json({ success: true, data });
});

exports.getHomework = handler(async (req, res) => {
  const query = { franchise: campus(req) };
  for (const key of ['schoolClass', 'section', 'teacher', 'subject']) {
    if (req.query[key]) query[key] = id(req.query[key]);
  }
  let students;
  if (family(req.user.role)) {
    students = await children(req, req.query.student);
    query.$or = students.filter(s => s.schoolClass && s.section).map(({ schoolClass, section }) => ({ schoolClass, section }));
    if (!query.$or.length) return res.json({ success: true, count: 0, data: [] });
  } else {
    const staff = await instructor(req);
    if (staff) query.teacher = staff;
  }
  const data = await details(Homework.find(query)).sort({ assignedDate: -1, _id: -1 }).lean();
  if (students?.length === 1) {
    const submissions = await Submission.find({ franchise: query.franchise, student: students[0]._id,
      homework: { $in: data.map(row => row._id) } }).lean();
    const byAssignment = new Map(submissions.map(row => [String(row.homework), row]));
    for (const row of data) row.mySubmission = byAssignment.get(String(row._id)) || null;
  }
  res.json({ success: true, count: data.length, data });
});

exports.createHomework = handler(async (req, res) => {
  const { title, description, schoolClass, section, subject, dueDate, assignedDate, attachments } = req.body;
  const franchise = campus(req);
  const author = await instructor(req);
  const owner = author || id(req.body.teacher);
  check(!author || !req.body.teacher || author.equals(req.body.teacher), 'Cannot publish as another teacher.', 403);
  check(await Staff.exists({ franchise, _id: owner }), 'Teacher not found.', 404);
  const allowed = await groups(req, author);
  check(allowed.some(g => g.schoolClass.equals(schoolClass) && g.section.equals(section)
    && g.subjects.some(s => s._id.equals(subject))), 'Select an assigned class, section and subject.', 403);
  const maxMarks = Number(req.body.maxMarks ?? 10);
  check(typeof title === 'string' && title.trim() && title.length <= 200, 'Enter an assignment title (up to 200 characters).');
  check(Number.isFinite(maxMarks) && maxMarks > 0 && maxMarks <= 10000, 'Enter valid maximum marks.');
  const start = assignedDate ? day(assignedDate) : new Date();
  const due = day(dueDate);
  check(dueDate >= start.toISOString().slice(0, 10), 'Due date precedes the assignment.');
  const row = await Homework.create({ franchise, title, description, schoolClass, section, subject,
    teacher: owner, assignedDate: start, dueDate: due, maxMarks, attachments });
  res.status(201).json({ success: true, data: await details(Homework.findById(row._id)) });
});

exports.deleteHomework = handler(async (req, res) => {
  const row = await owned(req, req.params.id);
  await Homework.db.transaction(async session => {
    const key = { franchise: row.franchise, homework: row._id };
    check(!await Submission.exists(key).session(session), 'Submitted work must be retained.', 409);
    await Homework.deleteOne({ _id: row._id, franchise: row.franchise }, { session });
  });
  res.json({ success: true, message: 'Assignment removed.' });
});

exports.getSubmissions = handler(async (req, res) => {
  const row = await owned(req, req.params.homeworkId);
  const data = await Submission.find({ homework: row._id, franchise: row.franchise })
    .populate('student', 'personalInfo.firstName personalInfo.lastName studentId rollNumber')
    .populate('evaluatedBy', 'name email').sort({ submittedAt: -1 });
  res.json({ success: true, count: data.length, data });
});

exports.submitHomework = handler(async (req, res) => {
  check(req.user.role === 'student', 'Only students can submit their own work.', 403);
  const { homeworkId, studentId, studentNotes, attachments = [] } = req.body;
  const [student] = await children(req, studentId);
  check(student?.schoolClass && student.section, 'Student placement required.', 403);
  check((typeof studentNotes === 'string' && studentNotes.trim()) ||
    (Array.isArray(attachments) && attachments.some(a => a?.url)), 'Enter an answer or attach your work.');
  const franchise = campus(req);
  const key = { homework: id(homeworkId), student: student._id, franchise };
  const data = await Homework.db.transaction(async session => {
    // Contend on the assignment with concurrent withdrawal so no orphaned answer can be saved.
    const found = await Homework.updateOne({ franchise, _id: key.homework, schoolClass: student.schoolClass,
      section: student.section }, { $inc: { __v: 1 } }, { session, timestamps: false });
    check(found.matchedCount, 'Assignment not found.', 404);
    const record = await Submission.findOne(key).session(session) || new Submission(key);
    check(record.isNew || record.status === 'resubmit_required', 'This answer has already been submitted.', 409);
    Object.assign(record, { studentNotes, attachments, submittedAt: new Date(), status: 'submitted',
      marksObtained: undefined, teacherFeedback: undefined, evaluatedBy: undefined, evaluatedAt: undefined });
    return record.save({ session });
  });
  res.json({ success: true, data });
});

exports.evaluateSubmission = handler(async (req, res) => {
  const { marksObtained, teacherFeedback, status = 'evaluated' } = req.body;
  const key = { _id: id(req.params.id), franchise: campus(req) };
  const submission = await Submission.findOne(key);
  check(submission, 'Submission not found.', 404);
  const assignment = await owned(req, submission.homework);
  check(['evaluated', 'resubmit_required'].includes(status), 'Invalid review decision.');
  const graded = status === 'evaluated';
  const marks = Number(marksObtained);
  if (graded) check(['string', 'number'].includes(typeof marksObtained) && String(marksObtained).trim()
    && Number.isFinite(marks) && marks >= 0 && marks <= assignment.maxMarks, 'Marks must be within the assignment range.');
  else check(typeof teacherFeedback === 'string' && teacherFeedback.trim(), 'Explain the requested revision.');
  const data = await Submission.findOneAndUpdate({ ...key, status: 'submitted' }, {
    $set: { status, teacherFeedback: teacherFeedback || '', evaluatedBy: req.user._id, evaluatedAt: new Date(),
      ...(graded && { marksObtained: marks }) }, ...(!graded && { $unset: { marksObtained: 1 } })
  }, { new: true, runValidators: true });
  check(data, 'Submission already reviewed.', 409);
  res.json({ success: true, data });
});
