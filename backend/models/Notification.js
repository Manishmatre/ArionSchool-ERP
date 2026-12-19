const mongoose = require('mongoose');

const notificationSchema = new mongoose.Schema({
  title: {
    type: String,
    required: [true, 'Please provide notification title'],
    trim: true
  },
  message: {
    type: String,
    required: [true, 'Please provide notification message']
  },
  type: {
    type: String,
    enum: ['info', 'success', 'warning', 'error', 'announcement'],
    default: 'info'
  },
  category: {
    type: String,
    enum: ['exam', 'fee', 'course', 'general', 'admission', 'certificate', 'attendance'],
    default: 'general'
  },
  recipients: {
    type: String,
    enum: ['all', 'students', 'franchise_admins', 'school_admins', 'specific_users', 'specific_franchise'],
    required: true
  },
  specificUsers: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  }],
  specificFranchise: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Franchise'
  },
  sendVia: {
    email: {
      type: Boolean,
      default: false
    },
    push: {
      type: Boolean,
      default: true
    },
    sms: {
      type: Boolean,
      default: false
    }
  },
  link: {
    type: String,
    default: ''
  },
  priority: {
    type: String,
    enum: ['low', 'medium', 'high', 'urgent'],
    default: 'medium'
  },
  origin: { type: String, enum: ['school', 'company', 'system'] },
  school: { type: mongoose.Schema.Types.ObjectId, ref: 'SchoolCampus' },
  version: { type: Number, default: 0 },
  author: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  archivedAt: Date,
  archivedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  failure: String,
  scheduledFor: Date,
  sentAt: Date,
  status: {
    type: String,
    enum: ['draft', 'scheduled', 'sent', 'failed', 'template'],
    default: 'draft'
  },
  isPlatformGlobal: {
    type: Boolean,
    default: false
  },
  readBy: [{
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },
    readAt: Date
  }],
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  createdAt: {
    type: Date,
    default: Date.now
  },
  updatedAt: {
    type: Date,
    default: Date.now
  }
});

notificationSchema.index({ origin: 1, school: 1, archivedAt: 1, status: 1, sentAt: -1 });
notificationSchema.index({ status: 1, archivedAt: 1, scheduledFor: 1 });

// Update timestamp on save
notificationSchema.pre('save', function(next) {
  this.updatedAt = Date.now();
  next();
});

module.exports = mongoose.model('Notification', notificationSchema);
