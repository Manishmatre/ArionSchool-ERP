const SCHOOL_TENANT_ROLES = new Set([
  'school_owner',
  'school_admin',
  'principal',
  'vice_principal',
  'franchise_admin',
  'teacher',
  'class_teacher',
  'accountant',
  'admission_officer',
  'hr_manager',
  'transport_manager',
  'librarian',
  'security_staff',
  'staff'
]);

const isSchoolTenantUser = (user) => Boolean(user && SCHOOL_TENANT_ROLES.has(user.role));
const getSchoolTenantId = (user) => user?.franchise?._id || user?.franchise || null;

const idOf = (value) => String(value?._id || value || '');
const canAccessStudentRecord = (user, student) => {
  if (!user || !student) return false;
  if (user.role === 'super_admin') return true;
  const actor = idOf(user._id || user.id);
  if (!actor) return false;
  if (user.role === 'student') return idOf(student.user) === actor;
  if (user.role === 'parent') {
    const studentId = idOf(student._id || student.id);
    return idOf(student.parent) === actor ||
      (Boolean(studentId) && (user.linkedStudents || []).some((id) => idOf(id) === studentId));
  }
  if (isSchoolTenantUser(user)) {
    const tenantId = idOf(getSchoolTenantId(user));
    return Boolean(tenantId) && idOf(student.franchise) === tenantId;
  }
  return false;
};

const canAccessSchoolClass = async (req, schoolClass, sectionId = '', examScope = null) => {
  if (req.user.role === 'super_admin') return true;
  const campusId = (req.user.franchise?._id || req.user.franchise)?.toString();
  const classCampusId = schoolClass.franchise?.toString();
  if (!campusId || campusId !== classCampusId) return false;

  if (!['teacher', 'class_teacher'].includes(req.user.role)) return true;
  const Staff = require('../models/Staff');
  const TimetableEntry = require('../models/TimetableEntry');
  const staff = await Staff.findOne({ user: req.user._id, franchise: campusId }).select('_id').lean();
  if (!staff) return false;
  if (schoolClass.classTeacher?.toString() === staff._id.toString()) return true;

  if (sectionId && await require('../models/Section').exists({
    _id: sectionId, schoolClass: schoolClass._id, franchise: campusId, classTeacher: staff._id, isActive: true
  })) return true;
  const assignmentQuery = {
    franchise: campusId,
    schoolClass: schoolClass._id,
    teacher: staff._id,
    isActive: true
  };
  if (!sectionId && !examScope) return false;
  if (sectionId) assignmentQuery.section = sectionId;
  if (examScope) {
    assignmentQuery.academicSession = examScope.academicSession;
    if (examScope.subject) assignmentQuery.subject = examScope.subject;
  }
  return Boolean(await TimetableEntry.exists(assignmentQuery));
};

const getRequestCampusId = (req) => {
  const assigned = getSchoolTenantId(req.user);
  if (req.user?.role === 'super_admin') {
    const requested = req.tenantId || req.query?.franchise || req.body?.franchise ||
      req.query?.franchiseId || req.body?.franchiseId || assigned;
    if (requested && !require('mongoose').isObjectIdOrHexString(requested)) {
      throw Object.assign(new Error('Invalid school ID'), { statusCode: 400 });
    }
    return requested || null;
  }
  if (!assigned) throw Object.assign(new Error('School assignment required'), { statusCode: 403 });
  return assigned;
};

module.exports = { getRequestCampusId, canAccessSchoolClass, SCHOOL_TENANT_ROLES, isSchoolTenantUser, getSchoolTenantId, canAccessStudentRecord };
