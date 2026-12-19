const mongoose = require('mongoose');
const { Schema } = mongoose;
const id = Schema.Types.ObjectId;

// Separate from school-editable fields. Membership never grants data access.
const branch = new Schema({
  _id: { type: id, required: true }, main: { type: id, required: true, index: true }
}, { timestamps: true });

const invitation = new Schema({
  school: { type: id, required: true }, name: { type: String, required: true },
  email: { type: String, required: true }, issuedBy: { type: id, required: true },
  status: { type: String, enum: ['pending','accepted','revoked'], default: 'pending' },
  digest: { type: String, select: false }, expiresAt: { type: Date, required: true },
  revision: { type: Number, default: 1 }, account: id,
  source: id, sourceUser: id, sourceVersion: Number,
  pendingEmail: { type: String, select: false }, pendingMove: { type: id, select: false }
}, { timestamps: true });
invitation.index({ digest: 1 }, { sparse: true, unique: true });
// Sparse reservations are released atomically on acceptance or revocation.
// Logical recovery supports unique sparse indexes on these scalar fields.
invitation.index({ pendingEmail: 1 }, { unique: true, sparse: true });
invitation.index({ pendingMove: 1 }, { unique: true, sparse: true });
invitation.index({ school: 1, status: 1 });
invitation.index({ source: 1, status: 1 });

const event = new Schema({
  school: { type: id, required: true }, actor: { type: id, required: true },
  actorName: { type: String, required: true }, action: { type: String, required: true },
  summary: { type: String, required: true }, previous: id, account: id, related: id,
  invitation: id, createdAt: { type: Date, default: Date.now }
});
event.index({ school: 1, createdAt: -1, _id: -1 });
event.index({ school: 1, action: 1 });

module.exports = {
  Branch: mongoose.model('CompanyBranch', branch),
  Invitation: mongoose.model('CompanyCampusInvitation', invitation),
  Event: mongoose.model('CompanyCampusEvent', event)
};
