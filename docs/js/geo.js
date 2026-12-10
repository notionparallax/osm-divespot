// SPDX-License-Identifier: GPL-2.0
// AI-generated (Claude)
// Small geometry helpers: distances and search boxes.

const EARTH_RADIUS_M = 6371008.8;

/** Great-circle distance in metres between two positions. */
export function distanceMetres(lat1, lon1, lat2, lon2) {
  const rad = (x) => (x * Math.PI) / 180;
  const dLat = rad(lat2 - lat1);
  const dLon = rad(lon2 - lon1);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** A box reaching `metres` from the point in each direction: [minLon, minLat, maxLon, maxLat]. */
export function bboxAround(lat, lon, metres) {
  const dLat = metres / 111320;
  const dLon =
    metres / (111320 * Math.max(0.01, Math.cos((lat * Math.PI) / 180)));
  return [lon - dLon, lat - dLat, lon + dLon, lat + dLat].map((v) =>
    Number(v.toFixed(7)),
  );
}

/** Human-readable distance: "40 m", "1.2 km". */
export function formatDistance(metres) {
  return metres < 1000
    ? `${Math.round(metres / 10) * 10} m`
    : `${(metres / 1000).toFixed(1)} km`;
}
