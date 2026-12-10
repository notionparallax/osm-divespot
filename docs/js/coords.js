// SPDX-License-Identifier: GPL-2.0
// AI-generated (Claude)
// Reads coordinates a diver types or pastes, in the forms Subsurface's
// parseGpsText() accepts: decimal degrees, degrees and decimal minutes, and
// degrees, minutes and seconds, with N/S/E/W letters or signs.

const LETTER = /^[NSEW]$/;

/**
 * Parse coordinate text into {lat, lon} in decimal degrees, or null if the
 * text can't be read unambiguously or names a place that can't exist.
 * Examples: "-33.7181, 151.3240", "33°43.085'S 151°19.442'E",
 * "S33 43.085 E151 19.442", "33 43 5.1 S 151 19 26.5 E".
 */
export function parseCoords(text) {
  if (typeof text !== "string") return null;
  const s = text
    .trim()
    .toUpperCase()
    .replace(/[′’‘´`]/g, "'")
    .replace(/[″“”]|''/g, '"');
  if (!s) return null;

  // Two plain decimal numbers: latitude first, as Subsurface writes them.
  const plain = s.match(
    /^([+-]?\d+(?:\.\d+)?)\s*[,;\s]\s*([+-]?\d+(?:\.\d+)?)$/,
  );
  if (plain) return inRange(Number(plain[1]), Number(plain[2]));

  if (/[^NSEW0-9.+\-\s°º'",;]/.test(s)) return null;
  const tokens = s.match(/[NSEW]|[+-]?\d+(?:\.\d+)?/g) || [];
  const groups = splitGroups(tokens);
  if (!groups) return null;

  const values = groups.map((g) => toDegrees(g.nums));
  if (values.some((v) => v === null)) return null;
  const [a, b] = groups;
  if (!a.letter) return inRange(values[0], values[1]);

  // With letters, a negative number would be ambiguous.
  if (groups.some((g) => g.nums[0].startsWith("-"))) return null;
  const isLat = (g) => "NS".includes(g.letter);
  if (isLat(a) === isLat(b)) return null;
  const signed = (g, v) => ("SW".includes(g.letter) ? -v : v);
  const [latG, latV, lonG, lonV] = isLat(a)
    ? [a, values[0], b, values[1]]
    : [b, values[1], a, values[0]];
  return inRange(signed(latG, latV), signed(lonG, lonV));
}

/** Split tokens into two coordinates, each with its numbers and optional letter. */
function splitGroups(tokens) {
  const letters = tokens.filter((t) => LETTER.test(t));
  const nums = tokens.filter((t) => !LETTER.test(t));
  if (letters.length === 0) {
    // Without letters only matched pairs work: 2, 4 or 6 numbers.
    if (![2, 4, 6].includes(nums.length)) return null;
    const half = nums.length / 2;
    return [{ nums: nums.slice(0, half) }, { nums: nums.slice(half) }];
  }
  if (letters.length !== 2) return null;
  const leading = LETTER.test(tokens[0]);
  const groups = [];
  let cur = { nums: [] };
  for (const t of tokens) {
    if (!LETTER.test(t)) {
      cur.nums.push(t);
    } else if (leading) {
      if (cur.letter) groups.push(cur);
      cur = { letter: t, nums: [] };
    } else {
      cur.letter = t;
      groups.push(cur);
      cur = { nums: [] };
    }
  }
  if (leading) groups.push(cur);
  else if (cur.nums.length) return null;
  if (
    groups.length !== 2 ||
    groups.some((g) => g.nums.length < 1 || g.nums.length > 3)
  )
    return null;
  return groups;
}

/** Degrees, then optional minutes and seconds, to decimal degrees. Only the last part may have a fraction. */
function toDegrees(nums) {
  if (nums.length < 1 || nums.length > 3) return null;
  if (nums.slice(0, -1).some((n) => n.includes("."))) return null;
  const negative = nums[0].startsWith("-");
  const [d, m = 0, s = 0] = nums.map((n) => Math.abs(Number(n)));
  if (nums.slice(1).some((n) => /^[+-]/.test(n))) return null;
  if (m >= 60 || s >= 60) return null;
  const value = d + m / 60 + s / 3600;
  return negative ? -value : value;
}

function inRange(lat, lon) {
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
  if (Math.abs(lat) > 90 || Math.abs(lon) > 180) return null;
  return { lat, lon };
}

/** Format a position as the decimal degrees OpenStreetMap stores. */
export function formatCoords(lat, lon) {
  return `${lat.toFixed(6)}, ${lon.toFixed(6)}`;
}
