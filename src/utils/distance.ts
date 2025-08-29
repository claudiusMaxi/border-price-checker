export function calculateDistance(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

function toRad(deg: number): number {
  return deg * (Math.PI / 180);
}

export function calculateFuelCost(
  distanceKm: number,
  fuelPricePer100km: number = 8.5,
  returnTrip: boolean = true
): number {
  const totalDistance = returnTrip ? distanceKm * 2 : distanceKm;
  return (totalDistance / 100) * fuelPricePer100km;
}

export function calculateTotalTripCost(
  productPrice: number,
  distanceKm: number,
  fuelCostPer100km: number = 8.5
): number {
  const fuelCost = calculateFuelCost(distanceKm, fuelCostPer100km);
  return productPrice + fuelCost;
}

export function isWithinBorder(
  userLat: number,
  userLon: number,
  storeLat: number,
  storeLon: number,
  maxDistanceKm: number = 100
): boolean {
  const distance = calculateDistance(userLat, userLon, storeLat, storeLon);
  return distance <= maxDistanceKm;
}