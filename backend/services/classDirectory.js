const mongoose = require('mongoose');
const Campus = require('../models/SchoolCampus');
const SchoolClass = require('../models/SchoolClass');
const Section = require('../models/Section');
const Student = require('../models/Student');
const Staff = require('../models/Staff');
const AcademicSession = require('../models/AcademicSession');

function fail(statusCode, message) {
  throw Object.assign(new Error(message), { statusCode });
}
function text(value) {
  return typeof value === 'string' ? value.trim() : '';
}
function integer(value, minimum, label) {
  if (!['number', 'string'].includes(typeof value) || !String(value).trim() ||
      !Number.isSafeInteger(Number(value)) || Number(value) < minimum) {
    fail(400, label + ' must be a whole number of at least ' + minimum);
  }
  return Number(value);
}

async function checkHistory(classId, sectionIds, session) {
  const classRef = classId ? { schoolClass: classId } : null;
  const sectionRef = { section: { $in: sectionIds } };
  const checks = [];
  for (const model of ['Student', 'Admission', 'Attendance', 'StudentMark', 'DisciplineRecord', 'Homework',
    'Marksheet', 'PTMSlot', 'SchoolCertificate', 'StudentCertificate', 'TimetableEntry']) {
    checks.push([model, [classRef, sectionRef]]);
  }
  if (classId) {
    for (const model of ['FeeConcession', 'FeeObligation', 'FeePolicy', 'SchoolFeeReceipt']) checks.push([model, [classRef]]);
    for (const model of ['SchoolEvent', 'SchoolExam', 'Subject']) checks.push([model, [{ schoolClasses: classId }]]);
    checks.push(['ExamSeatingPlan', [{ 'allocations.schoolClass': classId }]]);
  }
  checks.push(['StudentEnrollment', [classRef, sectionRef, classId && { 'promotedTo.schoolClass': classId },
    { 'promotedTo.section': sectionRef.section }]]);
  checks.push(['StudentPromotion', [classId && { fromClass: classId }, classId && { toClass: classId },
    classId && { 'details.fromClass': classId }, classId && { 'details.toClass': classId },
    { 'details.fromSection': sectionRef.section }, { 'details.toSection': sectionRef.section }]]);
  checks.push(['TenantMembership', [classId && { 'assignedClasses.schoolClass': classId },
    { 'assignedClasses.section': sectionRef.section }]]);
  for (const [model, conditions] of checks) {
    if (await require('../models/' + model).exists({ $or: conditions.filter(Boolean) }).session(session)) {
      fail(409, 'This record is still in use. Retain it to preserve school history.');
    }
  }
}

async function changeDirectory({ type, method, franchise, id, body }) {
  const isClass = type === 'class';
  const Model = isClass ? SchoolClass : Section;
  if (!franchise && id) franchise = (await Model.findById(id).select('franchise').lean())?.franchise;
  if (!mongoose.isObjectIdOrHexString(franchise)) fail(400, 'Choose a school');
  if (body.franchise && String(body.franchise) !== String(franchise)) fail(403, 'School access denied');
  let result;
  await mongoose.connection.transaction(async session => {
    const school = await Campus.findOneAndUpdate({ _id: franchise }, { $inc: { academicRevision: 1 } },
      { session, new: true }).select('academicSession').lean();
    if (!school) fail(404, 'School not found');
    const record = id ? await Model.findOne({ _id: id, franchise }).session(session) : new Model({ franchise });
    if (!record) fail(404, 'Class or section not found');
    if (method === 'DELETE') {
      const children = isClass ? await Section.find({ schoolClass: id, franchise }).select('_id').session(session) : [record];
      await checkHistory(isClass ? record._id : null, children.map(child => child._id), session);
      if (isClass) await Section.deleteMany({ schoolClass: id, franchise }, { session });
      await record.deleteOne({ session });
      result = null;
      return;
    }

    if (!id || body.name !== undefined) record.name = text(body.name);
    if (!record.name || record.name.length > 100) fail(400, 'Provide a name of up to 100 characters');
    if (body.classTeacher !== undefined) {
      if (body.classTeacher && !await Staff.exists({ _id: body.classTeacher, franchise }).session(session)) {
        fail(400, 'Select a teacher from this school');
      }
      record.classTeacher = body.classTeacher || null;
    }
    if (isClass) {
      if (!id || body.code !== undefined) {
        record.code = (text(body.code) || record.name.replace(/\s+/g, '-')).toUpperCase();
      }
      if (body.order !== undefined) record.order = integer(body.order, 0, 'Display order');
      if (body.description !== undefined) record.description = text(body.description);
      if (!id || body.academicSession !== undefined) {
        const year = body.academicSession || school.academicSession;
        if (year && !await AcademicSession.exists({ _id: year, franchise }).session(session)) {
          fail(400, 'Select an academic year from this school');
        }
        record.academicSession = year || null;
      }
      const duplicate = await SchoolClass.exists({ _id: { $ne: record._id }, franchise,
        $or: [{ name: record.name }, { code: record.code }]
      }).collation({ locale: 'en', strength: 2 }).session(session);
      if (duplicate) fail(409, 'This class name or code is already in use.');
    } else {
      if (id && body.schoolClass && String(body.schoolClass) !== String(record.schoolClass)) {
        fail(409, 'A section cannot be moved to another class.');
      }
      if (!id) record.schoolClass = body.schoolClass;
      if (!record.schoolClass || !await SchoolClass.exists({ _id: record.schoolClass, franchise }).session(session)) {
        fail(400, 'Choose a class from this school.');
      }
      if (body.capacity !== undefined) record.capacity = integer(body.capacity, 1, 'Capacity');
      if (body.roomNumber !== undefined) record.roomNumber = text(body.roomNumber);
      if (id && record.isModified('capacity')) {
        const byYear = await Student.aggregate([
          { $match: { section: record._id, status: 'active', franchise: record.franchise } },
          { $group: { _id: '$academicSession', size: { $sum: 1 } } }
        ]).session(session);
        const legacy = byYear.find(group => !group._id)?.size || 0;
        const enrolled = legacy + Math.max(0, ...byYear.filter(group => group._id).map(group => group.size));
        if (record.capacity < enrolled) fail(409, 'Capacity must accommodate the ' + enrolled + ' active students.');
      }
      if (await Section.exists({ _id: { $ne: record._id }, schoolClass: record.schoolClass, name: record.name }).session(session)) {
        fail(409, 'Section name already in use for this class.');
      }
    }
    await record.save({ session });
    if (!id && isClass) {
      await new Section({ name: 'A', schoolClass: record._id, franchise, capacity: 40 }).save({ session });
    }
    result = record;
  });
  if (result) {
    const links = [{ path: 'classTeacher', select: 'personalInfo.firstName personalInfo.lastName' }];
    links.push(isClass ? { path: 'academicSession', select: 'sessionName' } : { path: 'schoolClass', select: 'name code' });
    result.$session(null);
    await result.populate(links);
  }
  return result;
}

async function placementError(franchise, data, existing = {}, tx = null) {
  const get = field => {
    const value = data[field] === undefined ? existing[field] : data[field];
    return value?._id || value;
  };
  const schoolClass = get('schoolClass');
  const section = get('section');
  const year = get('academicSession');
  const house = get('house');
  if (![schoolClass, section, year, house].some(Boolean)) return null;
  if (![franchise, schoolClass, section, year, house].filter(Boolean).every(value => mongoose.isObjectIdOrHexString(value))) {
    return 'Invalid school placement details';
  }
  if (!franchise) return 'Select the school for this placement';
  if (schoolClass && !await SchoolClass.exists({ _id: schoolClass, franchise, isActive: true }).session(tx)) {
    return 'Choose an active class at this school';
  }
  if (year && !await AcademicSession.exists({ _id: year, franchise }).session(tx)) return 'Choose a year at this school';
  if (house && !await require('../models/House').exists({ _id: house, franchise }).session(tx)) return 'Choose a house at this school';
  if (section) {
    if (!schoolClass) return 'Choose the class before the section';
    const selected = await Section.findOne({ _id: section, schoolClass, franchise, isActive: true }).select('capacity').session(tx).lean();
    if (!selected) return 'Choose a section of the selected class';
    const enrolled = await Student.countDocuments({
      section, franchise, status: 'active', ...(year ? { academicSession: { $in: [year, null] } } : {}),
      ...(existing._id ? { _id: { $ne: existing._id } } : {})
    }).session(tx);
    if ((data.status || existing.status || 'active') === 'active' && enrolled >= selected.capacity) {
      return 'The selected section is full';
    }
  }
  return null;
}

module.exports = { changeDirectory, placementError };
