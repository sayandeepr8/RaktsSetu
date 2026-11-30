const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    password: { type: String, required: true, minlength: 6, select: false },
    phone: { type: String, trim: true },
    role: {
      type: String,
      enum: ['user', 'hospital_admin', 'bloodbank_admin', 'super_admin'],
      default: 'user',
    },
    bloodGroup: {
      type: String,
      enum: ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-', null],
      default: null,
    },
    // Linked entity if this user manages a Hospital or BloodBank
    managedEntity: {
      entityType: { type: String, enum: ['Hospital', 'BloodBank', null], default: null },
      entityId: { type: mongoose.Schema.Types.ObjectId, refPath: 'managedEntity.entityType' },
    },
    isVerified: { type: Boolean, default: false },
    isActive: { type: Boolean, default: true },
    preferredLanguage: { type: String, default: 'en' },
  },
  { timestamps: true }
);

userSchema.pre('save', async function (next) {
  if (!this.isModified('password')) return next();
  const salt = await bcrypt.genSalt(10);
  this.password = await bcrypt.hash(this.password, salt);
  next();
});

userSchema.methods.comparePassword = async function (candidatePassword) {
  return bcrypt.compare(candidatePassword, this.password);
};

module.exports = mongoose.model('User', userSchema);
