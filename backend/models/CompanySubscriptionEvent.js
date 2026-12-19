const mongoose = require('mongoose');
const { ObjectId } = mongoose.Schema.Types;
const state = new mongoose.Schema({
  plan: ObjectId, status: String, autoRenew: Boolean, trialEndsAt: Date, currentPeriodEnd: Date,
  addOns: require('./CompanyAddOn').addOns,
  discount: require('./CompanyPromotion').discount,
  studentQuotaOverride: Number, gracePeriodDays: Number
}, { _id: false });
const schema = new mongoose.Schema({
  school: { type: ObjectId, required: true },
  subscription: { type: ObjectId, required: true },
  actor: { type: ObjectId, ref: 'User', required: true },
  action: { type: String, enum: ['assign','change','cancel','restore','payment','discount_reserved','discount_removed','add_ons'], required: true },
  reason: { type: String, maxlength: 500 },
  before: state,
  after: { type: state, required: true }
}, { timestamps: true });
schema.index({ school: 1, createdAt: -1, _id: -1 });
module.exports = mongoose.model('CompanySubscriptionEvent', schema);
