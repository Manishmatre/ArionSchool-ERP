const mongoose = require('mongoose');
const { ObjectId } = mongoose.Schema.Types;

const event = new mongoose.Schema({
  system: Boolean,
  actor: { type: ObjectId, ref: 'User', required: function () { return !this.system; } },
  name: { type: String, required: true },
  kind: { type: String, enum: ['customer', 'reply', 'note', 'change', 'rating'], required: true },
  text: { type: String, required: true, maxlength: 4000 },
  attachment: { type: ObjectId, ref: 'CompanyAttachment' },
  fileName: String,
  at: { type: Date, default: Date.now }
});

const schema = new mongoose.Schema({
  school: { type: ObjectId, ref: 'SchoolCampus', required: true },
  subject: { type: String, required: true, maxlength: 150 },
  category: { type: String, enum: ['access', 'billing', 'technical', 'training', 'other'], required: true },
  priority: { type: String, enum: ['normal', 'high', 'urgent'], default: 'normal' },
  status: { type: String, enum: ['open', 'progress', 'waiting', 'resolved'], default: 'open' },
  assignee: { type: ObjectId, ref: 'User', default: null },
  firstReplyAt: Date, dueAt: { type: Date, required: true }, escalatedAt: Date, resolvedAt: Date,
  rating: { type: Number, min: 1, max: 5 },
  events: [event]
}, { timestamps: true, optimisticConcurrency: true });
schema.index({ createdAt: -1 });
schema.index({ school: 1, updatedAt: -1 });
schema.index({ assignee: 1, status: 1, updatedAt: -1 });
schema.index({ status: 1, dueAt: 1 });
schema.index({ firstReplyAt: 1, escalatedAt: 1, dueAt: 1 });

module.exports = mongoose.model('CompanyTicket', schema);
