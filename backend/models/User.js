const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const userSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'Please provide a name'],
    trim: true
  },
  email: {
    type: String,
    required: [true, 'Please provide an email'],
    unique: true,
    lowercase: true,
    trim: true,
    match: [/^\w+([.-]?\w+)*@\w+([.-]?\w+)*(\.\w{2,3})+$/, 'Please provide a valid email']
  },
  mobile: {
    type: String,
    unique: true,
    sparse: true,
    validate: {
      validator: function(v) {
        return !v || /^[0-9]{10}$/.test(v);
      },
      message: 'Please provide a valid 10-digit mobile number'
    }
  },
  googleId: {
    type: String,
    sparse: true
  },
  password: {
    type: String,
    required: [true, 'Please provide a password'],
    minlength: 6,
    select: false
  },
  role: {
    type: String,
    enum: [
      'student',
      'parent',
      'teacher',
      'class_teacher',
      'principal',
      'vice_principal',
      'accountant',
      'admission_officer',
      'hr_manager',
      'transport_manager',
      'librarian',
      'security_staff',
      'school_admin',
      'school_owner',
      'franchise_admin',
      'super_admin',
      'company_employee'
    ],
    default: 'student'
  },
  company: {
    type: new mongoose.Schema({
      job: String, department: String, designation: String, permissions: [String],
      roles: [String], added: [String], excluded: [String]
    }, { _id: false }),
    default: undefined
  },
  inviteHash: { type: String, select: false },
  inviteExpires: { type: Date, select: false },
  permissions: [{
    type: String,
    trim: true
  }],
  linkedStudents: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Student'
  }],
  username: {
    type: String,
    unique: true,
    sparse: true,
    trim: true
  },
  franchise: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Franchise'
  },
  profileImage: {
    type: String,
    default: ''
  },
  profilePicture: {
    type: String,
    default: ''
  },
  address: {
    street: String,
    city: String,
    state: String,
    pincode: String,
    country: { type: String, default: 'India' }
  },
  mutePlatformAnnouncements: { type: Boolean, default: false },
  isActive: {
    type: Boolean,
    default: true
  },
  resetPasswordToken: {
    type: String,
    select: false
  },
  resetPasswordExpire: {
    type: Date,
    select: false
  },
  tokenVersion: {
    type: Number,
    default: 0,
    min: 0
  },
  createdAt: {
    type: Date,
    default: Date.now
  }
});

// Never serialize credentials, including newly created or explicitly selected fields.
userSchema.set('toJSON', { transform(_doc, value) {
  for (const key of ['password', 'inviteHash', 'inviteExpires', 'resetPasswordToken', 'resetPasswordExpire', 'tokenVersion', 'googleId']) delete value[key];
  return value;
} });

// Keep password replacement and session revocation in the same conditional write.
userSchema.statics.replacePassword = async function (filter, password) {
  const hash = await bcrypt.hash(password, 10);
  return this.findOneAndUpdate({ ...filter, isActive: true }, {
    $set: { password: hash },
    $inc: { tokenVersion: 1 },
    $unset: { resetPasswordToken: 1, resetPasswordExpire: 1 }
  }, { new: true });
};

// Admin edits must invalidate sessions too, including disable/re-enable cycles.
userSchema.pre('save', function () {
  if (!this.isNew && ['password', 'role', 'franchise', 'isActive', 'email'].some(key => this.isModified(key))) {
    this.$inc('tokenVersion', 1);
    this.set('resetPasswordToken', undefined);
    this.set('resetPasswordExpire', undefined);
    this.markModified('resetPasswordToken');
    this.markModified('resetPasswordExpire');
  }
});

// Hash password before saving
userSchema.pre('save', async function(next) {
  if (!this.isModified('password')) return next();
  const salt = await bcrypt.genSalt(10);
  this.password = await bcrypt.hash(this.password, salt);
  next();
});

// Company platform supports multiple super_admin operators (managed via Platform Console)

// Compare password method
userSchema.methods.comparePassword = async function(enteredPassword) {
  return await bcrypt.compare(enteredPassword, this.password);
};

userSchema.index(
  { email: 1 },
  {
    unique: true,
    collation: { locale: 'en', strength: 2 }
  }
);

module.exports = mongoose.model('User', userSchema);
