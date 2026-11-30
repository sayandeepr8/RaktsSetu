const asyncHandler = require('express-async-handler');
const Hospital = require('../models/Hospital');
const User = require('../models/User');

// @desc    Register a new hospital
// @route   POST /api/hospitals
// @access  Private (hospital_admin, super_admin)
const createHospital = asyncHandler(async (req, res) => {
  const {
    name,
    type,
    registrationNumber,
    address,
    longitude,
    latitude,
    contactNumber,
    emergencyContactNumber,
    email,
    operatingHours,
    facilities,
    hasBloodBank,
  } = req.body;

  if (longitude === undefined || latitude === undefined) {
    res.status(400);
    throw new Error('longitude and latitude are required');
  }

  const hospital = await Hospital.create({
    name,
    type,
    registrationNumber,
    address,
    location: { type: 'Point', coordinates: [longitude, latitude] },
    contactNumber,
    emergencyContactNumber,
    email,
    operatingHours,
    facilities,
    hasBloodBank,
    createdBy: req.user._id,
  });

  // Link this hospital to the creating admin's account
  if (req.user.role === 'hospital_admin') {
    req.user.managedEntity = { entityType: 'Hospital', entityId: hospital._id };
    await req.user.save();
  }

  res.status(201).json({ success: true, data: hospital });
});

// @desc    Get all hospitals (basic list, paginated)
// @route   GET /api/hospitals
// @access  Public
const getHospitals = asyncHandler(async (req, res) => {
  const page = parseInt(req.query.page, 10) || 1;
  const limit = parseInt(req.query.limit, 10) || 20;
  const filter = { isActive: true };
  if (req.query.city) filter['address.city'] = new RegExp(req.query.city, 'i');
  if (req.query.type) filter.type = req.query.type;

  const [hospitals, total] = await Promise.all([
    Hospital.find(filter)
      .skip((page - 1) * limit)
      .limit(limit)
      .sort('-createdAt'),
    Hospital.countDocuments(filter),
  ]);

  res.json({
    success: true,
    data: hospitals,
    pagination: { page, limit, total, pages: Math.ceil(total / limit) },
  });
});

// @desc    Get single hospital by ID
// @route   GET /api/hospitals/:id
// @access  Public
const getHospitalById = asyncHandler(async (req, res) => {
  const hospital = await Hospital.findById(req.params.id);
  if (!hospital) {
    res.status(404);
    throw new Error('Hospital not found');
  }
  res.json({ success: true, data: hospital });
});

// @desc    Update a hospital
// @route   PUT /api/hospitals/:id
// @access  Private (owning hospital_admin, super_admin)
const updateHospital = asyncHandler(async (req, res) => {
  const hospital = await Hospital.findById(req.params.id);
  if (!hospital) {
    res.status(404);
    throw new Error('Hospital not found');
  }

  const isOwner =
    req.user.managedEntity?.entityType === 'Hospital' &&
    req.user.managedEntity?.entityId?.toString() === hospital._id.toString();

  if (!isOwner && req.user.role !== 'super_admin') {
    res.status(403);
    throw new Error('Not authorized to update this hospital');
  }

  const updatable = [
    'name',
    'address',
    'contactNumber',
    'emergencyContactNumber',
    'email',
    'operatingHours',
    'facilities',
    'hasBloodBank',
    'isActive',
  ];
  updatable.forEach((field) => {
    if (req.body[field] !== undefined) hospital[field] = req.body[field];
  });

  if (req.body.longitude !== undefined && req.body.latitude !== undefined) {
    hospital.location = {
      type: 'Point',
      coordinates: [req.body.longitude, req.body.latitude],
    };
  }

  await hospital.save();
  res.json({ success: true, data: hospital });
});

// @desc    Delete (deactivate) a hospital
// @route   DELETE /api/hospitals/:id
// @access  Private (super_admin only)
const deleteHospital = asyncHandler(async (req, res) => {
  const hospital = await Hospital.findById(req.params.id);
  if (!hospital) {
    res.status(404);
    throw new Error('Hospital not found');
  }
  hospital.isActive = false;
  await hospital.save();
  res.json({ success: true, message: 'Hospital deactivated' });
});

module.exports = {
  createHospital,
  getHospitals,
  getHospitalById,
  updateHospital,
  deleteHospital,
};
