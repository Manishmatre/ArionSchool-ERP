const mongoose = require('mongoose');
const { ObjectId } = mongoose.Schema.Types;

const terms = new mongoose.Schema({
  issuer: String, issuerAddress: String, gstin: String, recipient: String, recipientAddress: String,
  recipientGstin: String, place: String, code: String, regime: String, rateBps: Number
}, { _id: false });
const breakdown = new mongoose.Schema({
  taxable: Number, tax: Number, cgst: Number, sgst: Number, utgst: Number, igst: Number
}, { _id: false });
const invoiceTax = new mongoose.Schema({ profile: ObjectId, terms, amounts: breakdown }, { _id: false });
const profile = new mongoose.Schema({
  school: { type: ObjectId, required: true }, revision: Number, active: Boolean,
  terms, approval: String, actor: { type: ObjectId, ref: 'User' }, at: { type: Date, default: Date.now }
});
profile.index({ school: 1, revision: -1 }, { unique: true });

const credit = new mongoose.Schema({
  number: { type: String, required: true }, day: String, amountPaise: Number, reason: String,
  amounts: breakdown, actor: { type: ObjectId, ref: 'User' }, at: { type: Date, default: Date.now },
  voidedAt: Date, voidedBy: { type: ObjectId, ref: 'User' }, voidReason: String
});
const register = new mongoose.Schema({
  _id: ObjectId, school: { type: ObjectId, required: true }, invoice: String,
  revision: { type: Number, default: 0 }, notes: [credit]
}, { optimisticConcurrency: true, timestamps: true });
register.index({ 'notes.number': 1 }, { unique: true, sparse: true });
register.index({ school: 1, updatedAt: -1 });
module.exports = {
  invoiceTax, Profile: mongoose.model('CompanyTaxProfile', profile),
  Register: mongoose.model('CompanyCreditRegister', register)
};
