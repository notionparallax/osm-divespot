// SPDX-License-Identifier: GPL-2.0
// AI-generated (Claude)
// Sites still to map: dive sites from other sources, such as dive-sites.net,
// that the daily extract found no match for in OpenStreetMap. These are the
// pure parts, kept apart from the map so they can be tested in Node.

// The confidence the slider starts at, unless the diver has moved it.
export const DEFAULT_MIN_CONFIDENCE = 15;

// The slider runs over this many steps. Confidence ranges from a handful of
// logged dives to about a thousand, so the steps are spaced on a log scale:
// a linear slider would spend nearly all its length on the few busiest sites.
export const SLIDER_STEPS = 1000;

// Return the lowest and highest confidence among the features.
export function confidenceRange(features) {
  let min = Infinity;
  let max = -Infinity;
  for (const f of features) {
    const c = f.properties?.confidence;
    if (typeof c !== "number") continue;
    if (c < min) min = c;
    if (c > max) max = c;
  }
  return min <= max ? { min, max } : { min: 0, max: 0 };
}

// Convert a slider position, 0 to SLIDER_STEPS, to a whole confidence.
export function confidenceFromSlider(step, { min, max }) {
  if (max <= min) return min;
  const lo = Math.log(Math.max(min, 1));
  const hi = Math.log(Math.max(max, 1));
  const t = Math.min(Math.max(step / SLIDER_STEPS, 0), 1);
  return Math.min(max, Math.max(min, Math.round(Math.exp(lo + t * (hi - lo)))));
}

// Convert a confidence to the nearest slider position.
export function sliderFromConfidence(confidence, { min, max }) {
  if (max <= min) return 0;
  const lo = Math.log(Math.max(min, 1));
  const hi = Math.log(Math.max(max, 1));
  const c = Math.min(Math.max(confidence, min), max);
  return Math.round(
    ((Math.log(Math.max(c, 1)) - lo) / (hi - lo)) * SLIDER_STEPS,
  );
}

// Return the features at or above a confidence, busiest first.
export function visibleTodo(features, minConfidence) {
  return features
    .filter((f) => (f.properties?.confidence ?? 0) >= minConfidence)
    .sort((a, b) => b.properties.confidence - a.properties.confidence);
}

// Ring radius in pixels: bigger for sites more divers have logged.
export function ringRadius(confidence) {
  const r = 4 + 2 * Math.log10(Math.max(confidence, 1));
  return Math.min(Math.max(r, 4), 10);
}

// Describe a distance for a popup: "350 m" or "1.4 km".
export function formatDistance(metres) {
  return metres < 1000
    ? `${Math.round(metres)} m`
    : `${(metres / 1000).toFixed(1)} km`;
}

// What the editor needs to start adding a site from a ring: the position
// and name, as a dive log's link would pass them.
export function arrivalFromTodo(feature) {
  const [lon, lat] = feature.geometry.coordinates;
  return { lat, lon, name: feature.properties.name || "" };
}
