const mongoose = require('mongoose');
const { ObjectId } = mongoose.Schema.Types;

const order = new mongoose.Schema({
  school: { type: ObjectId, ref: 'SchoolCampus', required: true },
  subscription: { type: ObjectId, required: true },
  plan: { type: ObjectId, required: true },
  planName: { type: String, required: true },
  version: { type: Date, required: true },
  actor: { type: ObjectId, required: true },
  amountPaise: { type: Number, required: true, min: 1, validate: Number.isSafeInteger },
  account: { type: String, required: true },
  providerId: { type: String, required: true, unique: true },
  status: { type: String, enum: ['pending','failed','paid','review'], default: 'pending' },
  payment: String,
  invoice: String,
  issue: String
}, { timestamps: true });
order.index({ subscription: 1, version: 1, account: 1 }, { unique: true });
order.index({ status: 1, createdAt: 1 });
order.index({ status: 1, updatedAt: 1 });
order.index({ school: 1, createdAt: -1 });

const event = new mongoose.Schema({
  _id: String,
  order: { type: ObjectId, required: true },
  payment: { type: String, required: true },
  state: { type: String, required: true },
  source: { type: String, enum: ['webhook', 'reconciliation'], required: true },
  actor: ObjectId,
  outcome: String
}, { timestamps: true });
event.index({ order: 1, payment: 1, state: 1 }, { unique: true });

module.exports = {
  Order: mongoose.model('CompanyOrder', order),
  Event: mongoose.model('CompanyPaymentEvent', event)
};
