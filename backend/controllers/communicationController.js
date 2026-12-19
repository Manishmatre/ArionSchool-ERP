const whatsappService = require('../services/whatsappService');
const PTMSlot = require('../models/PTMSlot');
const Student = require('../models/Student');

const { getRequestCampusId: getTenantFranchise, canAccessSchoolClass, canAccessStudentRecord } = require('../utils/tenantAccess');

exports.whatsappWebhookVerify = whatsappService.verify;
exports.handleWhatsAppIncoming = whatsappService.webhook;
exports.whatsappStatus = whatsappService.status;
exports.broadcastNotification = whatsappService.dispatch('notice');

const Staff = require('../models/Staff');
const SchoolClass = require('../models/SchoolClass');
const { isObjectIdOrHexString: validId } = require('mongoose');
const Section = require('../models/Section');
const teacherScope = (req, franchise) => ({ franchise, status: 'active',
  ...(req.user.role === 'teacher' && { user: req.user._id }) });

exports.getPTMTeachers = async (req, res, next) => {
  try {
    const franchise = getTenantFranchise(req);
    if (!franchise) return res.status(400).json({ success: false, message: 'Select a school' });
    const data = await Staff.find(teacherScope(req, franchise))
      .select('personalInfo.firstName personalInfo.lastName staffId').sort({ 'personalInfo.firstName': 1 });
    res.json({ success: true, data });
  } catch (error) { next(error); }
};

// ==========================================
// 2. PTM SCHEDULER
// ==========================================
exports.getPTMSlots = async (req, res, next) => {
  try {
    const franchiseId = getTenantFranchise(req);
    if (!franchiseId) return res.status(400).json({ success: false, message: 'Select a school' });
    const query = { franchise: franchiseId };

    if (req.query.schoolClass) query.schoolClass = req.query.schoolClass;
    if (req.query.teacher) query.teacher = req.query.teacher;
    if (req.query.status) query.status = req.query.status;

    if (req.user.role === 'teacher') {
      query.teacher = { $in: await Staff.distinct('_id', teacherScope(req, franchiseId)) };
    }
    const family = ['parent','student'].includes(req.user.role);
    if (family) {
      const access = req.user.role === 'student' ? { user: req.user._id } :
        { $or: [{ parent: req.user._id }, { _id: { $in: req.user.linkedStudents || [] } }] };
      const children = await Student.find({ franchise: franchiseId, status: 'active', ...access }).select('schoolClass section');
      query.$or = [{ bookedByStudent: { $in: children.map(s => s._id) } },
        ...children.filter(s => s.schoolClass).map(s => ({
          schoolClass: s.schoolClass, section: { $in: [s.section || null, null] }, status: 'available'
        }))];
    }
    const slots = await PTMSlot.find(query)
      .select(family ? '-teacherFeedback' : '')
      .populate({ path: 'teacher', select: 'personalInfo.firstName personalInfo.lastName staffId', match: { franchise: franchiseId } })
      .populate({ path: 'schoolClass', select: 'name', match: { franchise: franchiseId } })
      .populate({ path: 'section', select: 'name', match: { franchise: franchiseId } })
      .populate({ path: 'bookedByStudent', select: 'personalInfo.firstName personalInfo.lastName studentId rollNumber', match: { franchise: franchiseId } })
      .sort({ date: 1, startTime: 1 });

    res.status(200).json({ success: true, count: slots.length, data: slots });
  } catch (error) {
    next(error);
  }
};

exports.createPTMSlot = async (req, res, next) => {
  try {
    const franchiseId = getTenantFranchise(req);
    const { teacher, schoolClass, title, date, startTime, endTime, section, mode, videoMeetingUrl } = req.body;
    const time = value => {
      const match = typeof value === 'string' && value.trim().match(/^(\d{1,2}):([0-5]\d)\s*(AM|PM)?$/i);
      if (!match || +match[1] > 23 || (match[3] && (+match[1] < 1 || +match[1] > 12))) return NaN;
      return (match[3] ? +match[1] % 12 + (/pm/i.test(match[3]) ? 12 : 0) : +match[1]) * 60 + +match[2];
    };
    if (typeof title !== 'string' || !title.trim() || title.length > 150 || typeof date !== 'string' ||
        !Number.isFinite(Date.parse(date)) || !(time(endTime) > time(startTime)) ||
        (mode === 'video_call' && (typeof videoMeetingUrl !== 'string' || !/^https:\/\/[^\s/]+/i.test(videoMeetingUrl)))) {
      return res.status(400).json({ success: false, message: 'Enter valid meeting details and an end time after the start' });
    }
    const classroom = validId(schoolClass) && franchiseId && await SchoolClass.findOne({ _id: schoolClass, franchise: franchiseId, isActive: true });
    if (!classroom || !validId(teacher) || !await Staff.exists({ _id: teacher, ...teacherScope(req, franchiseId) }) ||
        (section && (!validId(section) || !await Section.exists({ _id: section, schoolClass, franchise: franchiseId, isActive: true }))) ||
        !await canAccessSchoolClass(req, classroom, section)) {
      return res.status(403).json({ success: false, message: 'Select a permitted class and staff member at this school' });
    }
    const slot = await PTMSlot.create({ franchise: franchiseId, teacher, schoolClass, title, date, startTime, endTime,
      section: section || undefined, mode, videoMeetingUrl: mode === 'video_call' ? videoMeetingUrl : undefined });
    res.status(201).json({ success: true, message: 'PTM slot scheduled', data: slot });
  } catch (error) {
    next(error);
  }
};

exports.bookPTMSlot = async (req, res, next) => {
  try {
    const { studentId, parentNotes } = req.body;
    const franchise = getTenantFranchise(req);
    const child = franchise && validId(studentId) && await Student.findOne({ _id: studentId, franchise, status: 'active' });
    if (!child?.schoolClass || !canAccessStudentRecord(req.user, child) || !validId(req.params.id)) {
      return res.status(403).json({ success: false, message: 'A permitted student is required' });
    }
    if (parentNotes !== undefined && (typeof parentNotes !== 'string' || parentNotes.length > 1000)) {
      return res.status(400).json({ success: false, message: 'Notes must be at most 1000 characters' });
    }
    const slot = await PTMSlot.findOneAndUpdate({
      _id: req.params.id, franchise, schoolClass: child.schoolClass,
      section: { $in: [child.section || null, null] }, status: 'available'
    }, { $set: { status: 'booked', bookedByStudent: child._id, parentNotes: parentNotes || '' } }, { new: true });
    if (!slot) return res.status(409).json({ success: false, message: 'Meeting slot unavailable for this student' });

    res.status(200).json({ success: true, message: 'PTM appointment confirmed', data: slot });
  } catch (error) {
    next(error);
  }
};
