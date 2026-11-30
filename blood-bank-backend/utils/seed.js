/**
 * Seeds the database with a super admin, a couple of hospitals, and blood
 * banks with sample inventory — useful for local testing.
 * Run with: npm run seed
 */
require('dotenv').config();
const mongoose = require('mongoose');
const connectDB = require('../config/db');
const User = require('../models/User');
const Hospital = require('../models/Hospital');
const BloodBank = require('../models/BloodBank');
const BloodInventory = require('../models/BloodInventory');
const { BLOOD_GROUPS } = require('../models/BloodInventory');

async function seed() {
  await connectDB();

  console.log('Clearing existing demo data...');
  await Promise.all([
    User.deleteMany({ email: /demo\.com$/ }),
    Hospital.deleteMany({}),
    BloodBank.deleteMany({}),
    BloodInventory.deleteMany({}),
  ]);

  const admin = await User.create({
    name: 'Super Admin',
    email: 'admin@demo.com',
    password: 'password123',
    role: 'super_admin',
  });

  // Kolkata-area coordinates as sample data [longitude, latitude]
  const hospital = await Hospital.create({
    name: 'City General Hospital',
    type: 'government',
    registrationNumber: 'HOSP-001',
    address: { line1: 'Park Street', city: 'Kolkata', state: 'West Bengal', pincode: '700016' },
    location: { type: 'Point', coordinates: [88.3639, 22.5726] },
    contactNumber: '+91-33-1234-5678',
    emergencyContactNumber: '+91-33-1234-9999',
    operatingHours: { is24x7: true },
    facilities: ['ICU', 'Trauma Center'],
    hasBloodBank: true,
    isVerified: true,
    createdBy: admin._id,
  });

  const bloodBank = await BloodBank.create({
    name: 'Red Cross Blood Bank',
    type: 'ngo',
    licenseNumber: 'BB-001',
    linkedHospital: hospital._id,
    address: { line1: 'Salt Lake', city: 'Kolkata', state: 'West Bengal', pincode: '700091' },
    location: { type: 'Point', coordinates: [88.4147, 22.5761] },
    contactNumber: '+91-33-8765-4321',
    operatingHours: { is24x7: false, openTime: '08:00', closeTime: '20:00' },
    isVerified: true,
    createdBy: admin._id,
  });

  const sampleUnits = { 'O+': 12, 'O-': 3, 'A+': 8, 'A-': 0, 'B+': 6, 'B-': 1, 'AB+': 2, 'AB-': 0 };

  await BloodInventory.insertMany(
    BLOOD_GROUPS.map((bg) => ({
      facilityType: 'Hospital',
      facility: hospital._id,
      bloodGroup: bg,
      unitsAvailable: sampleUnits[bg],
      lastUpdatedBy: admin._id,
    }))
  );

  await BloodInventory.insertMany(
    BLOOD_GROUPS.map((bg) => ({
      facilityType: 'BloodBank',
      facility: bloodBank._id,
      bloodGroup: bg,
      unitsAvailable: Math.max(0, sampleUnits[bg] - 2),
      lastUpdatedBy: admin._id,
    }))
  );

  console.log('Seed complete:');
  console.log('  Admin login -> email: admin@demo.com / password: password123');
  console.log(`  Hospital: ${hospital.name} (${hospital._id})`);
  console.log(`  Blood Bank: ${bloodBank.name} (${bloodBank._id})`);

  await mongoose.connection.close();
  process.exit(0);
}

seed().catch((err) => {
  console.error(err);
  process.exit(1);
});
