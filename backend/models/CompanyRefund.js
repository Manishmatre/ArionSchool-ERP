const mongoose = require('mongoose');
const { ObjectId } = mongoose.Schema.Types;

const states = ['requested', 'submitting', 'unknown', 'pending', 'processed', 'failed', 'withdrawn'];
const schema = new mongoose.Schema({
  order: { type: ObjectId, required: true, ref: 'CompanyOrder' },
  school: { type: ObjectId, required: true, ref: 'SchoolCampus' },
  invoice: { type: String, required: true },
  payment: { type: String, required: true },
  requestId: { type: String, required: true, unique: true },
  amountPaise: { type: Number, required: true, min: 1, validate: Number.isSafeInteger },
  reason: { type: String, required: true, maxlength: 360 },
  requester: { type: ObjectId, required: true },
  status: { type: String, enum: states, required: true, default: 'requested' },
  providerId: { type: String, unique: true, sparse: true },
  submittedAt: Date,
  history: [{
    _id: false, status: { type: String, enum: states, required: true },
    source: String, at: { type: Date, default: Date.now }, actor: { type: ObjectId, ref: 'User' }
  }]
}, { timestamps: true, optimisticConcurrency: true });
schema.index({ order: 1, status: 1 });
schema.index({ status: 1, updatedAt: -1 });
schema.index({ school: 1, updatedAt: -1 });
const delivery = new mongoose.Schema({
  _id: String, refund: ObjectId, providerId: String, status: String, event: String, at: { type: Date, default: Date.now }
});
module.exports = {
  Refund: mongoose.model('CompanyRefund', schema),
  Delivery: mongoose.model('CompanyRefundDelivery', delivery), states
};
