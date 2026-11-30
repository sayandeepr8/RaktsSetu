const asyncHandler = require('express-async-handler');
const BloodBank = require('../models/BloodBank');
const BloodInventory = require('../models/BloodInventory');
const { BLOOD_GROUPS } = require('../models/BloodInventory');

// @desc    Register a new blood bank
// @route   POST /api/bloodbanks
// @access  Private (bloodbank_admin, super_admin)
const createBloodBank = asyncHandler(async (req, res) => {
  const {
    name,
    type,
    licenseNumber,
    linkedHospital,
    address,
    longitude,
    latitude,
    contactNumber,
    email,
    operatingHours,
  } = req.body;

  if (longitude === undefined || latitude === undefined) {
    res.status(400);
    throw new Error('longitude and latitude are required');
  }

  const bloodBank = await BloodBank.create({
    name,
    type,
    licenseNumber,
    linkedHospital: linkedHospital || null,
    address,
    location: { type: 'Point', coordinates: [longitude, latitude] },
    contactNumber,
    email,
    operatingHours,
    createdBy: req.user._id,
  });

  // Initialize empty inventory rows for all blood groups
  await BloodInventory.insertMany(
    BLOOD_GROUPS.map((bg) => ({
      facilityType: 'BloodBank',
      facility: bloodBank._id,
      bloodGroup: bg,
      unitsAvailable: 0,
      lastUpdatedBy: req.user._id,
    }))
  );

  if (req.user.role === 'bloodbank_admin') {
    req.user.managedEntity = { entityType: 'BloodBank', entityId: bloodBank._id };
    await req.user.save();
  }

  res.status(201).json({ success: true, data: bloodBank });
});

// @desc    Get all blood banks (paginated)
// @route   GET /api/bloodbanks
// @access  Public
const getBloodBanks = asyncHandler(async (req, res) => {
  const page = parseInt(req.query.page, 10) || 1;
  const limit = parseInt(req.query.limit, 10) || 20;
  const filter = { isActive: true };
  if (req.query.city) filter['address.city'] = new RegExp(req.query.city, 'i');

  const [bloodBanks, total] = await Promise.all([
    BloodBank.find(filter)
      .skip((page - 1) * limit)
      .limit(limit)
      .sort('-createdAt'),
    BloodBank.countDocuments(filter),
  ]);

  res.json({
    success: true,
    data: bloodBanks,
    pagination: { page, limit, total, pages: Math.ceil(total / limit) },
  });
});

// @desc    Get single blood bank with its full inventory
// @route   GET /api/bloodbanks/:id
// @access  Public
const getBloodBankById = asyncHandler(async (req, res) => {
  const bloodBank = await BloodBank.findById(req.params.id);
  if (!bloodBank) {
    res.status(404);
    throw new Error('Blood bank not found');
  }
  const inventory = await BloodInventory.find({
    facilityType: 'BloodBank',
    facility: bloodBank._id,
  }).sort('bloodGroup');

  res.json({ success: true, data: { ...bloodBank.toObject(), inventory } });
});

// @desc    Update a blood bank
// @route   PUT /api/bloodbanks/:id
// @access  Private (owning admin, super_admin)
const updateBloodBank = asyncHandler(async (req, res) => {
  const bloodBank = await BloodBank.findById(req.params.id);
  if (!bloodBank) {
    res.status(404);
    throw new Error('Blood bank not found');
  }

  const isOwner =
    req.user.managedEntity?.entityType === 'BloodBank' &&
    req.user.managedEntity?.entityId?.toString() === bloodBank._id.toString();

  if (!isOwner && req.user.role !== 'super_admin') {
    res.status(403);
    throw new Error('Not authorized to update this blood bank');
  }

  const updatable = ['name', 'address', 'contactNumber', 'email', 'operatingHours', 'isActive'];
  updatable.forEach((field) => {
    if (req.body[field] !== undefined) bloodBank[field] = req.body[field];
  });

  if (req.body.longitude !== undefined && req.body.latitude !== undefined) {
    bloodBank.location = {
      type: 'Point',
      coordinates: [req.body.longitude, req.body.latitude],
    };
  }

  await bloodBank.save();
  res.json({ success: true, data: bloodBank });
});

// @desc    Update inventory for a single blood group at a blood bank
// @route   PUT /api/bloodbanks/:id/inventory
// @access  Private (owning admin, super_admin)
const updateInventory = asyncHandler(async (req, res) => {
  const { bloodGroup, unitsAvailable } = req.body;

  if (!BLOOD_GROUPS.includes(bloodGroup)) {
    res.status(400);
    throw new Error('Invalid blood group');
  }
  if (unitsAvailable === undefined || unitsAvailable < 0) {
    res.status(400);
    throw new Error('unitsAvailable must be a non-negative number');
  }

  const bloodBank = await BloodBank.findById(req.params.id);
  if (!bloodBank) {
    res.status(404);
    throw new Error('Blood bank not found');
  }

  const isOwner =
    req.user.managedEntity?.entityType === 'BloodBank' &&
    req.user.managedEntity?.entityId?.toString() === bloodBank._id.toString();

  if (!isOwner && req.user.role !== 'super_admin') {
    res.status(403);
    throw new Error('Not authorized to update this blood bank inventory');
  }

  const record = await BloodInventory.findOneAndUpdate(
    { facilityType: 'BloodBank', facility: bloodBank._id, bloodGroup },
    { unitsAvailable, lastUpdatedBy: req.user._id },
    { new: true, upsert: true, runValidators: true }
  );

  res.json({ success: true, data: record });
});

module.exports = {
  createBloodBank,
  getBloodBanks,
  getBloodBankById,
  updateBloodBank,
  updateInventory,
};
