const mongoose = require('mongoose');

const studentMarkSchema = new mongoose.Schema({
  exam: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'SchoolExam',
    required: true
  },
  student: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Student',
    required: true
  },
  schoolClass: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'SchoolClass',
    required: true
  },
  section: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Section'
  },
  subject: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Subject',
    required: true
  },
  franchise: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Franchise',
    required: true
  },
  theoryMarks: { type: Number, min: 0 },
  practicalMarks: { type: Number, min: 0 },
  maxTheoryMarks: { type: Number, min: 0 },
  gradingScale: String,
  marksObtained: {
    type: Number,
    required: true,
    min: 0
  },
  maxMarks: {
    type: Number,
    default: 100
  },
  passMarks: {
    type: Number,
    default: 33
  },
  percentage: Number,
  grade: String,
  isPassed: Boolean,
  isAbsent: {
    type: Boolean,
    default: false
  },
  enteredBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  remarks: String
}, { timestamps: true });

// Auto calculate percentage, pass status, and CBSE 9-point grade
studentMarkSchema.pre('save', function (next) {
  if (this.isAbsent) {
    this.marksObtained = 0;
    this.percentage = 0;
    this.grade = 'AB';
    this.isPassed = false;
    return next();
  }

  const max = this.maxMarks || 100;
  this.percentage = Math.round(((this.marksObtained / max) * 100) * 10) / 10;
  this.isPassed = this.marksObtained >= (this.passMarks ?? 33);

  this.grade = this.gradingScale === 'percentage_standard' ? this.percentage + '%' : gradeFor(this.percentage);
  next();
});

function gradeFor(p) {
  const scale = [[91, 'A1'], [81, 'A2'], [71, 'B1'], [61, 'B2'], [51, 'C1'], [41, 'C2'], [33, 'D'], [21, 'E1']];
  return scale.find(([minimum]) => p >= minimum)?.[1] || 'E2';
}
studentMarkSchema.statics.gradeFor = gradeFor;

studentMarkSchema.index({ exam: 1, student: 1, subject: 1 }, { unique: true });
studentMarkSchema.index({ schoolClass: 1, section: 1, exam: 1 });

module.exports = mongoose.model('StudentMark', studentMarkSchema);
