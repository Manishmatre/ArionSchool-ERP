const mongoose = require('mongoose');

const studentTransportAllocationSchema = new mongoose.Schema({
  student: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Student',
    required: [true, 'Student reference is required']
  },
  route: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'TransportRoute',
    required: [true, 'Transport route reference is required']
  },
  vehicle: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Vehicle'
  },
  stopName: {
    type: String,
    required: [true, 'Stop name is required'],
    trim: true
  },
  pickupTime: {
    type: String,
    trim: true
  },
  dropTime: {
    type: String,
    trim: true
  },
  monthlyFee: {
    type: Number,
    default: 0
  },
  academicSession: {
    type: String,
    trim: true
  },
  startDate: {
    type: Date,
    default: Date.now
  },
  endDate: {
    type: Date
  },
  status: {
    type: String,
    enum: ['active', 'inactive', 'cancelled'],
    default: 'active'
  },
  franchise: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Franchise',
    required: true
  },
  notes: {
    type: String,
    trim: true
  }
}, { timestamps: true });

studentTransportAllocationSchema.index({ franchise: 1, student: 1 });
studentTransportAllocationSchema.index({ franchise: 1, route: 1 });
studentTransportAllocationSchema.index({ franchise: 1, status: 1 });

module.exports = mongoose.model('StudentTransportAllocation', studentTransportAllocationSchema);
