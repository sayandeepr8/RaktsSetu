const asyncHandler = require('express-async-handler');
const DonationRequest = require('../models/DonationRequest');

// @desc    Create an emergency blood donation request
// @route   POST /api/requests
// @access  Private
const createRequest = asyncHandler(async (req, res) => {
  const {
    patientName,
    bloodGroup,
    unitsNeeded,
    urgency,
    targetFacilityType,
    targetFacility,
    contactNumber,
    longitude,
    latitude,
    notes,
  } = req.body;

  const request = await DonationRequest.create({
    requestedBy: req.user._id,
    patientName,
    bloodGroup,
    unitsNeeded,
    urgency,
    targetFacilityType,
    targetFacility,
    contactNumber,
    location:
      longitude !== undefined && latitude !== undefined
        ? { type: 'Point', coordinates: [longitude, latitude] }
        : undefined,
    notes,
  });

  res.status(201).json({ success: true, data: request });
});

// @desc    Get requests created by the logged-in user
// @route   GET /api/requests/mine
// @access  Private
const getMyRequests = asyncHandler(async (req, res) => {
  const requests = await DonationRequest.find({ requestedBy: req.user._id }).sort('-createdAt');
  res.json({ success: true, data: requests });
});

// @desc    Update request status (fulfilled/cancelled)
// @route   PUT /api/requests/:id/status
// @access  Private (request owner or admin)
const updateRequestStatus = asyncHandler(async (req, res) => {
  const { status } = req.body;
  if (!['open', 'fulfilled', 'cancelled', 'expired'].includes(status)) {
    res.status(400);
    throw new Error('Invalid status');
  }

  const request = await DonationRequest.findById(req.params.id);
  if (!request) {
    res.status(404);
    throw new Error('Request not found');
  }

  const isOwner = request.requestedBy.toString() === req.user._id.toString();
  if (!isOwner && req.user.role !== 'super_admin') {
    res.status(403);
    throw new Error('Not authorized to update this request');
  }

  request.status = status;
  await request.save();
  res.json({ success: true, data: request });
});

// @desc    List open requests near a location (for hospitals/blood banks/donors to see)
// @route   GET /api/requests/nearby
// @access  Public
const getNearbyOpenRequests = asyncHandler(async (req, res) => {
  const { latitude, longitude, radiusKm, bloodGroup } = req.query;
  if (latitude === undefined || longitude === undefined) {
    res.status(400);
    throw new Error('latitude and longitude are required');
  }

  const filter = {
    status: 'open',
    location: {
      $nearSphere: {
        $geometry: {
          type: 'Point',
          coordinates: [parseFloat(longitude), parseFloat(latitude)],
        },
        $maxDistance: (radiusKm ? parseFloat(radiusKm) : 25) * 1000,
      },
    },
  };
  if (bloodGroup) filter.bloodGroup = bloodGroup;

  const requests = await DonationRequest.find(filter).limit(50);
  res.json({ success: true, count: requests.length, data: requests });
});

module.exports = { createRequest, getMyRequests, updateRequestStatus, getNearbyOpenRequests };
