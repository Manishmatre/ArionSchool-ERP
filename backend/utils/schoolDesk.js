const { isObjectIdOrHexString } = require('mongoose');
const { getRequestCampusId } = require('./tenantAccess');
const Student = require('../models/Student');
const Staff = require('../models/Staff');
const Section = require('../models/Section');
const Subject = require('../models/Subject');
const TimetableEntry = require('../models/TimetableEntry');

const family = role => ['parent', 'student'].includes(role);
const teacher = role => ['teacher', 'class_teacher'].includes(role);
const admin = role => ['school_owner', 'vice_principal', 'school_admin', 'franchise_admin', 'principal', 'super_admin'].includes(role);
function check(condition, message, statusCode = 400) {
  if (!condition) throw Object.assign(new Error(message), { statusCode });
}
function id(value) {
  check(isObjectIdOrHexString(value), 'Invalid school record identifier.');
  return value;
}
function campus(req) {
  const value = getRequestCampusId(req);
  check(value, 'Select a school first.', 403);
  return value;
}
function day(value) {
  const date = new Date(value);
  check(typeof value === 'string' && /^\d{4}-\d\d-\d\d$/.test(value) && Number.isFinite(+date)
    && date.toISOString().startsWith(value), 'Enter a valid date (YYYY-MM-DD).');
  return date;
}
function handler(fn) {
  return (req, res, next) => fn(req, res).catch(error => {
    if (error.code === 11000) return res.status(409).json({ success: false, message: 'Record already exists. Refresh and try again.' });
    if (error.statusCode && error.statusCode < 500) return res.status(error.statusCode).json({ success: false, message: error.message });
    next(error);
  });
}
async function children(req, selected) {
  const { user } = req;
  check(family(user.role), 'Family account required.', 403);
  const filter = user.role === 'student' ? { user: user._id }
    : { $or: [{ parent: user._id }, { _id: { $in: user.linkedStudents || [] } }] };
  if (selected) filter._id = id(selected);
  const rows = await Student.find({ ...filter, franchise: campus(req) }) /* explicit links only */.select('schoolClass section').lean();
  check(!selected || rows.length, 'Student is not linked to this account.', 403);
  return rows;
}
async function staffId(req) {
  const staff = await Staff.findOne({ user: req.user._id, franchise: campus(req) }).select('_id').lean();
  check(staff, 'No linked staff record for this school.', 403);
  return staff._id;
}

// Attendance and homework share the same class, section and subject assignments.
async function groups(req, staff) {
  const franchise = campus(req);
  const [sections, subjects, periods] = await Promise.all([
    Section.find({ franchise, isActive: true }).select('name schoolClass classTeacher')
      .populate({ path: 'schoolClass', select: 'name classTeacher', match: { franchise, isActive: true } }).sort('name').lean(),
    Subject.find({ franchise, isActive: true }).select('name schoolClasses').sort('name').lean(),
    staff ? TimetableEntry.find({ franchise, teacher: staff, isActive: true }).select('schoolClass section subject').lean() : []
  ]);
  return sections.flatMap(section => {
    const cls = section.schoolClass;
    if (!cls) return [];
    const assigned = periods.filter(p => p.section.equals(section._id) && p.schoolClass.equals(cls._id));
    const full = !staff || cls.classTeacher?.equals(staff) || section.classTeacher?.equals(staff);
    if (!full && !assigned.length) return [];
    const allowed = subjects.filter(s => assigned.some(p => p.subject.equals(s._id))
      || (full && (!s.schoolClasses?.length || s.schoolClasses.some(c => c.equals(cls._id)))));
    return [{ schoolClass: cls._id, section: section._id, name: cls.name + ' · ' + section.name,
      subjects: allowed.map(({ _id, name }) => ({ _id, name })) }];
  });
}

module.exports = { family, teacher, admin, check, id, campus, day, handler, children, staffId, groups };
