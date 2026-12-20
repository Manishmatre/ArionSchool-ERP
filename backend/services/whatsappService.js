const { track } = require('./companyWorkerHistory');
const crypto = require('node:crypto');
const mongoose = require('mongoose');
const Student = require('../models/Student');
const User = require('../models/User');
const School = require('../models/SchoolCampus');
const Attendance = require('../models/Attendance');
const Homework = require('../models/Homework');
const Fee = require('../models/FeeObligation');
const SchoolClass = require('../models/SchoolClass');
const { getRequestCampusId } = require('../utils/tenantAccess');
const { ObjectId } = mongoose.Schema.Types;
const prefs = new mongoose.Schema({
  _id: String, school: ObjectId, parent: ObjectId, number: { type: String, select: false },
  consent: { type: Boolean, default: false }, lastInbound: Date, decidedAt: Date
});
prefs.index({ school: 1, consent: 1, lastInbound: 1 });
const Preference = mongoose.model('WhatsAppPreference', prefs);
const inbox = new mongoose.Schema({ _id: String, school: ObjectId, at: Date, action: String });
inbox.index({ at: 1 }, { expireAfterSeconds: 30 * 86400 });
const Incoming = mongoose.model('WhatsAppIncoming', inbox);
const outbox = new mongoose.Schema({
  school: ObjectId, parent: ObjectId, kind: String, provider: { type: String, unique: true, sparse: true },
  status: String, submitted: Date, consentAt: Date, requestedBy: ObjectId, schoolClass: ObjectId,
  text: { type: String, select: false }, changed: Date, recipient: { type: String, select: false }
});
outbox.index({ school: 1, submitted: -1 });
outbox.index({ school: 1, status: 1, submitted: 1 });
const Delivery = mongoose.model('WhatsAppDelivery', outbox);
const env = process.env;
const channel = () => mongoose.isObjectIdOrHexString(env.WHATSAPP_CAMPUS_ID) && /^\d+$/.test(env.WHATSAPP_PHONE_ID || '') &&
  /^\d+$/.test(env.WHATSAPP_BUSINESS_ACCOUNT_ID || '') && !!env.WHATSAPP_APP_SECRET &&
  !!env.WHATSAPP_VERIFY_TOKEN && env.WHATSAPP_VERIFY_TOKEN !== env.WHATSAPP_APP_SECRET;
const enabled = school => !!(channel() && String(school) === env.WHATSAPP_CAMPUS_ID && env.WHATSAPP_API_TOKEN &&
  /^v\d+\.\d+$/.test(env.WHATSAPP_GRAPH_VERSION || ''));
const validId = id => typeof id === 'string' && /^wamid\.[\w+/=-]{1,300}$/.test(id);
const clock = () => new Date(Date.now() - 24 * 3600000);
const digits = value => typeof value === 'string' && /^91[6-9]\d{9}$/.test(value) && value.length === 12;
const linked = parent => ({ $or: [{ parent: parent._id }, { _id: { $in: parent.linkedStudents || [] } }] });

async function submit(entry) {
  const { school, kind } = entry;
  if (!enabled(school) || entry.submitted <= clock() || !await School.exists({ _id: school, status: 'active' })) return 'skipped';
  if (entry.requestedBy) {
    const roles = ['school_owner', 'school_admin', 'franchise_admin', 'principal', 'vice_principal'];
    if (kind === 'fee') roles.push('accountant');
    if (!await User.exists({ _id: entry.requestedBy, isActive: true,
      $or: [{ role: 'super_admin' }, { role: { $in: roles }, franchise: school }] })) return 'skipped';
  }
  if (entry.schoolClass && !await SchoolClass.exists({ _id: entry.schoolClass, franchise: school, isActive: true })) return 'skipped';
  const contact = await Preference.findOne({ school, parent: entry.parent, consent: true,
    decidedAt: entry.consentAt, lastInbound: { $gt: clock() } }).select('+number').lean();
  if (!contact || !digits(contact.number)) return 'skipped';
  const parent = await User.findOne({ _id: contact.parent, role: 'parent', isActive: true,
    franchise: school, mobile: contact.number.slice(2) }).select('linkedStudents');
  if (!parent || !await Student.exists({ ...await audience(school, kind, entry.schoolClass), ...linked(parent) })) return 'skipped';
  const message = kind === 'reply' ? await parentAnswer(school, parent, entry.text) :
    entry.text + '\n\nReply STOP to opt out.';
  entry.recipient = contact.number;
  // No provider body, token, phone or message is written to application logs.
  let status = 'unconfirmed';
  try {
    const result = await fetch('https://graph.facebook.com/' + env.WHATSAPP_GRAPH_VERSION + '/' + env.WHATSAPP_PHONE_ID + '/messages',
      { method: 'POST', redirect: 'error', signal: AbortSignal.timeout(12000),
        headers: { Authorization: 'Bearer ' + env.WHATSAPP_API_TOKEN, 'Content-Type': 'application/json' },
        body: JSON.stringify({ messaging_product: 'whatsapp', to: contact.number, type: 'text', text: { body: message } }) });
    const response = await result.json();
    const id = response?.messages?.[0]?.id;
    if (result.ok && validId(id) && !response.error) {
      entry.provider = id;
      status = 'accepted';
    } else if (result.status >= 400 && result.status < 500) status = 'rejected';
  } catch { /* A timeout cannot prove failure or justify an automatic retry. */ }
  return status;
}

async function parentAnswer(school, parent, text) {
  const students = await Student.find({ franchise: school, status: 'active', ...linked(parent) })
    .select('schoolClass section').limit(2).lean();
  if (students.length !== 1) return 'Sign in to the parent portal to select a student.';
  const student = students[0];
  const where = { franchise: school, student: student._id };
  if (/^(1|fee|fees|payment|due)$/.test(text)) {
    const items = await Fee.find({ ...where, status: { $in: ['open','partial','overdue'] }, amountPending: { $gt: 0 } })
      .select('amountPending').lean();
    const total = items.reduce((sum, item) => sum + Math.round(item.amountPending * 100), 0);
    return 'Recorded outstanding balance is ₹' + (total / 100).toFixed(2) + '. Sign in to the parent portal to review the ledger.';
  }
  const offset = 19800000;
  const local = new Date(Date.now() + offset);
  const start = new Date(Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate()) - offset);
  if (/^(2|attendance|present|absent)$/.test(text)) {
    const records = await Attendance.find({ ...where, date: { $gte: new Date(Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), 1) - offset),
      $lt: new Date(+start + 86400000) } }).select('date status').lean();
    const today = records.find(record => record.date >= start);
    return 'Today’s attendance is ' + (today?.status || 'unrecorded') + '. Present on ' +
      records.filter(record => record.status === 'present').length + ' of ' + records.length + ' records this month.';
  }
  if (/^(3|homework|hw|assignment)$/.test(text) && student.schoolClass) {
    const count = await Homework.countDocuments({ franchise: school, schoolClass: student.schoolClass,
      section: { $in: [student.section || null, null] }, dueDate: { $gte: start } });
    return count + ' class assignments due today or later. Check the parent portal for details.';
  }
  return 'ArionSchool ERP school alerts are on. Reply 1 for fees, 2 for attendance, 3 for homework, or STOP to opt out.';
}

async function receive(school, item) {
  if (!validId(item?.id) || item.type !== 'text' || typeof item.text?.body !== 'string' ||
    typeof item.from !== 'string' || !digits(item.from) || !/^\d{10}$/.test(item.timestamp)) return;
  const at = new Date(Number(item.timestamp) * 1000);
  const command = item.text.body.trim().toLowerCase();
  const action = ['stop','unsubscribe'].includes(command) ? 'stop' : command === 'start' ? 'start' : 'query';
  if (+at > Date.now() + 60000 || (action !== 'stop' && at <= clock())) return;
  const parent = await User.findOne({ franchise: school, role: 'parent',
    ...(action !== 'stop' && { isActive: true }), mobile: item.from.slice(2) })
    .select('linkedStudents');
  if (!parent || (action !== 'stop' && !await Student.exists({ franchise: school, status: 'active', ...linked(parent) }))) return;
  const key = school + ':' + parent.id;
  try {
    await mongoose.connection.transaction(async tx => {
      if (await Incoming.exists({ _id: item.id }).session(tx)) return;
      await new Incoming({ _id: item.id, school, at, action }).save({ session: tx });
      const record = await Preference.findById(key).select('+number').session(tx) ||
        new Preference({ _id: key, school, parent: parent._id, consent: false });
      if (record.number !== item.from) {
        record.consent = false;
        record.number = item.from;
        record.lastInbound = record.decidedAt = undefined;
      }
      if (action !== 'query' && (!record.decidedAt || at > record.decidedAt || (action === 'stop' && +at === +record.decidedAt))) {
        record.decidedAt = at;
        record.consent = action === 'start';
      }
      if (!record.lastInbound || at > record.lastInbound) record.lastInbound = at;
      if (record.isModified()) await record.save({ session: tx });
      if (record.consent && action !== 'stop' && at >= record.decidedAt && enabled(school)) {
        const code = /^(1|fee|fees|payment|due)$/.test(command) ? '1' :
          /^(2|attendance|present|absent)$/.test(command) ? '2' :
          /^(3|homework|hw|assignment)$/.test(command) ? '3' : 'help';
        await new Delivery({ school, parent: parent._id, consentAt: record.decidedAt, kind: 'reply', text: code,
          submitted: new Date(), status: 'queued' }).save({ session: tx });
      }
    });
  } catch (error) {
    if (error.code === 11000 && await Incoming.exists({ _id: item.id })) return;
    throw error;
  }
}

async function delivery(school, update) {
  const allowed = { sent: ['accepted'], delivered: ['accepted','sent'], read: ['accepted','sent','delivered'], failed: ['accepted','sent'] };
  if (!validId(update?.id) || typeof update.status !== 'string' || !Object.hasOwn(allowed, update.status) ||
      typeof update.recipient_id !== 'string' || !digits(update.recipient_id)) return;
  await Delivery.updateOne({ school, provider: update.id, recipient: update.recipient_id, status: { $in: allowed[update.status] } },
    { $set: { status: update.status, changed: new Date() } });
}

const verify = (req, res) => {
  const check = req.query['hub.challenge'];
  if (!channel() || req.query['hub.mode'] !== 'subscribe' || typeof check !== 'string' || !/^\d{1,128}$/.test(check) ||
    req.query['hub.verify_token'] !== env.WHATSAPP_VERIFY_TOKEN) return res.sendStatus(403);
  return res.type('text/plain').send(check);
};
async function webhook(req, res, next) {
  try {
    if (!channel()) return res.sendStatus(503);
    const signature = req.get('x-hub-signature-256') || '';
    if (!Buffer.isBuffer(req.rawBody) || !/^sha256=[0-9a-f]{64}$/i.test(signature) ||
        !crypto.timingSafeEqual(crypto.createHmac('sha256', env.WHATSAPP_APP_SECRET).update(req.rawBody).digest(),
          Buffer.from(signature.slice(7), 'hex'))) return res.sendStatus(401);
    const payload = JSON.parse(req.rawBody.toString('utf8'));
    if (payload?.object !== 'whatsapp_business_account' || !Array.isArray(payload.entry)) return res.sendStatus(400);
    const changes = [];
    for (const entry of payload.entry) {
      if (entry?.id !== env.WHATSAPP_BUSINESS_ACCOUNT_ID || !Array.isArray(entry.changes)) return res.sendStatus(403);
      for (const change of entry.changes) {
        if (change?.field !== 'messages') continue;
        if (change.value?.metadata?.phone_number_id !== env.WHATSAPP_PHONE_ID) return res.sendStatus(403);
        changes.push(change.value);
      }
    }
    const school = env.WHATSAPP_CAMPUS_ID;
    if (!await School.exists({ _id: school, status: 'active' })) return res.sendStatus(403);
    for (const change of changes) {
      for (const status of Array.isArray(change.statuses) ? change.statuses : []) await delivery(school, status);
      for (const item of Array.isArray(change.messages) ? change.messages : []) await receive(school, item);
    }
    res.sendStatus(200);
  } catch { res.sendStatus(503); }
}

const reminders = {
  absentee: 'An absence was recorded today. Sign in to the parent portal to review attendance.',
  fee: 'An outstanding school fee is past due. Check the parent portal for details.',
  birthday: 'Best wishes from our school for a very happy birthday!'
};
const invalid = (statusCode, message) => Object.assign(new Error(message), { statusCode });
async function audience(school, kind, schoolClass) {
  const current = new Date(Date.now() + 19800000);
  const start = new Date(Date.UTC(current.getUTCFullYear(), current.getUTCMonth(), current.getUTCDate()) - 19800000);
  const student = { franchise: school, status: 'active' };
  if (schoolClass) student.schoolClass = schoolClass;
  if (kind === 'absentee') student._id = { $in: await Attendance.distinct('student', { franchise: school, status: 'absent',
    date: { $gte: start, $lt: new Date(+start + 86400000) } }) };
  if (kind === 'fee') student._id = { $in: await Fee.distinct('student', { franchise: school,
    status: { $in: ['open','partial','overdue'] }, amountPending: { $gt: 0 }, dueDate: { $lt: start } }) };
  if (kind === 'birthday') student.$expr = { $and: [
    { $eq: [{ $month: { date: '$personalInfo.dateOfBirth', timezone: 'Asia/Kolkata' } }, current.getUTCMonth() + 1] },
    { $eq: [{ $dayOfMonth: { date: '$personalInfo.dateOfBirth', timezone: 'Asia/Kolkata' } }, current.getUTCDate()] }
  ] };
  return student;
}

async function eligible(school, kind, schoolClass) {
  if (!mongoose.isObjectIdOrHexString(school)) throw invalid(400, 'Select a school');
  const available = await Preference.find({ school, consent: true, lastInbound: { $gt: clock() } }).select('+number').lean();
  if (!available.length) return [];
  const contacts = new Map(available.map(item => [String(item.parent), item]));
  const parents = await User.find({ franchise: school, role: 'parent', isActive: true,
    _id: { $in: available.map(item => item.parent) } }).select('mobile linkedStudents').lean();
  const query = await audience(school, kind, schoolClass);
  const students = await Student.find({ ...query, $or: [{ parent: { $in: parents.map(parent => parent._id) } },
    { _id: { $in: parents.flatMap(parent => parent.linkedStudents || []) } }] }).select('parent').lean();
  const guardians = new Set(students.map(student => String(student.parent)));
  const ids = new Set(students.map(student => String(student._id)));
  return parents.filter(parent => {
    const contact = contacts.get(String(parent._id));
    return digits(contact.number) && '91' + parent.mobile === contact.number &&
      (guardians.has(String(parent._id)) || parent.linkedStudents?.some(id => ids.has(String(id))));
  }).map(parent => contacts.get(String(parent._id)));
}

async function campus(req) {
  const school = getRequestCampusId(req);
  if (!school) throw invalid(400, 'Select a school first');
  if (!await School.exists({ _id: school, status: 'active' })) throw invalid(403, 'Active school required');
  return school;
}
function notice(body) {
  if ((body.targetAudience !== undefined && body.targetAudience !== 'parents') ||
    typeof body.title !== 'string' || !body.title.trim() || body.title.length > 120 ||
    typeof body.message !== 'string' || !body.message.trim() || body.message.length > 3000) {
    throw invalid(400, 'Enter a parent notice with a title of up to 120 characters and a message of up to 3000 characters');
  }
  return body.title.trim() + '\n\n' + body.message.trim();
}
const dispatch = kind => async (req, res, next) => {
  try {
    const school = await campus(req);
    const body = req.body || {};
    const text = kind === 'notice' ? notice(body) : reminders[kind];
    const schoolClass = kind === 'notice' ? body.schoolClass : undefined;
    if (schoolClass !== undefined && schoolClass !== '' && (!mongoose.isObjectIdOrHexString(schoolClass) ||
      !await SchoolClass.exists({ _id: schoolClass, franchise: school, isActive: true }))) {
      throw invalid(400, 'Select an active class at this school');
    }
    if (!enabled(school)) return res.status(503).json({ success: false, message: 'WhatsApp sending is not configured for this school' });
    const contacts = await eligible(school, kind, schoolClass);
    if (!contacts.length) return res.status(409).json({ success: false, message: 'No eligible parent conversations for this selection' });
    const submitted = new Date();
    await mongoose.connection.transaction(async session => {
      await Delivery.insertMany(contacts.map(contact => ({
        school, parent: contact.parent, kind, submitted, status: 'queued', requestedBy: req.user._id,
        schoolClass: schoolClass || undefined, consentAt: contact.decidedAt, text
      })), { session });
    });
    res.status(202).json({ success: true, message: 'Queued ' + contacts.length + ' parent messages. Delivery is pending.',
      data: { queued: contacts.length } });
  } catch (error) {
    if (error.statusCode) return res.status(error.statusCode).json({ success: false, message: error.message });
    next(error);
  }
};

async function status(req, res, next) {
  try {
    const school = await campus(req);
    const [contacts, recent] = await Promise.all([
      eligible(school, 'notice'),
      Delivery.find({ school }).select('kind status submitted changed').sort({ submitted: -1 }).limit(12).lean()
    ]);
    res.json({ success: true, data: { configured: enabled(school), eligible: contacts.length, recent } });
  } catch (error) {
    if (error.statusCode) return res.status(error.statusCode).json({ success: false, message: error.message });
    next(error);
  }
}

async function runQueue() {
  const school = env.WHATSAPP_CAMPUS_ID;
  if (!enabled(school)) return;
  await Delivery.updateMany({ school, status: 'submitting', changed: { $lt: new Date(Date.now() - 120000) } },
    { $set: { status: 'unconfirmed', changed: new Date() }, $unset: { text: 1 } });
  for (let i = 0; i < 25; i++) {
    const entry = await Delivery.findOneAndUpdate({ school, status: 'queued' }, { $set: { status: 'submitting', changed: new Date() } },
      { new: true, sort: { submitted: 1 } }).select('+text');
    if (!entry) return;
    const state = await submit(entry);
    entry.set({ status: state, changed: new Date(), text: undefined });
    await entry.save();
  }
}

function start() {
  if (!enabled(env.WHATSAPP_CAMPUS_ID)) return;
  let busy = false;
  const interval = setInterval(async () => {
    if (busy) return;
    busy = true;
    try { await track('whatsapp', runQueue); } catch { console.error('WhatsApp worker interrupted. Check delivery history.'); }
    finally { busy = false; }
  }, 5000);
  interval.unref();
  return () => clearInterval(interval);
}

module.exports = { enabled, start, status, dispatch, verify, webhook, parentAnswer, eligible, Preference, Incoming, Delivery };
