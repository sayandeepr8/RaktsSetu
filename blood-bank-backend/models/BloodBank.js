const mongoose = require('mongoose');

const bloodBankSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    type: { type: String, enum: ['government', 'private', 'ngo'], required: true },
    licenseNumber: { type: String, required: true, unique: true },
    linkedHospital: { type: mongoose.Schema.Types.ObjectId, ref: 'Hospital', default: null },
    address: {
      line1: String,
      city: String,
      state: String,
      pincode: String,
      country: { type: String, default: 'India' },
    },
    location: {
      type: { type: String, enum: ['Point'], default: 'Point' },
      coordinates: { type: [Number], required: true, index: '2dsphere' },
    },
    contactNumber: { type: String, required: true },
    email: { type: String, lowercase: true, trim: true },
    operatingHours: {
      is24x7: { type: Boolean, default: false },
      openTime: String,
      closeTime: String,
    },
    isVerified: { type: Boolean, default: false },
    isActive: { type: Boolean, default: true },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

bloodBankSchema.index({ location: '2dsphere' });
bloodBankSchema.index({ name: 'text', 'address.city': 'text' });

module.exports = mongoose.model('BloodBank', bloodBankSchema);
