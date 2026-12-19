const { Schema } = require('mongoose');
const item = {
  key: { type: String, required: true },
  amountPaise: { type: Number, required: true, min: 1, validate: Number.isSafeInteger }
};
const addOns = { type: [new Schema(item, { _id: false })], default: undefined };
const periods = { type: [new Schema({ ...item, start: { type: Date, required: true }, end: Date }, { _id: false })], default: undefined };
module.exports = { addOns, periods };
