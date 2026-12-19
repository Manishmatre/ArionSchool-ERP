const mongoose = require('mongoose');
const schema = new mongoose.Schema({
  worker: { type: String, required: true }, startedAt: Date, finishedAt: Date,
  state: { type: String, enum: ['ok','failed'] }, ms: Number
});
schema.index({ worker: 1, finishedAt: -1 });
schema.index({ finishedAt: 1 }, { expireAfterSeconds: 7 * 86400 });
const WorkerRun = mongoose.model('CompanyWorkerRun', schema);
const last = new Map();

// An unavailable telemetry collection must not prevent a real job from running.
// Sample idle polling loops at most once per minute. Always retain state transitions.
async function track(worker, job) {
  const startedAt = new Date();
  let state = 'failed';
  try {
    const value = await job();
    state = 'ok';
    return value;
  } finally {
    const previous = last.get(worker);
    if (previous?.state !== state || Date.now() - previous.at >= 59000) {
      const finishedAt = new Date();
      try {
        await WorkerRun.create({ worker, startedAt, finishedAt, state, ms: finishedAt - startedAt });
        last.set(worker, { state, at: +finishedAt });
      } catch { console.error('Worker history could not be saved.'); }
    }
  }
}
module.exports = { track, WorkerRun };
