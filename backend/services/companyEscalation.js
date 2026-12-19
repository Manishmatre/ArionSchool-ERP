const { track } = require('./companyWorkerHistory');
const mongoose = require('mongoose');
const User = require('../models/User');
const Ticket = require('../models/CompanyTicket');
const { reject, wrap } = require('./companyAccess');
const mail = require('./companyInviteMail');
const { ObjectId } = mongoose.Schema.Types;
const agents = { isActive: true, franchise: null, $or: [
  { role: 'super_admin' }, { role: 'company_employee', 'company.permissions': { $all: ['support', 'support.manage'] } }
] };
const settings = { enabled: Boolean, afterMinutes: Number, agent: ObjectId, email: Boolean, actor: ObjectId, at: Date };
const Rule = mongoose.model('CompanyEscalationRule', new mongoose.Schema({
  _id: String, ...settings, history: [new mongoose.Schema(settings, { _id: false })]
}, { optimisticConcurrency: true }));
const Alert = mongoose.model('CompanySupportAlert', new mongoose.Schema({
  _id: ObjectId, agent: ObjectId, status: String, requested: Boolean, sentAt: Date, attempts: { type: Number, default: 0 }
}, { timestamps: true }));
const defaults = { enabled: false, afterMinutes: 0, email: false, __v: -1 };
const origin = () => process.env.COMPANY_SUPPORT_EMAIL_ENABLED === 'true';
const rule = async () => await Rule.findById('default').select('-history').lean() || defaults;
const configure = wrap(async (req, res) => {
  const { enabled, afterMinutes, agent, email, revision } = req.body;
  if (typeof enabled !== 'boolean' || typeof email !== 'boolean' || !Number.isInteger(afterMinutes) || afterMinutes < 0 || afterMinutes > 1440) {
    reject(400, 'Check the escalation settings and delay in minutes.');
  }
  const item = await Rule.findById('default') || new Rule({ _id: 'default' });
  if ((item.__v ?? -1) !== revision) reject(409, 'Escalation settings changed. Refresh and try again.');
  if (enabled && (!mongoose.isObjectIdOrHexString(agent) || !await User.exists({ ...agents, _id: agent }))) {
    reject(400, 'Choose an active support agent.');
  }
  const entry = { enabled, afterMinutes, agent: enabled ? agent : null, email: enabled && email, actor: req.user._id, at: new Date() };
  item.set(entry);
  item.history.push(entry);
  await item.save();
  res.json({ success: true });
});

async function notify(id, retry = false) {
  const alert = await Alert.findOneAndUpdate({ _id: id, requested: true,
    status: retry ? { $in: ['unconfigured','off','unconfirmed','unavailable'] } : 'queued' },
    { $set: { status: 'sending' }, $inc: { attempts: 1 } }, { new: true });
  if (!alert) return;
  const ticket = await Ticket.exists({ _id: id, assignee: alert.agent, status: { $ne: 'resolved' }, firstReplyAt: null });
  const user = ticket && await User.findOne({ _id: alert.agent, ...agents }).select('email');
  let status;
  if (!user) status = 'unavailable';
  else if (!origin()) status = 'off';
  else status = await mail.support(user.email, id);
  await Alert.updateOne({ _id: id, attempts: alert.attempts, status: 'sending' },
    { $set: { status, ...(status === 'accepted' && { sentAt: new Date() }) } });
  return status;
}

async function run() {
  let escalated = 0;
  let unavailable = false;
  const config = await rule();
  const now = new Date();
  if (config.enabled) {
    const due = { status: { $ne: 'resolved' }, firstReplyAt: null, escalatedAt: null,
      dueAt: { $lte: new Date(+now - config.afterMinutes * 60000) } };
    const items = await Ticket.find(due).select('_id').sort({ dueAt: 1 }).limit(100).lean();
    for (const item of items) {
      let changed = false;
      await mongoose.connection.transaction(async tx => {
        changed = false;
        if (!await Rule.exists({ _id: 'default', enabled: true, __v: config.__v }).session(tx)) return;
        const agent = await User.findOne({ _id: config.agent, ...agents }).select('name').session(tx);
        if (!agent) { unavailable = true; return; }
        const updated = await Ticket.updateOne({ _id: item._id, ...due }, {
          $set: { escalatedAt: now, priority: 'urgent', assignee: agent._id },
          $push: { events: { kind: 'change', name: 'SLA automation', system: true,
            text: 'First response overdue. Escalated to ' + agent.name, at: now } }, $inc: { __v: 1 }
        }, { session: tx, runValidators: true });
        if (!updated.modifiedCount) return;
        await new Alert({ _id: item._id, agent: agent._id, requested: config.email,
          status: config.email ? 'queued' : 'disabled' }).save({ session: tx });
        changed = true;
      });
      if (changed) escalated++;
      if (unavailable) break;
    }
  }
  // Do not automatically resend an uncertain notification.
  await Alert.updateMany({ status: 'sending', updatedAt: { $lt: new Date(+now - 300000) } }, { $set: { status: 'unconfirmed' } });
  const queued = await Alert.find({ status: 'queued' }).limit(20).lean();
  for (const item of queued) await notify(item._id);
  return { escalated, unavailable };
}
let running;
function scan() {
  if (!running) running = run().finally(() => { running = null; });
  return running;
}
function start() {
  const refresh = () => track('support', scan).catch(error => console.error('Escalation check failed', error.name));
  const timer = setInterval(refresh, 60000);
  timer.unref();
  refresh();
  return () => clearInterval(timer);
}
const refresh = wrap(async (req, res) => res.json({ success: true, data: await scan() }));
const resend = wrap(async (req, res) => {
  const status = await notify(req.params.id, true);
  if (!status) reject(409, 'Refresh the ticket before retrying.');
  res.json({ success: true, status });
});
module.exports = { start, rule, configure, refresh, resend, origin, Alert };
