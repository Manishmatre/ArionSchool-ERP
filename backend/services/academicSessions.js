const mongoose = require('mongoose');
const Campus = require('../models/SchoolCampus');
const AcademicSession = require('../models/AcademicSession');
const { schoolYear } = require('./provisionSchool');

function fail(statusCode, message) {
  throw Object.assign(new Error(message), { statusCode });
}

function parseDate(value, label) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) fail(400, 'Enter a valid ' + label);
  const date = new Date(value);
  if (!Number.isFinite(+date) || date.toISOString().slice(0, 10) !== value) fail(400, 'Invalid ' + label);
  return date;
}

async function isReferenced(id, tx) {
  if (await AcademicSession.exists({ rolledInto: id }).session(tx)) return true;
  for (const model of ['Student', 'Admission', 'Attendance', 'SchoolClass', 'SchoolExam', 'SchoolCertificate',
    'FeePolicy', 'FeeObligation', 'FeeConcession', 'SchoolFeeReceipt', 'TimetableEntry']) {
    if (await require('../models/' + model).exists({ academicSession: id }).session(tx)) return true;
  }
  if (await require('../models/StudentEnrollment').exists({
    $or: [{ academicSession: id }, { 'promotedTo.academicSession': id }]
  }).session(tx)) return true;
  return Boolean(await require('../models/StudentPromotion').exists({
    $or: [{ previousSession: id }, { nextSession: id }]
  }).session(tx));
}

// Serialize changes on a single campus. This also handles two simultaneous first years.
async function changeSession({ franchise, id, body = {}, operation }) {
  if (!mongoose.isObjectIdOrHexString(franchise)) fail(400, 'Choose a school first');
  if (id && !mongoose.isObjectIdOrHexString(id)) fail(400, 'Invalid academic session');
  if (body.isCurrent !== undefined && typeof body.isCurrent !== 'boolean') fail(400, 'Current must be a checkbox value');
  let result;
  await mongoose.connection.transaction(async tx => {
    const school = await Campus.findOneAndUpdate({ _id: franchise }, { $inc: { academicRevision: 1 } },
      { session: tx, new: true }).select('academicSession');
    if (!school) fail(404, 'School not found');
    const current = await AcademicSession.findOne({ franchise, isCurrent: true }).session(tx);
    if (operation === 'seed' && current) {
      result = current;
      return;
    }
    const record = id ? await AcademicSession.findOne({ _id: id, franchise }).session(tx)
      : new AcademicSession({ franchise });
    if (!record) fail(404, 'Academic session not found');
    if (record.closedAt) fail(409, 'The rolled-over year is closed.');
    const selected = !!record.isCurrent || String(school.academicSession) === record.id;
    if (operation === 'delete') {
      if (selected) fail(409, 'Select a different current session before deleting this one.');
      if (await isReferenced(record._id, tx)) fail(409, 'This session is in use. Its history must be retained.');
      await record.deleteOne({ session: tx });
      result = null;
      return;
    }
    if (operation === 'seed') {
      Object.assign(record, schoolYear(new Date()));
    } else {
      if (!id || body.sessionName !== undefined) {
        const name = typeof body.sessionName === 'string' ? body.sessionName.trim() : '';
        if (!name || name.length > 80) fail(400, 'Enter a session name of up to 80 characters');
        record.sessionName = name;
      }
      if (!id || body.startDate !== undefined) record.startDate = parseDate(body.startDate, 'start date');
      if (!id || body.endDate !== undefined) record.endDate = parseDate(body.endDate, 'end date');
      if (typeof body.description === 'string') record.description = body.description.trim();
    }
    if (record.endDate <= record.startDate) fail(400, 'The end date must be after the start date.');
    if (selected && body.isCurrent === false) fail(409, 'Make another session current first.');
    if (await AcademicSession.exists({
      franchise, _id: { $ne: record._id }, sessionName: record.sessionName
    }).collation({ locale: 'en', strength: 2 }).session(tx)) fail(409, 'That session name is already used at this school.');
    if (await AcademicSession.exists({
      franchise, _id: { $ne: record._id }, startDate: { $lte: record.endDate }, endDate: { $gte: record.startDate }
    }).session(tx)) fail(409, 'These dates overlap another academic session.');
    const makeCurrent = selected || body.isCurrent === true || !current;
    if (makeCurrent && ['archived', 'completed'].includes(record.status)) fail(409, 'Closed sessions cannot be made current.');
    if (makeCurrent) {
      await AcademicSession.updateMany({ franchise, isCurrent: true, _id: { $ne: record._id } },
        { $set: { isCurrent: false } }, { session: tx });
      school.academicSession = record._id;
      await school.save({ session: tx, validateModifiedOnly: true });
      record.status = 'active';
    } else if (!id && record.startDate > new Date()) record.status = 'upcoming';
    record.isCurrent = makeCurrent;
    await record.save({ session: tx });
    result = record;
  });
  return result;
}

module.exports = { changeSession };
