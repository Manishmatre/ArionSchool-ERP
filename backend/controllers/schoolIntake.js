const mongoose = require('mongoose');
const Admission = require('../models/Admission');
const Enquiry = require('../models/Enquiry');
const User = require('../models/User');
const Campus = require('../models/SchoolCampus');
const SchoolClass = require('../models/SchoolClass');
const { getRequestCampusId } = require('../utils/tenantAccess');
const { lockCampus, reject, enrollmentError } = require('../services/schoolEnrollment');

const stages = ['new', 'contacted', 'interested', 'not_interested', 'closed'];
const schoolTypes = ['admission', 'walk_in'];
function text(value, max = 100) {
  if (typeof value !== 'string' || !value.trim() || value.length > max) reject(400, 'Complete the required enquiry fields.');
  return value.trim();
}
function literal(value) {
  return String(value).slice(0, 120).replace(/[.*+?^$()|[\]\\]/g, '\\$&');
}
function scope(req) {
  const franchise = getRequestCampusId(req);
  if (!franchise) reject(400, 'Select the school first.');
  return { franchise, enquiryType: { $in: schoolTypes } };
}

exports.list = async (req, res, next) => {
  try {
    const filter = scope(req);
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 10));
    if (req.query.status) filter.status = String(req.query.status);
    if (req.query.search) filter.$or = ['name', 'email', 'mobile', 'requestedClass'].map(field =>
      ({ [field]: { $regex: literal(req.query.search), $options: 'i' } }));
    const total = await Enquiry.countDocuments(filter);
    const rows = await Enquiry.find(filter).sort({ createdAt: -1, _id: -1 }).skip((page - 1) * limit).limit(limit).lean();
    const applications = await Admission.find({ franchise: filter.franchise, enquiry: { $in: rows.map(e => e._id) } })
      .select('enquiry status').lean();
    const byId = new Map(applications.map(a => [String(a.enquiry), a]));
    const data = rows.map(row => ({ ...row, application: byId.get(String(row._id)) }));
    res.json({ success: true, total, data });
  } catch (error) { enrollmentError(error, res, next); }
};

function action(operation) {
  return async (req, res, next) => {
    try {
      const filter = scope(req);
      const { franchise } = filter;
      const body = req.body || {};
      let data;
      await mongoose.connection.transaction(async tx => {
        await lockCampus(franchise, tx);
        const row = operation === 'create' ? new Enquiry({ franchise, enquiryType: 'admission', assignedTo: req.user._id })
          : await Enquiry.findOne({ ...filter, _id: req.params.id }).session(tx);
        if (!row) reject(404, 'Enquiry not found.');
        if (!row.isNew && (row.convertedToStudent || row.status === 'converted' ||
            await Admission.exists({ franchise, enquiry: row._id }).session(tx))) reject(409, 'Use the linked application to continue.');
        if (body.version && row.updatedAt.toISOString() !== body.version) reject(409, 'The enquiry has changed. Reload it.');
        if (operation === 'delete') {
          await row.deleteOne({ session: tx });
          data = null;
          return;
        }
        if (operation === 'apply') {
          if (['closed', 'not_interested'].includes(row.status)) reject(409, 'Reopen the enquiry first.');
          if (!row.city || !row.state || !row.requestedClass || !/^\d{10}$/.test(row.mobile)) reject(400, 'Complete the enquiry details first.');
          if (await User.exists({ email: row.email }).session(tx) ||
              await Admission.exists({ franchise, email: row.email, status: { $ne: 'rejected' } }).session(tx)) {
            reject(409, 'Check the student email. An application or login already exists.');
          }
          const cls = await SchoolClass.findOne({ franchise, isActive: true, name: row.requestedClass }).session(tx);
          if (!cls) reject(400, 'Update the requested class before applying.');
          const campus = await Campus.findById(franchise).select('name').session(tx);
          data = await new Admission({ franchise, enquiry: row._id, fullName: row.name, email: row.email, phone: row.mobile,
            course: cls.name, schoolClass: cls._id, city: row.city, state: row.state, center: campus.name, source: row.source,
            message: row.message, priority: row.priority, assignedTo: req.user._id }).save({ session: tx });
          row.status = 'interested';
          row.followUps.push({ notes: 'Application submitted', contactedBy: req.user._id });
          await row.save({ session: tx });
          return;
        }
        if (!mongoose.isObjectIdOrHexString(body.schoolClass)) reject(400, 'Choose an active class.');
        const cls = await SchoolClass.findOne({ franchise, _id: body.schoolClass, isActive: true }).session(tx);
        if (!cls) reject(400, 'Choose an active class.');
        const email = text(body.email, 254).toLowerCase();
        const mobile = text(body.mobile);
        if (!/^\d{10}$/.test(mobile) || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) reject(400, 'Enter a valid email and ten-digit mobile.');
        const status = body.status || 'new';
        if (!stages.includes(status)) reject(400, 'Choose a valid enquiry status.');
        if (await Enquiry.exists({ ...filter, email, status: { $nin: ['closed', 'not_interested', 'converted'] },
          _id: { $ne: row._id } }).session(tx)) reject(409, 'This student has an open enquiry.');
        Object.assign(row, { name: text(body.name), mobile, email, city: text(body.city), state: text(body.state),
          requestedClass: cls.name, source: body.source || 'walk_in', message: body.message ? text(body.message, 1000) : '', status });
        if (body.note && text(body.note, 500)) row.followUps.push({ notes: text(body.note, 500), contactedBy: req.user._id });
        data = await row.save({ session: tx });
      });
      res.status(['create', 'apply'].includes(operation) ? 201 : 200).json({ success: true, data });
    } catch (error) { enrollmentError(error, res, next); }
  };
}
exports.action = action;
exports.literal = literal;
