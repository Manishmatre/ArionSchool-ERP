const mongoose = require('mongoose');

const subscriptionPlanSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'Please provide plan name (e.g. Starter, Growth, Enterprise)'],
    trim: true,
    unique: true
  },
  code: {
    type: String,
    required: [true, 'Please provide unique plan code (e.g. PLAN_STARTER)'],
    unique: true,
    uppercase: true,
    trim: true
  },
  description: {
    type: String,
    trim: true,
    default: ''
  },
  billingCycle: {
    type: String,
    enum: ['monthly', 'quarterly', 'annual', 'lifetime'],
    default: 'annual'
  },
  price: {
    type: Number,
    required: [true, 'Please specify plan price (INR)'],
    min: [0, 'Price cannot be negative'],
    default: 0
  },
  currency: {
    type: String,
    default: 'INR'
  },
  maxStudents: {
    min: 0, validate: Number.isSafeInteger,
    type: Number,
    required: [true, 'Please specify student capacity limit (0 for unlimited)'],
    default: 500
  },
  maxCampuses: {
    min: 1, validate: Number.isSafeInteger,
    type: Number,
    default: 1
  },
  maxStaff: {
    min: 0, validate: Number.isSafeInteger,
    type: Number,
    default: 50
  },
  storageLimitGb: {
    min: 1, validate: Number.isSafeInteger,
    type: Number,
    default: 10
  },
  // Absent means preserve the module settings of pre-entitlement customers.
  allowedModules: { type: [String], default: undefined },
  features: [{
    type: String,
    trim: true
  }],
  trialDays: {
    min: 0, validate: Number.isSafeInteger,
    type: Number,
    default: 14
  },
  // Commercial terms are private until explicitly published by the company.
  isPublic: { type: Boolean, default: false },
  isPopular: {
    type: Boolean,
    default: false
  },
  isActive: {
    type: Boolean,
    default: true
  }
}, {
  timestamps: true
});

subscriptionPlanSchema.index({ isActive: 1 });

module.exports = mongoose.model('SubscriptionPlan', subscriptionPlanSchema);
