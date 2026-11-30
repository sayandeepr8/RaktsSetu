const mongoose = require('mongoose');

const hospitalSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    type: { type: String, enum: ['government', 'private'], required: true },
    registrationNumber: { type: String, required: true, unique: true },
    address: {
      line1: String,
      city: String,
      state: String,
      pincode: String,
      country: { type: String, default: 'India' },
    },
    location: {
      // GeoJSON Point: [longitude, latitude]
      type: { type: String, enum: ['Point'], default: 'Point' },
      coordinates: { type: [Number], required: true, index: '2dsphere' },
    },
    contactNumber: { type: String, required: true },
    emergencyContactNumber: { type: String },
    email: { type: String, lowercase: true, trim: true },
    operatingHours: {
      is24x7: { type: Boolean, default: false },
      openTime: String,
      closeTime: String,
    },
    facilities: [{ type: String }], // e.g. ICU, Trauma Center, Blood Bank Onsite
    hasBloodBank: { type: Boolean, default: false },
    isVerified: { type: Boolean, default: false },
    isActive: { type: Boolean, default: true },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

hospitalSchema.index({ location: '2dsphere' });
hospitalSchema.index({ name: 'text', 'address.city': 'text' });

module.exports = mongoose.model('Hospital', hospitalSchema);
