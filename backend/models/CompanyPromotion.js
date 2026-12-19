const mongoose = require('mongoose');
const { Schema } = mongoose;
const id = Schema.Types.ObjectId;

// Rate values are basis points. Fixed deductions and quoted prices are paise.
const terms = {
  code: { type: String, required: true },
  type: { type: String, required: true, enum: ['percent', 'fixed'] },
  value: { type: Number, required: true, min: 1, validate: Number.isSafeInteger }
};
const discount = new Schema({
  ...terms, promotion: { type: id, required: true }, plan: { type: id, required: true },
  gross: { type: Number, required: true }, saving: { type: Number, required: true },
  reservedAt: { type: Date, required: true }, reservedBy: { type: id, required: true }
}, { _id: false });
const promotion = new Schema({
  ...terms, plan: { type: id, ref: 'SubscriptionPlan' },
  from: { type: Date, required: true }, until: { type: Date, required: true },
  limit: { type: Number, required: true, min: 1, validate: Number.isSafeInteger },
  reserved: { type: Number, default: 0, min: 0 },
  used: { type: Number, default: 0, min: 0 },
  revision: { type: Number, default: 1 }, archived: { type: Boolean, default: false },
  changedBy: { type: id, required: true }
}, { timestamps: true });
promotion.index({ code: 1 }, { unique: true });
promotion.index({ archived: 1, createdAt: -1 });
const Promotion = mongoose.model('CompanyPromotion', promotion);
module.exports = { Promotion, discount };
