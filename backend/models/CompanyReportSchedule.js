const mongoose = require('mongoose');
const { Schema } = mongoose;
const { ObjectId } = Schema.Types;

const settings = new Schema({
  name: { type: String, required: true, maxlength: 90 },
  kind: { type: String, required: true },
  search: { type: String, default: '', maxlength: 100 },
  period: { type: String, enum: ['snapshot','today','yesterday','seven','thirty','month'], required: true },
  frequency: { type: String, enum: ['daily','weekly','monthly'], required: true },
  time: { type: String, required: true },
  day: Number
}, { _id: false });

const schedule = new Schema({
  owner: { type: ObjectId, ref: 'User', required: true },
  settings: { type: settings, required: true },
  active: { type: Boolean, default: true },
  nextAt: Date,
  deletedAt: Date,
  revision: { type: Number, default: 1 }
}, { timestamps: true });
schedule.index({ active: 1, nextAt: 1 });
schedule.index({ owner: 1, createdAt: -1 });

const run = new Schema({
  owner: { type: ObjectId, ref: 'User', required: true },
  schedule: { type: ObjectId, ref: 'CompanyReportSchedule', required: true },
  settings: { type: settings, required: true },
  key: { type: String, unique: true, required: true },
  source: { type: String, enum: ['scheduled','manual','retry'], required: true },
  requestedBy: { type: ObjectId, ref: 'User' },
  retryOf: ObjectId,
  dueAt: { type: Date, required: true },
  from: String,
  to: String,
  status: { type: String, enum: ['queued','running','ready','failed'], default: 'queued' },
  startedAt: Date,
  finishedAt: Date,
  expiresAt: Date,
  error: String,
  rows: Number,
  bytes: Number
}, { timestamps: true });
run.index({ status: 1, dueAt: 1 });
run.index({ owner: 1, createdAt: -1 });
run.index({ schedule: 1, createdAt: -1 });

// Expire the private file independently of its audit record.
const file = new Schema({ _id: ObjectId, expiresAt: Date, data: { type: Buffer, required: true } });
file.index({ expiresAt: 1 });

module.exports = {
  Schedule: mongoose.model('CompanyReportSchedule', schedule),
  Run: mongoose.model('CompanyReportRun', run),
  File: mongoose.model('CompanyReportFile', file)
};
