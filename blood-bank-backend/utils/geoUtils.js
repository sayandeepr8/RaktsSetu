// Haversine formula: distance in kilometers between two lat/lng points
function haversineDistanceKm(lat1, lon1, lat2, lon2) {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const R = 6371; // Earth radius in km
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

// Builds a MongoDB $geoNear-compatible / $nearSphere query fragment
function nearSphereQuery(longitude, latitude, maxDistanceKm = 25) {
  return {
    location: {
      $nearSphere: {
        $geometry: { type: 'Point', coordinates: [longitude, latitude] },
        $maxDistance: maxDistanceKm * 1000, // meters
      },
    },
  };
}

module.exports = { haversineDistanceKm, nearSphereQuery };
