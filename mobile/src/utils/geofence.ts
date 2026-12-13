export interface OfficeLocation {
  id: string;
  name: string;
  address: string;
  latitude: number;
  longitude: number;
  radiusMeters: number;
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

export function findNearestOffice(lat: number, lng: number, offices: OfficeLocation[]) {
  let nearest: OfficeLocation | null = null;
  let minDistance = Infinity;
  for (const office of offices) {
    const d = haversineDistanceMeters(lat, lng, office.latitude, office.longitude);
    if (d < minDistance) {
      minDistance = d;
      nearest = office;
    }
  }
  if (!nearest) {
    return { nearest: null, distanceMeters: null, isInside: false };
  }
  return {
    nearest,
    distanceMeters: Math.round(minDistance),
    isInside: minDistance <= nearest.radiusMeters,
  };
}
