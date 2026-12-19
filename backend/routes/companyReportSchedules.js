const router = require('express').Router();
const mongoose = require('mongoose');
const gunzip = require('node:util').promisify(require('node:zlib').gunzip);
const { Schedule, Run, File } = require('../models/CompanyReportSchedule');
const { permit, wrap, reject } = require('../services/companyAccess');
const { nextDate, validate } = require('../services/companyReportTime');
const worker = require('../services/companyReportWorker');

router.use(permit('reports'), permit('reports.schedule'));
const scope = req => req.user.role === 'super_admin' ? {} : { owner: req.user._id };
const find = req => ({ ...scope(req), _id: req.params.id });

async function page(req, model, filter) {
  const index = Number(req.query.page || 1);
  const limit = Number(req.query.limit || 10);
  if (!Number.isSafeInteger(index) || index < 1 || index > 100000 || !Number.isSafeInteger(limit) || limit < 1 || limit > 50) {
    reject(400, 'Choose a valid page and up to 50 records.');
  }
  const match = { ...scope(req), ...filter };
  const [data, total] = await Promise.all([
    model.find(match).sort({ createdAt: -1, _id: -1 }).skip((index - 1) * limit).limit(limit)
      .select('-key').populate('owner', 'name').lean(),
    model.countDocuments(match)
  ]);
  return { success: true, data, total, page: index, pages: Math.ceil(total / limit) };
}

router.get('/', wrap(async (req, res) => {
  const filter = { deletedAt: null };
  if (req.query.kind) filter['settings.kind'] = req.query.kind;
  if (req.query.active !== undefined) {
    if (!['true','false'].includes(req.query.active)) reject(400, 'Invalid schedule status.');
    filter.active = req.query.active === 'true';
  }
  if (req.query.search) {
    const term = String(req.query.search).trim();
    if (term.length > 100) reject(400, 'Use up to 100 characters.');
    filter['settings.name'] = { $regex: term.replace(/[.*+?^$()|[\]{}\\]/g, '\\$&'), $options: 'i' };
  }
  res.json(await page(req, Schedule, filter));
}));

router.post('/', wrap(async (req, res) => {
  const settings = validate(req.body);
  const data = await Schedule.create({ settings, owner: req.user._id, nextAt: nextDate(settings, new Date()) });
  res.status(201).json({ success: true, data });
}));

router.get('/history', wrap(async (req, res) => {
  const match = {};
  if (req.query.schedule) match.schedule = req.query.schedule;
  if (req.query.status) {
    if (!Run.schema.path('status').enumValues.includes(req.query.status)) reject(400, 'Invalid job status.');
    match.status = req.query.status;
  }
  const result = await page(req, Run, match);
  const retries = await Run.distinct('retryOf', { ...scope(req), retryOf: { $in: result.data.map(row => row._id) } });
  const retried = new Set(retries.map(String));
  for (const row of result.data) row.retried = retried.has(String(row._id));
  res.json(result);
}));

router.get('/history/:id/download', wrap(async (req, res) => {
  const run = await Run.findOne(find(req)).lean();
  if (!run) reject(404, 'Report not found.');
  if (run.status !== 'ready') reject(409, 'This file is not ready.');
  const file = await File.findOne({ _id: run._id, expiresAt: { $gt: new Date() } });
  if (!file) reject(410, 'This export expired. Run the schedule again.');
  const contents = await gunzip(file.data, { maxOutputLength: 32 * 1024 * 1024 });
  res.attachment('arion-' + run.settings.kind + '-' + run._id + '.csv').type('text/csv').send(contents);
}));

router.post('/history/:id/retry', wrap(async (req, res) => {
  const previous = await Run.findOne(find(req));
  if (!previous) reject(404, 'Report not found.');
  if (previous.status !== 'failed') reject(409, 'Only failed reports can be retried.');
  if (!await worker.permitted(previous.owner)) reject(409, 'Restore the schedule owner’s access before retrying.');
  const data = await Run.create({
    schedule: previous.schedule, owner: previous.owner, settings: previous.settings,
    key: 'retry:' + previous.id, retryOf: previous._id, source: 'retry', requestedBy: req.user._id,
    dueAt: previous.dueAt, from: previous.from, to: previous.to
  });
  res.status(202).json({ success: true, data });
  void worker.wake();
}));

router.patch('/:id', wrap(async (req, res) => {
  const { active, revision } = req.body;
  if (!Number.isSafeInteger(revision) || (active !== undefined && typeof active !== 'boolean')) reject(400, 'Invalid revision or status.');
  const schedule = await Schedule.findOne({ ...find(req), deletedAt: null });
  if (!schedule) reject(404, 'Schedule not found.');
  const enabled = active ?? schedule.active;
  if (enabled && !await worker.permitted(schedule.owner)) reject(409, 'Restore the owner’s access before resuming.');
  const settings = req.body.settings === undefined ? schedule.settings : validate(req.body.settings);
  const data = await Schedule.findOneAndUpdate({ ...find(req), deletedAt: null, revision },
    { $set: { settings, active: enabled, nextAt: enabled ? nextDate(settings, new Date()) : null }, $inc: { revision: 1 } },
    { new: true, runValidators: true });
  if (!data) reject(409, 'Schedule changed. Refresh the list.');
  res.json({ success: true, data });
}));

router.post('/:id/run', wrap(async (req, res) => {
  const schedule = await Schedule.findOne({ ...find(req), deletedAt: null });
  if (!schedule) reject(404, 'Schedule not found.');
  if (!await worker.permitted(schedule.owner)) reject(409, 'Schedule owner does not have access.');
  const data = await Run.create(worker.job(schedule, new Date(), 'manual', req.user._id));
  res.status(202).json({ success: true, data });
  void worker.wake();
}));

router.delete('/:id', wrap(async (req, res) => {
  await mongoose.connection.transaction(async session => {
    const existing = await Schedule.findOneAndUpdate({ ...find(req), deletedAt: null },
      { $set: { active: false, deletedAt: new Date(), nextAt: null }, $inc: { revision: 1 } }, { session });
    if (!existing) reject(404, 'Schedule not found.');
    await Run.updateMany({ schedule: existing._id, status: 'queued' },
      { $set: { status: 'failed', finishedAt: new Date(), error: 'Schedule removed before generation.' } }, { session });
  });
  res.json({ success: true });
}));

module.exports = router;
