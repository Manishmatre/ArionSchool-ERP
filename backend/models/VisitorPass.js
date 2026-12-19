const mongoose = require('mongoose');

const visitorPassSchema = new mongoose.Schema({
  passNumber: {
    type: String,
    unique: true
  },
  visitorName: {
    type: String,
    required: [true, 'Please provide visitor name'],
    trim: true
  },
  mobileNumber: {
    type: String,
    required: [true, 'Please provide visitor mobile number'],
    trim: true
  },
  photo: String,
  idProofType: {
    type: String,
    enum: ['aadhaar', 'voter_id', 'driving_license', 'pan_card', 'other'],
    default: 'aadhaar'
  },
  idProofNumber: String,
  purpose: {
    type: String,
    required: [true, 'Please provide purpose of visit'],
    trim: true
  },
  visitingPersonType: {
    type: String,
    enum: ['student', 'staff', 'principal', 'admin', 'general'],
    default: 'staff'
  },
  student: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Student'
  },
  staff: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Staff'
  },
  personToMeet: String,
  franchise: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Franchise',
    required: true
  },
  checkInTime: {
    type: Date,
    default: Date.now
  },
  checkOutTime: Date,
  numberOfPersons: {
    type: Number,
    default: 1
  },
  status: {
    type: String,
    enum: ['inside', 'checked_out', 'denied'],
    default: 'inside'
  },
  issuedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  remarks: String
}, { timestamps: true });

// Generate independently of other schools and concurrent check-ins.
visitorPassSchema.pre('validate', function () {
  if (this.isNew) this.passNumber = 'VPASS-' + new Date().getFullYear() + '-' + this._id.toString().toUpperCase();
});

visitorPassSchema.index({ franchise: 1, status: 1 });
visitorPassSchema.index({ mobileNumber: 1 });

module.exports = mongoose.model('VisitorPass', visitorPassSchema);
