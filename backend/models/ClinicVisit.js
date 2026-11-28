const mongoose = require('mongoose');

const clinicVisitSchema = new mongoose.Schema({
  visitorType: {
    type: String,
    enum: ['student', 'staff', 'visitor'],
    default: 'student'
  },
  student: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Student'
  },
  staff: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Staff'
  },
  visitorName: {
    type: String,
    trim: true
  },
  franchise: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Franchise',
    required: true
  },
  visitDate: {
    type: Date,
    default: Date.now
  },
  complaints: [{
    type: String,
    trim: true
  }],
  symptoms: {
    type: String,
    trim: true
  },
  temperature: {
    type: String, // e.g. "99.4 °F"
    trim: true
  },
  bloodPressure: {
    type: String, // e.g. "118/76"
    trim: true
  },
  pulseRate: {
    type: String,
    trim: true
  },
  firstAidGiven: {
    type: String,
    trim: true
  },
  medicationAdministered: {
    type: String,
    trim: true
  },
  sentHome: {
    type: Boolean,
    default: false
  },
  parentsNotified: {
    type: Boolean,
    default: false
  },
  attendingNurseOrDoctor: {
    type: String,
    trim: true,
    default: 'School Nurse'
  },
  status: {
    type: String,
    enum: ['under_observation', 'discharged', 'sent_home', 'hospitalized'],
    default: 'discharged'
  },
  doctorNotes: {
    type: String,
    trim: true
  }
}, { timestamps: true });

clinicVisitSchema.index({ franchise: 1, visitDate: -1 });
clinicVisitSchema.index({ student: 1, visitDate: -1 });

module.exports = mongoose.model('ClinicVisit', clinicVisitSchema);
