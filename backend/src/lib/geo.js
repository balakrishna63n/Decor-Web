// DEBT-05: Shared geolocation and distance helpers used by RFQs and slot locks

export const EARTH_RADIUS_KM = 6371;

export const DISTANCE_FALLBACK_KM = Object.freeze({
  EXACT_PINCODE: 2,
  PINCODE_PREFIX: 8,
  SAME_CITY: 12,
});

export function haversineKm(lat1, lon1, lat2, lon2) {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(EARTH_RADIUS_KM * c * 10) / 10;
}

export function calculateVenueToDecoratorDistanceKm(
  venue,
  decorator,
  { fallback = null, matchCityTokens = false } = {}
) {
  const decLat =
    typeof decorator.lat === "number"
      ? decorator.lat
      : typeof decorator.latitude === "number"
      ? decorator.latitude
      : null;
  const decLng =
    typeof decorator.lng === "number"
      ? decorator.lng
      : typeof decorator.longitude === "number"
      ? decorator.longitude
      : null;

  if (
    venue.lat !== null &&
    venue.lng !== null &&
    decLat !== null &&
    decLng !== null &&
    !Number.isNaN(venue.lat) &&
    !Number.isNaN(venue.lng) &&
    !Number.isNaN(decLat) &&
    !Number.isNaN(decLng)
  ) {
    return haversineKm(venue.lat, venue.lng, decLat, decLng);
  }

  const decPin = typeof decorator.pincode === "string" ? decorator.pincode.trim() : "";
  const decPins = Array.isArray(decorator.pincodes)
    ? decorator.pincodes.map((p) => String(p).trim())
    : [];

  if (venue.pincode && (decPin === venue.pincode || decPins.includes(venue.pincode))) {
    return DISTANCE_FALLBACK_KM.EXACT_PINCODE;
  }
  if (
    venue.pincode &&
    venue.pincode.length >= 3 &&
    decPin.length >= 3 &&
    decPin.slice(0, 3) === venue.pincode.slice(0, 3)
  ) {
    return DISTANCE_FALLBACK_KM.PINCODE_PREFIX;
  }

  const decCity = typeof decorator.city === "string" ? decorator.city.trim().toLowerCase() : "";
  const vCity = typeof venue.city === "string" ? venue.city.trim().toLowerCase() : "";
  if (vCity && decCity) {
    if (decCity === vCity || decCity.includes(vCity) || vCity.includes(decCity)) {
      return DISTANCE_FALLBACK_KM.SAME_CITY;
    }
    if (matchCityTokens) {
      const decTokens = decCity.split(/[\s,.-]+/).filter((t) => t.length >= 3);
      const vTokens = vCity.split(/[\s,.-]+/).filter((t) => t.length >= 3);
      if (decTokens.some((t) => vTokens.includes(t))) {
        return DISTANCE_FALLBACK_KM.SAME_CITY;
      }
    }
  }

  return fallback;
}
