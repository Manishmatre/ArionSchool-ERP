const { track } = require('./companyWorkerHistory');
const mongoose = require('mongoose');
const { promisify } = require('node:util');
const gzip = promisify(require('node:zlib').gzip);
const { Schedule, Run, File } = require('../models/CompanyReportSchedule');
const User = require('../models/User');
const { allowed, reject } = require('./companyAccess');
const { build, csvLines } = require('./companyReports');
const { nextDate, periodRange } = require('./companyReportTime');

const dayMs = 86400000;
const timeout = 15 * 60000;
const permissionError = 'The schedule owner no longer has reporting access. Restore permissions before retrying.';
async function permitted(id) {
  const user = await User.findById(id).select('role franchise isActive company.permissions').lean();
  return user?.isActive && allowed(user, 'reports') && allowed(user, 'reports.schedule');
}

function job(schedule, dueAt, source, requestedBy) {
  return {
    owner: schedule.owner, schedule: schedule._id, settings: schedule.settings,
    dueAt, source, requestedBy, ...periodRange(schedule.settings.period, dueAt),
    key: source === 'scheduled' ? 'scheduled:' + schedule.id + ':' + dueAt.toISOString() : 'manual:' + new mongoose.Types.ObjectId()
  };
}

// Claim the due slot and persist the job in one transaction. A second API
// process can service the queue without repeating an occurrence.
async function enqueue(now) {
  let queued = 0;
  for (let i = 0; i < 20; i++) {
    let saved;
    await mongoose.connection.transaction(async session => {
      saved = false;
      const schedule = await Schedule.findOne({ active: true, nextAt: { $lte: now } })
        .sort({ nextAt: 1 }).session(session);
      if (!schedule) return false;
      const due = schedule.nextAt;
      schedule.nextAt = nextDate(schedule.settings, due);
      await schedule.save({ session });
      await new Run(job(schedule, due, 'scheduled')).save({ session });
      saved = true;
    });
    if (!saved) break;
    queued++;
  }
  return queued;
}

async function generate(run) {
  if (!await permitted(run.owner)) reject(403, permissionError);
  const { kind, search } = run.settings;
  const data = await build({ from: run.from, to: run.to, search, format: 'csv' }, new Date(), kind);
  const parts = [];
  let size = 0;
  for (const line of csvLines(data)) {
    const part = Buffer.from(line);
    size += part.length;
    if (size > 32 * 1024 * 1024) reject(400, 'CSV exceeds 32 MiB. Narrow the period or search filter.');
    parts.push(part);
  }
  const content = await gzip(Buffer.concat(parts));
  if (content.length > 12 * 1024 * 1024) reject(400, 'Compressed report exceeds 12 MiB. Narrow the period or search filter.');
  if (!await permitted(run.owner)) reject(403, permissionError);
  const finishedAt = new Date();
  const expiresAt = new Date(+finishedAt + 30 * dayMs);
  await mongoose.connection.transaction(async session => {
    const result = await Run.updateOne({ _id: run._id, status: 'running' }, { $set: {
      status: 'ready', finishedAt, rows: data.total, bytes: size, expiresAt
    } }, { session });
    if (result.modifiedCount) await new File({ _id: run._id, expiresAt, data: content }).save({ session });
  });
}

async function consume(id) {
  const run = await Run.findOneAndUpdate({ ...(id ? { _id: id } : {}), status: 'queued' },
    { $set: { status: 'running', startedAt: new Date() } }, { new: true, sort: { dueAt: 1 } });
  if (!run) return false;
  try {
    await generate(run);
  } catch (error) {
    const message = [400,403].includes(error.statusCode) ? error.message : 'Generation failed. Retry or contact the administrator.';
    await Run.updateOne({ _id: run._id, status: 'running' }, { $set: { status: 'failed', error: message, finishedAt: new Date() } });
    if (error.statusCode === 403) {
      await Schedule.updateOne({ _id: run.schedule, active: true }, { $set: { active: false, nextAt: null }, $inc: { revision: 1 } });
    } else if (error.statusCode !== 400) console.error('Company report job failed', run.id, error.name);
  }
  return true;
}

async function tick() {
  const now = new Date();
  await File.deleteMany({ expiresAt: { $lte: now } });
  await Run.updateMany({ status: 'running', startedAt: { $lte: new Date(+now - timeout) } },
    { $set: { status: 'failed', finishedAt: now, error: 'Worker interrupted. Retry the report.' } });
  await enqueue(now);
  for (let i = 0; i < 20; i++) if (!await consume()) break;
}

let busy = false;
async function wake() {
  if (busy) return;
  busy = true;
  try { await track('reports', tick); }
  catch (error) { console.error('Report worker unavailable', error.name); }
  finally { busy = false; }
}
function start() {
  const timer = setInterval(wake, 30000);
  timer.unref();
  void wake();
  return () => clearInterval(timer);
}
module.exports = { job, consume, tick, wake, start, permitted };
