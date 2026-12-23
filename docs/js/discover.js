// SPDX-License-Identifier: GPL-2.0
// AI-generated (Claude)
// Turns OpenStreetMap search results into dive sites already mapped near the
// pin and physical features shown as context for placing an entry or attraction.

import { distanceMetres } from "./geo.js";

export const SITE_RADIUS_M = 500;
export const FEATURE_RADIUS_M = 150;

/** Tags of the mapped areas the pin is inside, or null when the search couldn't tell. */
export function areasAround(elements) {
  if (!elements || elements.noAreas) return null;
  return elements.filter((e) => e.inside).map((e) => e.tags);
}

const BUSINESS = {
  amenity: ["dive_centre", "dive_center"],
  shop: null,
  club: null,
};

/** The same test the daily extract uses for "this is a dive site". */
export function isDiveSite(tags) {
  const divespot = tags["scuba_diving:divespot"];
  if (divespot !== undefined) return divespot !== "no";
  const sports = (tags.sport || "").split(";").map((s) => s.trim());
  if (!sports.includes("scuba_diving") && tags["sport:scuba_diving"] !== "yes")
    return false;
  for (const [key, values] of Object.entries(BUSINESS)) {
    if (
      tags[key] !== undefined &&
      (values === null || values.includes(tags[key]))
    )
      return false;
  }
  return true;
}

/**
 * AI-generated (Claude): an area, such as a lake, tagged sport=scuba_diving
 * as a whole. It is shown as the water around the sites, not offered for
 * editing, since the page doesn't tag whole lakes or seas.
 */
export function isDiveArea(type, tags) {
  return (
    type === "way" &&
    tags["scuba_diving:divespot"] === undefined &&
    isDiveSite(tags)
  );
}

/** What kind of taggable feature this is, or null if it isn't one we offer. */
export function featureKind(tags) {
  const natural = tags.natural;
  if (natural === "water") return "lake";
  if (natural === "beach") return "beach";
  if (natural === "reef") return "reef";
  if (natural === "cave_entrance") return "cave";
  if (natural === "sinkhole") return "sinkhole";
  if (natural === "spring") return "spring";
  if (tags.waterway === "access_point") return "entry";
  if (tags.man_made === "pier") return "pier";
  if (tags.leisure === "slipway") return "slipway";
  if (tags.leisure === "swimming_area") return "pool";
  if (tags.leisure === "swimming_pool" && isPublicPool(tags)) return "pool";
  return null;
}

// AI-generated (Claude)
const OPEN_ACCESS = ["yes", "public", "permissive", "customers", "members"];

/**
 * Whether a swimming pool is one divers might use, rather than someone's
 * back garden. Back-garden pools are mostly traced from imagery with no
 * name, operator or access tag, so a pool needs one of those to count.
 */
export function isPublicPool(tags) {
  if (["private", "no"].includes(tags.access)) return false;
  return Boolean(
    tags.name || tags.operator || OPEN_ACCESS.includes(tags.access),
  );
}

/**
 * Normalise Overpass JSON (`out tags center`) to {type, id, tags, lat, lon}.
 * The query first lists the areas the pin is inside as bare ids; those
 * elements come back marked `inside: true`.
 */
export function fromOverpass(json) {
  const elements = json.elements || [];
  const inside = new Set(
    elements
      .filter((e) => !e.tags && e.lat === undefined && !e.center)
      .map((e) => `${e.type}/${e.id}`),
  );
  return elements
    .map((e) => ({
      type: e.type,
      id: e.id,
      tags: e.tags || {},
      lat: e.lat ?? e.center?.lat,
      lon: e.lon ?? e.center?.lon,
      ...editInfo(e),
      ...(inside.has(`${e.type}/${e.id}`) ? { inside: true } : {}),
    }))
    .filter(
      (e) =>
        ["node", "way"].includes(e.type) &&
        Number.isFinite(e.lat) &&
        Number.isFinite(e.lon),
    );
}

// When the element was last edited and how many versions it has, if known.
function editInfo(e) {
  return e.timestamp && e.version
    ? { timestamp: e.timestamp, version: e.version }
    : {};
}

/** Normalise an OSM API /map.json response. Ways get the average of their nodes in the response. */
export function fromApiMap(json) {
  const nodes = new Map();
  for (const e of json.elements || [])
    if (e.type === "node") nodes.set(e.id, e);
  const out = [];
  for (const e of json.elements || []) {
    if (!e.tags || !Object.keys(e.tags).length) continue;
    if (e.type === "node") {
      out.push({
        type: "node",
        id: e.id,
        tags: e.tags,
        lat: e.lat,
        lon: e.lon,
        ...editInfo(e),
      });
    } else if (e.type === "way") {
      const pts = (e.nodes || []).map((id) => nodes.get(id)).filter(Boolean);
      if (!pts.length) continue;
      out.push({
        type: "way",
        id: e.id,
        tags: e.tags,
        lat: pts.reduce((s, p) => s + p.lat, 0) / pts.length,
        lon: pts.reduce((s, p) => s + p.lon, 0) / pts.length,
        ...editInfo(e),
      });
    }
  }
  return out;
}

/** Split elements into nearby dive sites and contextual features, nearest first, without duplicates. */
export function sortNearby(elements, lat, lon) {
  const seen = new Set();
  const sites = [];
  const features = [];
  for (const e of elements) {
    if (!["node", "way"].includes(e.type)) continue;
    const key = `${e.type}/${e.id}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const item = {
      ...e,
      key,
      distance: distanceMetres(lat, lon, e.lat, e.lon),
    };
    if (isDiveArea(e.type, e.tags)) {
      if (item.distance <= SITE_RADIUS_M)
        features.push({
          ...item,
          kind: featureKind(e.tags) || "area",
          forDiving: true,
        });
    } else if (isDiveSite(e.tags)) {
      if (item.distance <= SITE_RADIUS_M) sites.push(item);
    } else {
      const kind = featureKind(e.tags);
      if (kind) features.push({ ...item, kind });
    }
  }
  const byDistance = (x, y) => x.distance - y.distance;
  return { sites: sites.sort(byDistance), features: features.sort(byDistance) };
}

export const DUPLICATE_RADIUS_M = 100;

// A name reduced to its letters and digits, so "Gouldens Sinkhole" and
// "gouldens sinkhole" match.
const nameKey = (tags) =>
  (tags.name || "")
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]/gu, "");

/**
 * AI-generated (Claude): dive sites that may be the same place mapped
 * twice: the same name, within 100 m of each other. Returns each site's
 * key with the keys of the others it may duplicate.
 */
export function possibleDuplicates(sites) {
  const twins = new Map();
  for (const a of sites) {
    const key = nameKey(a.tags);
    if (!key) continue;
    const others = sites.filter(
      (b) =>
        b !== a &&
        nameKey(b.tags) === key &&
        distanceMetres(a.lat, a.lon, b.lat, b.lon) <= DUPLICATE_RADIUS_M,
    );
    if (others.length)
      twins.set(
        a.key,
        others.map((b) => b.key),
      );
  }
  return twins;
}

/** The Overpass query for everything the page needs around a point. */
export function overpassQuery(lat, lon) {
  const at = `${lat.toFixed(7)},${lon.toFixed(7)}`;
  return `[out:json][timeout:25];
(
  nw(around:${SITE_RADIUS_M},${at})["scuba_diving:divespot"];
  nw(around:${SITE_RADIUS_M},${at})["sport"~"(^|;)scuba_diving(;|$)"];
  nw(around:${SITE_RADIUS_M},${at})["sport:scuba_diving"="yes"];
  nw(around:${FEATURE_RADIUS_M},${at})["natural"~"^(water|beach|reef|cave_entrance|spring|sinkhole)$"];
  nw(around:${FEATURE_RADIUS_M},${at})["waterway"="access_point"];
  nw(around:${FEATURE_RADIUS_M},${at})["man_made"="pier"];
  nw(around:${FEATURE_RADIUS_M},${at})["leisure"~"^(swimming_area|slipway)$"];
  nw(around:${FEATURE_RADIUS_M},${at})["leisure"="swimming_pool"]["name"];
  nw(around:${FEATURE_RADIUS_M},${at})["leisure"="swimming_pool"]["operator"];
  nw(around:${FEATURE_RADIUS_M},${at})["leisure"="swimming_pool"]["access"~"^(yes|public|permissive|customers|members)$"];
)->.near;
is_in(${at})->.inside;
(
  way(pivot.inside)["natural"~"^(water|beach|reef|sinkhole)$"];
)->.around;
.around out ids;
(.near; .around;);
out meta center;`;
}
