// SPDX-License-Identifier: GPL-2.0
// AI-generated (Claude)
// Turns the diver's form answers into OpenStreetMap tags, and checks that a
// change only touches tags the page is allowed to edit (editable-tags.txt).

/** The kinds of dive site the form offers. */
export const KINDS = {
  wreck: "Wreck",
  reef: "Reef",
  wall: "Wall",
  cave: "Cave, cavern, cenote, sinkhole or mine tunnels",
  spring: "Spring",
  lake: "Lake, quarry or open-pit mine",
  beach: "Beach or shore",
  pool: "Pool",
  other: "Other",
};

export const ENTRY_VALUES = ["shore", "boat", "pier", "steps", "ladder"];

/**
 * Values of scuba_diving:divespot the form offers. yes: divers get in where
 * they dive, as on every boat dive. entry: a separate place where divers get
 * in. attraction: something divers swim to from a separate entry.
 */
export const LEVELS = ["yes", "entry", "attraction"];

/** Entries from land or a structure, which make a point a waterway=access_point. */
export const ACCESS_POINT_ENTRIES = ["shore", "pier", "steps", "ladder"];

/** True when the only way in is by boat: then the pin is both the entry and the site. */
export const boatOnly = (entries) =>
  entries.length === 1 && entries[0] === "boat";

/**
 * True when an area the pin is inside already maps this natural=* feature, so
 * the point mustn't map it again: a lake tagged water=sinkhole is already the sinkhole.
 */
export function mappedAround(natural, around = []) {
  return around.some(
    (tags) =>
      tags.natural === natural ||
      (natural === "sinkhole" &&
        (tags.water === "sinkhole" || tags.sinkhole !== undefined)),
  );
}

/** Form choices for the bottom, and the chart words each one writes. */
export const BOTTOM_CHOICES = {
  sand: ["sand"],
  mud: ["mud", "silt"],
  gravel: ["gravel", "pebbles"],
  stones: ["stones", "boulders"],
  rocky: ["rocky"],
  coral: ["coral"],
};
export const BOTTOM_LABELS = {
  sand: "Sand",
  mud: "Mud or silt",
  gravel: "Gravel or pebbles",
  stones: "Stones or boulders",
  rocky: "Rock",
  coral: "Coral",
};

/** Read editable-tags.txt: one regular expression per line, # for comments. */
export function parseAllowlist(text) {
  return text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith("#"))
    .map((line) => new RegExp(line));
}

export function isEditable(key, allowlist) {
  return allowlist.some((re) => re.test(key));
}

/** Split a semicolon list, trimming and dropping empties. */
export function splitList(value) {
  return (value || "")
    .split(";")
    .map((v) => v.trim())
    .filter(Boolean);
}

/** Add a value to a semicolon list unless it's already there. */
export function addToList(value, item) {
  const items = splitList(value);
  return items.includes(item) ? items.join(";") : [...items, item].join(";");
}

/**
 * Normalise a depth the diver typed into unsigned metres: "45.5", "45.5 m" and
 * "45.50m" all give "45.5". Throws for negative, non-numeric or absurd values.
 */
export function normaliseDepth(input) {
  const text = String(input).trim().replace(/\s*m$/i, "");
  if (!/^\d+(\.\d+)?$/.test(text)) {
    throw new Error(
      `Depth must be a positive number of metres, such as 18 or 45.5, not "${input}"`,
    );
  }
  const metres = Number(text);
  if (metres <= 0 || metres > 400)
    throw new Error(`Depth ${metres} m looks wrong`);
  return String(metres);
}

/** Wikipedia: accept "en:Title" or an article URL; Wikidata: accept a Q number. */
export function parseWikiLink(input) {
  const text = String(input).trim();
  if (!text) return {};
  if (/^Q\d+$/i.test(text)) return { wikidata: text.toUpperCase() };
  const url = text.match(
    /^https?:\/\/([a-z-]+)\.(?:m\.)?wikipedia\.org\/wiki\/([^?#]+)/i,
  );
  if (url)
    return {
      wikipedia: `${url[1]}:${decodeURIComponent(url[2]).replace(/_/g, " ")}`,
    };
  if (/^[a-z-]{2,12}:.+/.test(text)) return { wikipedia: text };
  throw new Error(
    `Wikipedia link should look like "en:SS Yongala" or a Wikipedia URL, not "${input}"`,
  );
}

/** Today's local date as YYYY-MM-DD, for check_date: in Sydney at 9am, UTC is still yesterday. */
export function today(date = new Date()) {
  const pad = (n) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/**
 * The day a diver was at a site, as YYYY-MM-DD for check_date. Takes a date or
 * a dive log's date and time ("2026-11-30T09:15"); a date after `now` is refused.
 */
export function parseDiveDate(input, now = today()) {
  const text = String(input ?? "").trim();
  const m = text.match(/^(\d{4})-(\d{2})-(\d{2})(?:[T ].*)?$/);
  const day = m && new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  if (!m || day.getUTCMonth() !== +m[2] - 1 || day.getUTCDate() !== +m[3]) {
    throw new Error(`The dive date should look like 2026-11-30, not "${text}"`);
  }
  const date = `${m[1]}-${m[2]}-${m[3]}`;
  if (date > now) throw new Error(`The dive date ${date} is in the future.`);
  return date;
}

/** Best guess at the kind of site from existing tags, to pre-select the form. */
export function guessKind(tags) {
  const type = splitList(tags["scuba_diving:type"]);
  if (tags.historic === "wreck" || type.includes("wreck")) return "wreck";
  if (tags.natural === "reef" || type.includes("reef")) return "reef";
  if (type.includes("wall")) return "wall";
  if (
    ["cave_entrance", "sinkhole"].includes(tags.natural) ||
    ["cave", "cavern", "mine"].some((v) => type.includes(v))
  )
    return "cave";
  if (tags.natural === "spring") return "spring";
  if (
    tags.natural === "water" ||
    type.includes("quarry") ||
    type.includes("lake")
  )
    return "lake";
  if (tags.natural === "beach") return "beach";
  if (
    ["swimming_pool", "sports_centre"].includes(tags.leisure) ||
    type.includes("pool")
  )
    return "pool";
  return "other";
}

/** The form's starting values for an element, so untouched fields can be told apart from changed ones. */
export function answersFromTags(tags) {
  const names = {};
  for (const [k, v] of Object.entries(tags)) {
    const m = k.match(/^name:([a-z]{2,3}(?:-[A-Za-z]+)*)$/);
    if (m) names[m[1]] = v;
  }
  const bottomWords = splitList(tags["scuba_diving:bottom_type"]);
  const type = splitList(tags["scuba_diving:type"]);
  const divespot = tags["scuba_diving:divespot"];
  return {
    kind: guessKind(tags),
    level: LEVELS.includes(divespot) ? divespot : "",
    name: tags.name || "",
    names,
    entry: splitList(tags["scuba_diving:entry"]).filter((v) =>
      ENTRY_VALUES.includes(v),
    ),
    maxdepth: tags["scuba_diving:maxdepth"] || "",
    bottom: Object.keys(BOTTOM_CHOICES).filter((c) =>
      BOTTOM_CHOICES[c].some((w) => bottomWords.includes(w)),
    ),
    description: tags.description || "",
    wreckType: tags["wreck:type"] || "",
    wreckYear: tags["wreck:date_sunk"] || "",
    wiki: tags.wikipedia || tags.wikidata || "",
    cave: type.includes("mine")
      ? "mine"
      : type.includes("cavern")
        ? "cavern"
        : type.includes("cave")
          ? "cave"
          : tags.natural === "sinkhole"
            ? "sinkhole"
            : "",
    access: tags.access || "",
    fee: tags.fee || "",
    reservation: tags.reservation || "",
    website: tags.website || "",
    operator: tags.operator || "",
    ele: tags.ele || "",
  };
}

/** Only the answers that differ from the starting values: what the diver actually touched. */
export function touchedAnswers(start, current) {
  const out = {};
  for (const [k, v] of Object.entries(current)) {
    if (JSON.stringify(v) !== JSON.stringify(start[k])) out[k] = v;
  }
  return out;
}

const setOrDelete = (tags, key, value) => {
  if (value === "" || value === undefined || value === null) delete tags[key];
  else tags[key] = value;
};

/**
 * Tags for a dive site point: a new entry point or attraction, or an existing
 * dive site being corrected. `a` holds only the touched answers. Kind-specific
 * tags such as historic=wreck are added only where the key is absent.
 */
export function buildPointTags(
  existing,
  a,
  {
    isNew = false,
    addSport = false,
    confirmed = false,
    date = today(),
    around = [],
    isNode = true,
  } = {},
) {
  const t = { ...existing };
  // An existing site keeps its sport and divespot unless the diver changes
  // them; a new point, or a mapped cave that's becoming a dive site, gains them.
  if (isNew || addSport) t.sport = addToList(t.sport, "scuba_diving");
  if (a.level) t["scuba_diving:divespot"] = a.level;
  else if (isNew && !t["scuba_diving:divespot"])
    t["scuba_diving:divespot"] = "yes";

  if ("name" in a) setOrDelete(t, "name", a.name.trim());
  if (a.names) {
    for (const [lang, name] of Object.entries(a.names))
      setOrDelete(t, `name:${lang}`, name.trim());
  }
  if ("description" in a) setOrDelete(t, "description", a.description.trim());
  if ("entry" in a) setOrDelete(t, "scuba_diving:entry", a.entry.join(";"));
  // A boat dive is entered where it's dived, so it's the site itself.
  if (
    (isNew || "level" in a || "entry" in a) &&
    boatOnly(splitList(t["scuba_diving:entry"])) &&
    ["entry", "attraction"].includes(t["scuba_diving:divespot"])
  ) {
    t["scuba_diving:divespot"] = "yes";
  }
  if ("maxdepth" in a)
    setOrDelete(
      t,
      "scuba_diving:maxdepth",
      a.maxdepth === "" ? "" : normaliseDepth(a.maxdepth),
    );
  if ("bottom" in a) {
    // Each form choice writes its first chart word, e.g. "mud or silt" writes mud.
    setOrDelete(
      t,
      "scuba_diving:bottom_type",
      a.bottom
        .filter((c) => c in BOTTOM_CHOICES)
        .map((c) => BOTTOM_CHOICES[c][0])
        .join(";"),
    );
  }

  // Kind-specific tags are written only when the diver chose the kind, or for a new point.
  const kind = a.kind || (isNew ? "other" : null);
  const level = t["scuba_diving:divespot"];
  const isEntry = level === "entry" || level === "yes";
  const addAbsent = (key, value) => {
    if (t[key] !== undefined) return;
    if (key === "natural" && mappedAround(value, around)) return;
    t[key] = value;
  };
  const addType = (value) => {
    t["scuba_diving:type"] = addToList(t["scuba_diving:type"], value);
  };
  const setCaveType = (value) => {
    const rest = splitList(t["scuba_diving:type"]).filter(
      (v) => !["cave", "cavern", "mine"].includes(v),
    );
    t["scuba_diving:type"] = [...rest, value].join(";");
  };
  if (kind === "wreck") {
    addAbsent("historic", "wreck");
    addType("wreck");
  }
  // A reef is almost always bigger than a dive site, so a point never claims
  // to be one: natural=reef belongs on the reef's own area.
  if (kind === "reef") addType("reef");
  if (kind === "wall") addType("wall");
  if (kind === "pool") addType("pool");
  // Overhead sites: a cave or cavern is entered through a cave entrance; a
  // cenote or other sinkhole is natural=sinkhole, and the wiki files cenotes
  // under sinkhole=pit.
  const overhead = (which) => {
    if (which === "cenote" || which === "sinkhole") {
      addAbsent("natural", "sinkhole");
      if (which === "cenote" && t.natural === "sinkhole")
        addAbsent("sinkhole", "pit");
    } else if (which === "mine") {
      // Flooded mine tunnels are man-made: no natural=cave_entrance.
      setCaveType("mine");
    } else {
      if (isEntry) addAbsent("natural", "cave_entrance");
      setCaveType(which);
    }
  };
  if (kind === "cave") {
    overhead(a.cave || answersFromTags(existing).cave || "cave");
  } else if (!kind && a.cave && guessKind(existing) === "cave") {
    overhead(a.cave);
  }
  if (kind === "spring" && isEntry) addAbsent("natural", "spring");

  if ("wreckType" in a) setOrDelete(t, "wreck:type", a.wreckType);
  if ("wreckYear" in a) {
    if (a.wreckYear && !/^\d{4}(-\d{2}(-\d{2})?)?$/.test(a.wreckYear.trim())) {
      throw new Error(
        `Year sunk should look like 1957 or 1957-03-14, not "${a.wreckYear}"`,
      );
    }
    setOrDelete(t, "wreck:date_sunk", a.wreckYear.trim());
  }
  if ("wiki" in a) {
    const link = parseWikiLink(a.wiki);
    if (!a.wiki.trim()) {
      delete t.wikipedia;
      delete t.wikidata;
    }
    Object.assign(t, link);
  }
  applyAreaAnswers(t, a);

  // A separate entry from land or a structure is where divers get into the
  // water: waterway=access_point. Not where the water is below ground, in a
  // cave, cavern or mine, since the point marks the entrance and not the
  // waterline; not on a sinkhole or spring, which is the way in already; not
  // for a boat dive, which is yes; and not on a way, such as a pier drawn as an area.
  const touchedEntry = isNew || "level" in a || "entry" in a || "kind" in a;
  const underground = splitList(t["scuba_diving:type"]).some((v) =>
    ["cave", "cavern", "mine"].includes(v),
  );
  const viaFeature =
    underground || ["cave_entrance", "sinkhole", "spring"].includes(t.natural);
  if (
    touchedEntry &&
    isNode &&
    level === "entry" &&
    !viaFeature &&
    t.leisure !== "slipway" &&
    splitList(t["scuba_diving:entry"]).some((v) =>
      ACCESS_POINT_ENTRIES.includes(v),
    )
  ) {
    addAbsent("waterway", "access_point");
  }

  if (confirmed) {
    if ((t.verified || "").toLowerCase().startsWith("no")) delete t.verified;
    t.check_date = date;
  }
  return t;
}

/** Access, fee, booking, website, operator and elevation, shared by points and areas. */
function applyAreaAnswers(t, a) {
  if ("access" in a) setOrDelete(t, "access", a.access);
  if ("fee" in a) setOrDelete(t, "fee", a.fee);
  if ("reservation" in a) setOrDelete(t, "reservation", a.reservation);
  if ("website" in a) setOrDelete(t, "website", normaliseWebsite(a.website));
  if ("operator" in a) setOrDelete(t, "operator", a.operator.trim());
  if ("ele" in a) {
    const ele = String(a.ele).trim().replace(/\s*m$/i, "");
    if (ele && !/^-?\d+(\.\d+)?$/.test(ele))
      throw new Error(
        `Elevation should be metres above sea level, not "${a.ele}"`,
      );
    setOrDelete(t, "ele", ele === "" ? "" : String(Number(ele)));
  }
}

/** A web address for website=*: adds https:// when it's missing, refuses anything that isn't a link. */
export function normaliseWebsite(text) {
  const s = String(text ?? "").trim();
  if (!s) return "";
  const url = /^https?:\/\//i.test(s) ? s : `https://${s}`;
  let parsed;
  try {
    parsed = new URL(url);
  } catch {
    parsed = null;
  }
  if (!parsed || /\s/.test(s) || !parsed.hostname.includes(".")) {
    throw new Error(
      `Website should be a web address such as https://example.org, not "${s}"`,
    );
  }
  return url;
}

/** Tags for an existing lake, beach, reef, pier or pool being marked as a dive area. */
export function buildAreaTags(existing, a) {
  const t = { ...existing };
  t.sport = addToList(t.sport, "scuba_diving");
  applyAreaAnswers(t, a);
  return t;
}

/**
 * Throw if the change from `before` to `after` touches anything it mustn't:
 * a key off the allowlist, a changed natural or historic value, a written
 * `verified`, or a `sport` list that lost or gained anything but scuba_diving.
 */
export function checkChange(before, after, allowlist) {
  const problems = [];
  const keys = new Set([...Object.keys(before), ...Object.keys(after)]);
  for (const key of keys) {
    if (before[key] === after[key]) continue;
    if (!isEditable(key, allowlist))
      problems.push(`${key} is not on the allowlist`);
  }
  for (const key of ["natural", "sinkhole", "historic", "waterway"]) {
    if (before[key] !== undefined && before[key] !== after[key])
      problems.push(`${key} may be added but not changed`);
  }
  if (after.verified !== undefined && after.verified !== before.verified)
    problems.push("verified may only be removed");
  const others = (v) =>
    splitList(v)
      .filter((s) => s !== "scuba_diving")
      .join(";");
  if (others(before.sport) !== others(after.sport))
    problems.push("sport may only gain or lose scuba_diving");
  if (problems.length)
    throw new Error(`Refusing this change: ${problems.join("; ")}`);
}

/** Rows for the review table, every key with its before and after value. */
export function diffTags(before, after) {
  const keys = [
    ...new Set([...Object.keys(before), ...Object.keys(after)]),
  ].sort();
  return keys.map((key) => {
    const b = before[key];
    const a = after[key];
    const change =
      b === a
        ? "same"
        : b === undefined
          ? "added"
          : a === undefined
            ? "removed"
            : "changed";
    return { key, before: b, after: a, change };
  });
}
