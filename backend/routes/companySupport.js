const router = require('express').Router();
const mongoose = require('mongoose');
const multer = require('multer');
const scanner = require('../services/companyFileScan');
const escalation = require('../services/companyEscalation');
const owner = require('../middlewares/auth').authorize('super_admin');
const Ticket = require('../models/CompanyTicket');
const School = require('../models/SchoolCampus');
const User = require('../models/User');
const { allowed, reject, wrap, text } = require('../services/companyAccess');

const Attachment = mongoose.model('CompanyAttachment', new mongoose.Schema({
  ticket: { type: mongoose.Schema.Types.ObjectId, required: true }, bytes: { type: Buffer, select: false }, name: String
}));
const SLA = mongoose.model('CompanyResponseTarget', new mongoose.Schema({
  _id: String, normal: Number, high: Number, urgent: Number
}));
const agents = { isActive: true, franchise: null, $or: [
  { role: 'super_admin' }, { role: 'company_employee', 'company.permissions': { $all: ['support', 'support.manage'] } }
] };
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 3 * 1024 * 1024, fields: 12, files: 1, fieldSize: 20000 } }).single('attachment');
const acceptFile = (req, res, next) => upload(req, res, error => error ?
  res.status(400).json({ success: false, message: 'Attach one file up to 3 MiB.' }) : next());
const targets = async () => await SLA.findById('default').lean() || { normal: 24, high: 8, urgent: 2 };
const all = req => !req.customer && allowed(req.user, 'support.all');
const write = req => !req.customer && allowed(req.user, 'support.manage');
const scope = req => req.customer ? { school: req.user.franchise } : all(req) ? {} : { assignee: req.user._id };
const statuses = Ticket.schema.path('status').enumValues;
const event = (req, kind, message) => ({ actor: req.user._id, name: req.user.name, kind, text: message });

async function message(req, ticket, kind, tx) {
  const post = event(req, kind, text(req.body.message, 4000, 'message'));
  if (req.file) {
    const bytes = req.file.buffer;
    const ext = bytes.subarray(0, 5).toString() === '%PDF-' ? 'pdf' :
      bytes.subarray(0, 8).toString('hex') === '89504e470d0a1a0a' ? 'png' :
      bytes.subarray(0, 3).toString('hex') === 'ffd8ff' ? 'jpg' : null;
    if (!ext) reject(400, 'Attach a PDF, PNG or JPEG file.');
    const name = req.file.originalname.replace(/\.[^.]*$/, '').replace(/[^a-zA-Z0-9 _-]/g, '_').slice(0, 80) + '.' + ext;
    const entry = await new Attachment({ ticket: ticket._id, bytes, name }).save({ session: tx });
    if (req.customer) {
      await require('../services/companyStorage').reserve(tx,
        { school: ticket.school, actor: req.user._id }, bytes.length, 'support', entry._id);
    }
    post.attachment = entry._id;
    post.fileName = name;
  }
  ticket.events.push(post);
}
function visible(req, ticket) {
  if (!req.customer) return ticket;
  const { assignee, escalatedAt, events, ...rest } = ticket;
  return { ...rest, events: events?.filter(e => !['note','change'].includes(e.kind)).map(({ actor, ...safe }) => safe) };
}
const { schoolNotice } = require('../services/companyRenewals');
router.route('/renewal').get(schoolNotice).post(schoolNotice);
router.post('/checkout/confirm', require('../services/companyGateway').confirm);
router.get('/checkout', require('../services/companyGateway').checkout);
router.put('/escalations/rule', owner, escalation.configure);
router.post('/escalations/check', owner, escalation.refresh);
router.post('/escalations/:id/resend', owner, escalation.resend);
router.get('/options', wrap(async (req, res) => {
  const options = { sla: await targets() };
  if (!req.customer && req.user.role === 'super_admin') {
    options.escalation = await escalation.rule();
    options.mailEnabled = escalation.origin();
    options.scanner = scanner.mode();
  }
  if (all(req) && write(req)) {
    options.agents = await User.find(agents).select('name').sort({ name: 1 }).lean();
    options.schools = await School.find().select('name code').sort({ name: 1 }).lean();
  }
  res.json({ success: true, data: options });
}));
router.put('/sla', wrap(async (req, res) => {
  if (req.user.role !== 'super_admin') reject(403, 'Administrator required.');
  const { normal, high, urgent } = req.body;
  if (![normal, high, urgent].every(v => Number.isInteger(v) && v >= 1 && v <= 720) || normal < high || high < urgent) {
    reject(400, 'Use 1–720 hours. Higher priorities need shorter or equal deadlines.');
  }
  await SLA.updateOne({ _id: 'default' }, { $set: { normal, high, urgent } }, { upsert: true });
  res.json({ success: true });
}));
router.get('/', wrap(async (req, res) => {
  const { filter, search = '' } = req.query;
  const page = Number(req.query.page || 1);
  if (!Number.isSafeInteger(page) || page < 1 || typeof search !== 'string' || search.length > 100) reject(400, 'Invalid search or page.');
  const match = scope(req);
  if (filter === 'escalated' && !req.customer) match.escalatedAt = { $ne: null };
  else if (filter === 'unresolved') match.status = { $ne: 'resolved' };
  else if (filter === 'overdue') Object.assign(match, { status: { $ne: 'resolved' }, firstReplyAt: null, dueAt: { $lt: new Date() } });
  else if (filter === 'mine' && !req.customer) match.assignee = req.user._id;
  else if (filter && filter !== 'all') {
    if (!statuses.includes(filter)) reject(400, 'Unknown ticket status.');
    match.status = filter;
  }
  if (search) match.subject = new RegExp(search.replace(/[.*+?^$(){}|[\]\\]/g, '\\$&'), 'i');
  if (req.query.school && all(req)) match.school = req.query.school;
  const [total, tickets] = await Promise.all([
    Ticket.countDocuments(match), Ticket.find(match).select('-events').sort({ updatedAt: -1, _id: -1 })
      .skip((page - 1) * 15).limit(15).populate('school', 'name code').populate('assignee', 'name').lean()
  ]);
  res.json({ success: true, total, data: tickets.map(item => visible(req, item)) });
}));
router.post('/', acceptFile, wrap(async (req, res) => {
  if (!req.customer && !(all(req) && write(req))) reject(403, 'Manager permission required.');
  const school = req.customer ? req.user.franchise : req.body.school;
  if (!mongoose.isObjectIdOrHexString(school) || !await School.exists({ _id: school })) reject(400, 'Select an existing school.');
  const priority = req.body.priority || 'normal';
  const hours = (await targets())[priority];
  if (!Number.isInteger(hours)) reject(400, 'Select a valid priority.');
  if (req.file && !await scanner.check(req.file.buffer, res)) return;
  let id;
  await mongoose.connection.transaction(async tx => {
    const ticket = new Ticket({ school, priority, category: req.body.category,
      subject: text(req.body.subject, 150, 'subject'), dueAt: new Date(Date.now() + hours * 3600000) });
    if (!req.customer) ticket.firstReplyAt = new Date();
    await message(req, ticket, req.customer ? 'customer' : 'reply', tx);
    await ticket.save({ session: tx });
    id = ticket._id;
  });
  res.status(201).json({ success: true, id });
}));
router.get('/:id', wrap(async (req, res) => {
  const ticket = await Ticket.findOne({ _id: req.params.id, ...scope(req) }).populate('school', 'name code').populate('assignee', 'name').lean();
  if (!ticket) reject(404, 'Ticket unavailable.');
  if (!req.customer && ticket.escalatedAt) {
    ticket.alert = await escalation.Alert.findById(ticket._id).select('status attempts sentAt requested').lean();
  }
  res.json({ success: true, data: visible(req, ticket) });
}));
router.get('/:id/files/:file', wrap(async (req, res) => {
  const ticket = await Ticket.findOne({ _id: req.params.id, ...scope(req) }).lean();
  if (!ticket || !visible(req, ticket).events.some(e => String(e.attachment || '') === req.params.file)) reject(404, 'Attachment unavailable.');
  const file = await Attachment.findOne({ _id: req.params.file, ticket: ticket._id }).select('+bytes');
  if (!file) reject(404, 'Attachment unavailable.');
  if (!await scanner.check(file.bytes, res)) return;
  res.set('X-Content-Type-Options', 'nosniff').attachment(file.name).type('application/octet-stream').send(file.bytes);
}));
router.patch('/:id', acceptFile, wrap(async (req, res) => {
  const { action } = req.body;
  if (req.customer ? !['reply','rating'].includes(action) : !write(req)) reject(403, 'Action not authorized.');
  if (req.file && !['note','reply'].includes(action)) reject(400, 'Attachments require a message.');
  if (req.file) {
    if (!await Ticket.exists({ _id: req.params.id, ...scope(req) })) reject(404, 'Ticket unavailable.');
    if (!await scanner.check(req.file.buffer, res)) return;
  }
  await mongoose.connection.transaction(async tx => {
    const ticket = await Ticket.findOne({ _id: req.params.id, ...scope(req) }).session(tx);
    if (!ticket) reject(404, 'Ticket unavailable.');
    if (Number(req.body.version) !== ticket.__v) reject(409, 'Ticket changed. Reload it before replying.');
    if (action === 'rating') {
      const rating = Number(req.body.rating);
      if (!req.customer || ticket.status !== 'resolved' || ticket.rating || !Number.isInteger(rating) || rating < 1 || rating > 5) {
        reject(400, 'Rate a resolved ticket once, from 1 to 5.');
      }
      ticket.rating = rating;
      ticket.events.push(event(req, 'rating', 'Rated ' + rating + ' out of 5'));
    } else if (['reply', 'note'].includes(action)) {
      await message(req, ticket, action === 'note' ? 'note' : req.customer ? 'customer' : 'reply', tx);
      if (action === 'reply') {
        ticket.status = req.customer ? 'open' : 'waiting';
        ticket.resolvedAt = undefined;
        if (!req.customer && !ticket.firstReplyAt) ticket.firstReplyAt = new Date();
      }
    } else if (action === 'assign' && all(req)) {
      if (!mongoose.isObjectIdOrHexString(req.body.agent)) reject(400, 'Choose an active support employee.');
      const agent = await User.findOne({ ...agents, _id: req.body.agent }).session(tx);
      if (!agent) reject(400, 'Choose an active support employee.');
      ticket.assignee = agent._id;
      ticket.events.push(event(req, 'change', 'Assigned to ' + agent.name));
    } else if (action === 'escalate') {
      if (ticket.escalatedAt || ticket.status === 'resolved') reject(409, 'This ticket cannot be escalated.');
      ticket.escalatedAt = new Date();
      ticket.priority = 'urgent';
      ticket.dueAt = new Date(Math.min(+ticket.dueAt, Date.now() + (await targets()).urgent * 3600000));
      ticket.events.push(event(req, 'change', 'Escalated to urgent'));
    } else if (action === 'status') {
      if (!statuses.includes(req.body.status)) reject(400, 'Choose a valid status.');
      if (req.body.status === 'resolved' && !ticket.firstReplyAt) reject(409, 'Send a customer reply before resolving.');
      ticket.status = req.body.status;
      ticket.resolvedAt = ticket.status === 'resolved' ? new Date() : undefined;
      ticket.events.push(event(req, 'change', 'Status changed to ' + ticket.status));
    } else reject(403, 'Action not authorized.');
    await ticket.save({ session: tx });
  });
  res.json({ success: true });
}));
module.exports = router;
