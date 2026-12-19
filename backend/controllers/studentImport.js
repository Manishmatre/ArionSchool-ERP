const mongoose = require('mongoose');
const { randomBytes } = require('node:crypto');
const User = require('../models/User');
const Student = require('../models/Student');
const Admission = require('../models/Admission');
const { getRequestCampusId } = require('../utils/tenantAccess');
const { reservePlacement, saveEnrollment, reject, enrollmentError } = require('../services/schoolEnrollment');

function clean(row, field, max = 100) {
  const value = row?.[field] ?? '';
  if (typeof value !== 'string' || value.length > max) reject(400, 'Check ' + field + '.');
  return value.trim();
}

exports.importStudents = async (req, res, next) => {
  const previewDone = new Error('Preview finished');
  let line = 0;
  let saved;
  try {
    const franchise = getRequestCampusId(req);
    const { rows, schoolClass, academicSession, section, preview } = req.body;
    if (typeof preview !== 'boolean' || !Array.isArray(rows) || !rows.length || rows.length > 50) {
      reject(400, 'Select preview or import and supply 1–50 student rows.');
    }
    if (!schoolClass || !academicSession) reject(400, 'Select a class and academic year.');
    await mongoose.connection.transaction(async tx => {
      saved = [];
      for (const [index, row] of rows.entries()) {
        line = index + 2;
        const firstName = clean(row, 'firstName');
        const lastName = clean(row, 'lastName');
        const email = clean(row, 'email', 254).toLowerCase();
        const mobile = clean(row, 'mobile');
        const rollNumber = clean(row, 'rollNumber', 40) || undefined;
        const name = firstName + ' ' + lastName;
        if (!firstName || !lastName || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
          reject(400, 'Enter first name, last name and email.');
        }
        if (mobile && !/^\d{10}$/.test(mobile)) reject(400, 'Enter a ten-digit mobile.');
        if (await User.exists({ email }).session(tx)) reject(409, 'This email already has a login.');
        if (await Admission.exists({ franchise, email, status: { $ne: 'rejected' } }).session(tx)) {
          reject(409, 'Use the existing admission application for this student.');
        }
        const placement = await reservePlacement(franchise, { schoolClass, academicSession, section: section || null,
          rollNumber, admissionNumber: clean(row, 'admissionNumber') }, tx);
        const temporaryPassword = randomBytes(18).toString('base64url');
        const user = await new User({ franchise, name, email, role: 'student', password: temporaryPassword }).save({ session: tx });
        const student = new Student({ ...placement, session: placement.sessionName, schoolClass, section: section || null, rollNumber,
          franchise, user: user._id, personalInfo: { firstName, lastName }, contactInfo: { email, mobile },
          profileTimeline: [{ type: 'academic', title: 'Student imported', note: 'CSV enrollment · ' + placement.sessionName,
            createdBy: req.user._id }] });
        await saveEnrollment(student, req.user._id, tx);
        saved.push({ name, email, rollNumber, ...(preview ? {} : { admissionNumber: student.admissionNumber, temporaryPassword }) });
      }
      // Exercise the real constraints and ledger writes without reserving identifiers or seats.
      if (preview) throw previewDone;
    });
  } catch (error) {
    if (error !== previewDone) {
      if (line && (error.statusCode || error.name === 'ValidationError' || error.code === 11000)) {
        return res.status(error.statusCode || (error.code === 11000 ? 409 : 400)).json({ success: false,
          message: 'Row ' + line + ' — ' + (error.statusCode ? error.message : 'Check the email and enrollment identifiers.') });
      }
      return enrollmentError(error, res, next);
    }
  }
  res.set('Cache-Control', 'no-store').status(req.body.preview ? 200 : 201).json({ success: true, data: saved });
};
