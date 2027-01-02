// SPDX-License-Identifier: GPL-2.0
// AI-generated (Claude)
// How a dive site from the extract is drawn. The colour says what it is:
// blue for a dive site or area, green for a way in or out, and a small white
// dot for an attraction or trail marker, since a trail can have dozens close together. A
// hollow marker needs a diver to look at it; a filled one is fine. Orange is
// kept for the rings of sites still to map.

import { directionFromTags, isTrailMarker, isWayIn } from "./tags.js";

export const COLOURS = {
  site: "#1769aa",
  entry: "#2e8b57",
  attraction: "#ffffff",
  attractionEdge: "#5c6670",
};

// What the element is, from scuba_diving:divespot. A way in or out is an access
// point or slipway for divers with no divespot; older edits gave it access_point or entry.
export function siteKind(tags) {
  const divespot = tags["scuba_diving:divespot"];
  if (isWayIn(tags) || divespot === "access_point" || divespot === "entry")
    return "entry";
  if (isTrailMarker(tags)) return "marker";
  if (divespot === "attraction") return "attraction";
  return "site";
}

// Old edits sometimes put the site's name in scuba_diving:divespot instead
// of a value such as yes or entry. Return that name, or "".
export function misplacedName(tags) {
  const value = tags["scuba_diving:divespot"] || "";
  // Real values are lower-case words, such as yes, wreck or water_tube.
  return /^[a-z_;]*$/.test(value) || !/\p{L}/u.test(value) ? "" : value;
}

// Why a site needs a diver to look at it, or "" if it doesn't.
export function needsDiver(tags) {
  if ((tags.verified || "").toLowerCase().startsWith("no"))
    return "Needs checking: from an old import.";
  if (tags.name || tags["name:en"]) return "";
  if (misplacedName(tags))
    return "Its name is in the wrong tag, scuba_diving:divespot.";
  // An attraction is fine with just a ref, as older trail markers have. A trail
  // marker and a way in or out needn't have a name at all.
  if (siteKind(tags) === "attraction" && tags.ref) return "";
  if (["entry", "marker"].includes(siteKind(tags))) return "";
  return "It has no name yet.";
}

// AI-generated (Claude): which way divers can use a point, in words, or ""
// for the usual in and out. Time rules are only mentioned, not decoded.
export function describeAccess(tags) {
  const direction = directionFromTags(tags);
  const words =
    direction === "no"
      ? "Divers can get in here, but not out."
      : direction === "only"
        ? "Divers can only get out here."
        : "";
  const timed = Object.keys(tags).some((k) =>
    /^scuba_diving:(exit|entry):conditional$/.test(k),
  );
  return [
    words,
    timed ? "Some times or seasons differ: see the tags in OpenStreetMap." : "",
  ]
    .filter(Boolean)
    .join(" ");
}

// Leaflet circle marker options for a site.
export function siteMarkerStyle(tags) {
  const kind = siteKind(tags);
  const hollow = Boolean(needsDiver(tags));
  if (kind === "attraction" || kind === "marker") {
    return {
      radius: hollow ? 3 : 2.5,
      weight: hollow ? 1.5 : 1,
      color: COLOURS.attractionEdge,
      fillColor: COLOURS.attraction,
      fillOpacity: hollow ? 0 : 1,
    };
  }
  const colour = COLOURS[kind];
  return hollow
    ? { radius: 4, weight: 2, color: colour, fillColor: colour, fillOpacity: 0 }
    : {
        radius: 4,
        weight: 1,
        color: "#fff",
        fillColor: colour,
        fillOpacity: 0.85,
      };
}
