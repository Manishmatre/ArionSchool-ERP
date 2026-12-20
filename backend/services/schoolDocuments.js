const { isObjectIdOrHexString } = require('mongoose');
const Student = require('../models/Student');
const { canAccessStudentRecord, getSchoolTenantId } = require('../utils/tenantAccess');
const { sendStoredFile } = require('../utils/cloudinary');

const missing = res => res.status(404).json({ success: false, message: 'School document not found' });

// Never establish guardianship from a shared phone number or a caller-supplied student ID.
async function familyStudents(req, res) {
  const { user, query } = req;
  if (query.student !== undefined && !isObjectIdOrHexString(query.student)) {
    res.status(400).json({ success: false, message: 'Invalid student selection' });
    return null;
  }
  const filter = user.role === 'parent'
    ? { $or: [{ parent: user._id }, { _id: { $in: user.linkedStudents || [] } }] }
    : { user: user._id };
  if (query.student) filter._id = query.student;
  if (getSchoolTenantId(user)) filter.franchise = getSchoolTenantId(user);
  const students = await Student.find(filter).select('parent user franchise').lean();
  const allowed = students.filter(student => canAccessStudentRecord(user, student));
  if (query.student && !allowed.length) {
    missing(res);
    return null;
  }
  res.set('Cache-Control', 'private, no-store');
  return allowed;
}

function ownedDocuments(students) {
  return { $or: students.map(student => ({
    student: student._id,
    // Older documents may have been created without a separate school field.
    franchise: { $in: [student.franchise, null] }
  })) };
}

async function documentFor(req, res, Model) {
  if (!isObjectIdOrHexString(req.params.id)) {
    res.status(400).json({ success: false, message: 'Invalid document selection' });
    return null;
  }
  const doc = await Model.findById(req.params.id).populate('student', 'user parent franchise');
  const school = getSchoolTenantId(req.user);
  if (!doc?.student || !canAccessStudentRecord(req.user, doc.student) ||
      (req.user.role !== 'super_admin' && (
        (school && String(school) !== String(doc.student.franchise)) ||
        (doc.franchise && String(doc.franchise) !== String(doc.student.franchise))
      ))) {
    missing(res);
    return null;
  }
  return doc;
}

function readDocument(Model, download = false) {
  return async (req, res, next) => {
    try {
      const doc = await documentFor(req, res, Model);
      if (!doc) return;
      if (doc.status === 'revoked') return missing(res);
      res.set('Cache-Control', 'private, no-store');
      const disposition = download ? 'attachment; filename="' + Model.modelName + '-' + doc._id + '.png"' : null;
      return await sendStoredFile(res, doc, 'image/png', disposition);
    } catch (error) { next(error); }
  };
}

module.exports = { familyStudents, ownedDocuments, readDocument, documentFor };
