const mongoose = require('mongoose');

const platformConfigSchema = new mongoose.Schema({
  revision: { type: Number, default: 0 },
  singletonKey: {
    type: String,
    default: 'GLOBAL_PLATFORM_CONFIG',
    unique: true
  },
  companyName: {
    type: String,
    default: 'ArionexTech'
  },
  productName: {
    type: String,
    default: 'ArionSchool ERP'
  },
  primaryDomain: {
    type: String,
    default: 'arionschool.com'
  },
  appDomain: {
    type: String,
    default: 'app.arionschool.com'
  },
  adminConsoleDomain: {
    type: String,
    default: 'admin.arionschool.com'
  },
  supportEmail: {
    type: String,
    default: 'support@arionschool.com'
  },
  supportPhone: {
    type: String,
    default: '+91 761 400 2026'
  },
  maintenanceMode: {
    type: Boolean,
    default: false
  },
  maintenanceMessage: {
    type: String,
    default: 'ArionSchool ERP is undergoing scheduled maintenance. Please check back soon.'
  },
  defaultTrialDays: {
    type: Number,
    default: 14
  },
  allowSelfRegistration: {
    type: Boolean,
    default: true
  },
  defaultAiModel: {
    type: String,
    default: 'gpt-4o-mini'
  },
  razorpayMode: {
    type: String,
    enum: ['test', 'live'],
    default: 'test'
  },
  updatedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  }
}, {
  timestamps: true
});

require('../utils/productBranding').useBrandDefaults(platformConfigSchema, 'platform');

module.exports = mongoose.model('PlatformConfig', platformConfigSchema);

