const mongoose = require('mongoose');

const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];

const bloodInventorySchema = new mongoose.Schema(
  {
    facilityType: { type: String, enum: ['Hospital', 'BloodBank'], required: true },
    facility: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
      refPath: 'facilityType',
    },
    bloodGroup: { type: String, enum: BLOOD_GROUPS, required: true },
    unitsAvailable: { type: Number, required: true, default: 0, min: 0 },
    // Convenience flag derived from unitsAvailable, kept for fast querying
    status: {
      type: String,
      enum: ['available', 'low', 'unavailable'],
      default: 'unavailable',
    },
    lastUpdatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

// One inventory record per (facility, bloodGroup)
bloodInventorySchema.index({ facility: 1, bloodGroup: 1 }, { unique: true });

bloodInventorySchema.pre('save', function (next) {
  if (this.unitsAvailable <= 0) this.status = 'unavailable';
  else if (this.unitsAvailable <= 5) this.status = 'low';
  else this.status = 'available';
  next();
});

module.exports = mongoose.model('BloodInventory', bloodInventorySchema);
module.exports.BLOOD_GROUPS = BLOOD_GROUPS;
