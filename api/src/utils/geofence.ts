export interface OfficeGeo {
  id: string;
  name: string;
  latitude: number;
  longitude: number;
  radiusMeters: number;
}

export interface GeofenceCheckResult {
  allowed: boolean;
  nearestOffice: OfficeGeo | null;
  distanceMeters: number | null;
}

export function haversineDistanceMeters(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 6371000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function evaluateGeofence(
  lat: number,
  lng: number,
  offices: OfficeGeo[]
): GeofenceCheckResult {
  if (offices.length === 0) {
    return { allowed: false, nearestOffice: null, distanceMeters: null };
  }

  let nearestOffice: OfficeGeo | null = null;
  let minDistance = Infinity;
  let matchedOffice: OfficeGeo | null = null;
  let matchedDistance = Infinity;

  for (const office of offices) {
    const dist = haversineDistanceMeters(lat, lng, office.latitude, office.longitude);
    if (dist < minDistance) {
      minDistance = dist;
      nearestOffice = office;
    }
    if (dist <= office.radiusMeters && dist < matchedDistance) {
      matchedDistance = dist;
      matchedOffice = office;
    }
  }

  if (matchedOffice) {
    return {
      allowed: true,
      nearestOffice: matchedOffice,
      distanceMeters: Math.round(matchedDistance * 100) / 100,
    };
  }

  return {
    allowed: false,
    nearestOffice,
    distanceMeters: nearestOffice ? Math.round(minDistance * 100) / 100 : null,
  };
}
