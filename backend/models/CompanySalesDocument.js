const mongoose = require('mongoose');
const docSchema = new mongoose.Schema({
  lead: { type: mongoose.Schema.Types.ObjectId, required: true, index: true },
  name: String, bytes: { type: Buffer, required: true, select: false }
}, { timestamps: true });
module.exports = mongoose.model('CompanySalesDocument', docSchema);
