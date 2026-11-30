const asyncHandler = require('express-async-handler');
const Hospital = require('../models/Hospital');
const BloodBank = require('../models/BloodBank');
const BloodInventory = require('../models/BloodInventory');
const { haversineDistanceKm } = require('../utils/geoUtils');
const { summarizeSearchResults } = require('../utils/geminiService');

/**
 * Shared core: given lat/lng/bloodGroup/radius, returns a merged, sorted
 * list of hospitals and blood banks with distance + availability attached.
 */
async function findFacilities({ latitude, longitude, bloodGroup, radiusKm = 25, includeHospitals = true, includeBloodBanks = true }) {
  const maxDistanceMeters = radiusKm * 1000;

  const geoStage = {
    location: {
      $nearSphere: {
        $geometry: { type: 'Point', coordinates: [longitude, latitude] },
        $maxDistance: maxDistanceMeters,
      },
    },
    isActive: true,
  };

  const [hospitals, bloodBanks] = await Promise.all([
    includeHospitals ? Hospital.find(geoStage).limit(50) : [],
    includeBloodBanks ? BloodBank.find(geoStage).limit(50) : [],
  ]);

  const hospitalIds = hospitals.map((h) => h._id);
  const bloodBankIds = bloodBanks.map((b) => b._id);

  const inventoryFilter = { bloodGroup };
  const [hospitalInventory, bloodBankInventory] = await Promise.all([
    BloodInventory.find({
      ...inventoryFilter,
      facilityType: 'Hospital',
      facility: { $in: hospitalIds },
    }),
    BloodInventory.find({
      ...inventoryFilter,
      facilityType: 'BloodBank',
      facility: { $in: bloodBankIds },
    }),
  ]);

  const hospitalInvMap = new Map(hospitalInventory.map((i) => [i.facility.toString(), i]));
  const bloodBankInvMap = new Map(bloodBankInventory.map((i) => [i.facility.toString(), i]));

  const results = [];

  hospitals.forEach((h) => {
    const inv = hospitalInvMap.get(h._id.toString());
    const distanceKm = haversineDistanceKm(
      latitude,
      longitude,
      h.location.coordinates[1],
      h.location.coordinates[0]
    );
    results.push({
      facilityType: 'Hospital',
      id: h._id,
      name: h.name,
      hospitalType: h.type,
      distanceKm: Math.round(distanceKm * 10) / 10,
      bloodGroup,
      unitsAvailable: inv ? inv.unitsAvailable : 0,
      availabilityStatus: inv ? inv.status : 'unavailable',
      contactNumber: h.emergencyContactNumber || h.contactNumber,
      address: h.address,
      operatingHours: h.operatingHours,
      hasBloodBank: h.hasBloodBank,
    });
  });

  bloodBanks.forEach((b) => {
    const inv = bloodBankInvMap.get(b._id.toString());
    const distanceKm = haversineDistanceKm(
      latitude,
      longitude,
      b.location.coordinates[1],
      b.location.coordinates[0]
    );
    results.push({
      facilityType: 'BloodBank',
      id: b._id,
      name: b.name,
      bloodBankType: b.type,
      distanceKm: Math.round(distanceKm * 10) / 10,
      bloodGroup,
      unitsAvailable: inv ? inv.unitsAvailable : 0,
      availabilityStatus: inv ? inv.status : 'unavailable',
      contactNumber: b.contactNumber,
      address: b.address,
      operatingHours: b.operatingHours,
    });
  });

  // Sort: available first, then by units desc, then by distance asc
  const statusRank = { available: 0, low: 1, unavailable: 2 };
  results.sort((a, b) => {
    if (statusRank[a.availabilityStatus] !== statusRank[b.availabilityStatus]) {
      return statusRank[a.availabilityStatus] - statusRank[b.availabilityStatus];
    }
    if (b.unitsAvailable !== a.unitsAvailable) return b.unitsAvailable - a.unitsAvailable;
    return a.distanceKm - b.distanceKm;
  });

  return results;
}

// @desc    Search hospitals/blood banks by blood group + location
// @route   GET /api/search?bloodGroup=O+&latitude=..&longitude=..&radiusKm=25
// @access  Public
const searchByBloodGroup = asyncHandler(async (req, res) => {
  const { bloodGroup, latitude, longitude, radiusKm, type } = req.query;

  if (!bloodGroup || latitude === undefined || longitude === undefined) {
    res.status(400);
    throw new Error('bloodGroup, latitude and longitude are required query parameters');
  }

  const results = await findFacilities({
    latitude: parseFloat(latitude),
    longitude: parseFloat(longitude),
    bloodGroup,
    radiusKm: radiusKm ? parseFloat(radiusKm) : 25,
    includeHospitals: type !== 'bloodbank',
    includeBloodBanks: type !== 'hospital',
  });

  res.json({ success: true, count: results.length, data: results });
});

// @desc    Search + get an AI-generated natural-language summary of results
// @route   POST /api/search/summary
// @access  Public
const searchWithAISummary = asyncHandler(async (req, res) => {
  const { bloodGroup, latitude, longitude, radiusKm, language } = req.body;

  if (!bloodGroup || latitude === undefined || longitude === undefined) {
    res.status(400);
    throw new Error('bloodGroup, latitude and longitude are required');
  }

  const results = await findFacilities({
    latitude: parseFloat(latitude),
    longitude: parseFloat(longitude),
    bloodGroup,
    radiusKm: radiusKm ? parseFloat(radiusKm) : 25,
  });

  const topResults = results.slice(0, 8);
  const summary = await summarizeSearchResults(topResults, bloodGroup, language || 'en');

  res.json({ success: true, count: results.length, data: topResults, aiSummary: summary });
});

module.exports = { searchByBloodGroup, searchWithAISummary, findFacilities };
