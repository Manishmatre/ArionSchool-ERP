const express = require('express');
const mongoose = require('mongoose');
const { WorkerRun } = require('../services/companyWorkerHistory');
const { wrap, permit, reject, text } = require('../services/companyAccess');
const { authorize } = require('../middlewares/auth');
const { Run } = require('../models/CompanyReportSchedule');
const { Renewal } = require('../services/companyRenewals');
const { Alert } = require('../services/companyEscalation');
const whatsapp = require('../services/whatsappService');
const Notification = require('../models/Notification');

const incident = new mongoose.Schema({
  worker: String, title: String, severity: { type: String, enum: ['warning','critical'] },
  status: { type: String, enum: ['open','acknowledged','resolved'], default: 'open' },
  events: [{ _id: false, at: Date, actor: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }, action: String, note: String }]
}, { timestamps: true });
incident.index({ status: 1, updatedAt: -1 });
const Incident = mongoose.model('CompanyIncident', incident);

const workers = {
  reports: { name: 'Scheduled reports', model: Run, pending: ['queued','running'], failed: ['failed'], path: '/reports' },
  renewals: { name: 'Subscription renewals', model: Renewal, pending: ['due','pending','grace','overdue'], failed: ['failed','review'], path: '/billing' },
  support: { name: 'Support escalations', model: Alert, pending: ['queued','sending'], failed: ['unconfirmed','unconfigured','unavailable'], path: '/support' },
  notices: { name: 'In-app publication', model: Notification, filter: { archivedAt: null, origin: { $in: ['school','company'] } },
    pending: ['scheduled'], failed: ['failed'], path: '/settings' },
  whatsapp: { name: 'WhatsApp delivery', model: whatsapp.Delivery, pending: ['queued','submitting'], failed: ['unconfirmed','failed','rejected'], path: '/integrations' }
};
const router = express.Router();
router.use(permit('health'));
router.get('/', wrap(async (req, res) => {
  const jobs = await Promise.all(Object.entries(workers).map(async ([id, config]) => {
    const { model, filter = {}, name, path, pending, failed } = config;
    const count = statuses => model.countDocuments({ ...filter, status: { $in: statuses } });
    const [history, waiting, errors] = await Promise.all([
      WorkerRun.find({ worker: id }).sort('-finishedAt').limit(10).select('finishedAt startedAt state ms').lean(),
      count(pending), model.countDocuments({ ...filter, status: { $in: failed },
        [id === 'whatsapp' ? 'changed' : 'updatedAt']: { $gte: new Date(Date.now() - 86400000) } })
    ]);
    const latest = history[0];
    const disabled = id === 'whatsapp' && !whatsapp.enabled(process.env.WHATSAPP_CAMPUS_ID);
    const limit = (id === 'renewals' ? 32 : 5) * 60000;
    const state = disabled ? 'disabled' : !latest ? 'unknown' :
      Date.now() - latest.finishedAt > limit ? 'stale' : latest.state;
    return { id, name, path, history, waiting, errors, state, pending, failed };
  }));
  const open = await Incident.countDocuments({ status: { $ne: 'resolved' } });
  res.json({ success: true, data: { jobs, open, checkedAt: new Date() } });
}));
router.use(authorize('super_admin'));
router.get('/incidents', wrap(async (req, res) => {
  const page = Number(req.query.page || 1);
  const filter = {};
  if (!Number.isSafeInteger(page) || page < 1 || page > 100000) reject(400, 'Invalid page.');
  if (req.query.status) {
    if (!['open','acknowledged','resolved'].includes(req.query.status)) reject(400, 'Invalid incident filter.');
    filter.status = req.query.status;
  }
  const [data, total] = await Promise.all([
    Incident.find(filter).sort({ updatedAt: -1, _id: -1 }).skip((page - 1) * 10).limit(10).populate('events.actor','name').lean(),
    Incident.countDocuments(filter)
  ]);
  res.json({ success: true, data, total, page });
}));
const action = (req, name) => ({ actor: req.user._id, at: new Date(), action: name, note: text(req.body.note, 500, 'incident update') });
router.post('/incidents', wrap(async (req, res) => {
  const { worker, severity } = req.body;
  if (typeof worker !== 'string' || !Object.hasOwn(workers, worker) || !['warning','critical'].includes(severity)) reject(400, 'Select a worker and severity.');
  const item = await Incident.create({ worker, severity, title: text(req.body.title, 100, 'incident title'), events: [action(req, 'open')] });
  res.status(201).json({ success: true, data: item });
}));
router.patch('/incidents/:id', wrap(async (req, res) => {
  const status = req.body.status;
  if (!['acknowledged','resolved'].includes(status) || !mongoose.isObjectIdOrHexString(req.params.id)) reject(400, 'Invalid incident action.');
  const match = { _id: req.params.id, status: status === 'resolved' ? 'acknowledged' : 'open' };
  const item = await Incident.findOneAndUpdate(match, { $set: { status }, $push: { events: action(req, status) } }, { new: true });
  if (!item) reject(409, 'Refresh the incident before continuing.');
  res.json({ success: true, data: item });
}));
module.exports = router;
