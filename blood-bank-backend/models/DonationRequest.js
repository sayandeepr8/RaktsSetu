const mongoose = require('mongoose');

const donationRequestSchema = new mongoose.Schema(
  {
    requestedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    patientName: { type: String, required: true },
    bloodGroup: {
      type: String,
      enum: ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'],
      required: true,
    },
    unitsNeeded: { type: Number, required: true, min: 1 },
    urgency: { type: String, enum: ['critical', 'urgent', 'normal'], default: 'urgent' },
    targetFacilityType: { type: String, enum: ['Hospital', 'BloodBank'] },
    targetFacility: { type: mongoose.Schema.Types.ObjectId, refPath: 'targetFacilityType' },
    contactNumber: { type: String, required: true },
    location: {
      type: { type: String, enum: ['Point'], default: 'Point' },
      coordinates: { type: [Number] },
    },
    status: {
      type: String,
      enum: ['open', 'fulfilled', 'cancelled', 'expired'],
      default: 'open',
    },
    notes: String,
  },
  { timestamps: true }
);

donationRequestSchema.index({ location: '2dsphere' });

module.exports = mongoose.model('DonationRequest', donationRequestSchema);
