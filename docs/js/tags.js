// SPDX-License-Identifier: GPL-2.0
// AI-generated (Claude)
// Turns the diver's form answers into OpenStreetMap tags, and checks that a
// change only touches tags the page is allowed to edit (editable-tags.txt).

/** What divers dive. Most are written to scuba_diving:feature; see buildPointTags. */
export const KINDS = {
  wreck: "Wreck",
  reef: "Reef",
  wall: "Wall",
  cave: "Cave, cavern, cenote, sinkhole or mine tunnels",
  artificial_reef: "Artificial reef",
  other: "Other",
};

/**
 * The kind of water, written to waterbody. Sea is the default, so it writes
 * nothing. Values follow water=* where one fits.
 */
export const WATERBODIES = {
  "": "Sea or ocean",
  lagoon: "Lagoon",
  lake: "Lake",
  reservoir: "Reservoir",
  river: "River",
  quarry: "Flooded quarry or open pit",
  cenote: "Cenote",
  sinkhole: "Other sinkhole",
  spring: "Spring",
  underground: "Underground: a cave or flooded mine",
  pool: "Swimming pool",
};

/** How divers get in, as the form offers it. Tags for these: entriesFromTags and writeEntries. */
export const ENTRY_LABELS = {
  shore: "Shore or pier",
  boat: "Boat",
  steps: "Steps",
  ladder: "Ladder",
};

/**
 * What the form offers for a pin. yes: a dive site, which is whatever the name
 * in a diver's logbook belongs to, with the pin on it. attraction: something
 * seen on a dive that's logged under another name. Those two are values of
 * scuba_diving:divespot. access_point: a way in or out that isn't the site
 * itself, which is waterway=access_point + sport=scuba_diving with no divespot.
 */
export const LEVELS = ["yes", "attraction", "access_point"];

/** The form's direction: "" is in and out, no is in only, only is out only. */
export const EXITS = ["", "no", "only"];

/** True when the only way in is by boat: then the point is always the site. */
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

/**
 * Form choices for the bottom, and the chart words each one stands for,
 * from seamark:seabed_area:surface. A choice writes its first word.
 */
export const BOTTOM_CHOICES = {
  sand: ["sand"],
  mud: ["mud", "silt", "clay"],
  gravel: ["gravel", "pebbles"],
  stones: ["stones", "boulders", "cobbles"],
  rocky: ["rocky"],
  coral: ["coral"],
  shells: ["shells"],
  lava: ["lava"],
};
export const BOTTOM_LABELS = {
  sand: "Sand",
  mud: "Mud, silt or clay",
  gravel: "Gravel or pebbles",
  stones: "Stones, cobbles or boulders",
  rocky: "Rock",
  coral: "Coral",
  shells: "Shells",
  lava: "Lava",
};

/** Where the seabed goes: the chart attribute, on a node without its own seabed_area type. */
export const BOTTOM_KEY = "seamark:seabed_area:surface";
const OLD_BOTTOM_KEY = "scuba_diving:bottom_type";
export const SEAGRASS_KEY = "seamark:seagrass:category";
export const WEED_KEY = "seamark:weed:category";

/** What grows on the bottom: seagrass and weed are chart objects of their own. */
export const GROWTH_LABELS = {
  seagrass: "Seagrass",
  kelp: "Kelp",
  weed: "Other seaweed",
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

const FEATURE_KEY = "scuba_diving:feature";
const OLD_TYPE_KEY = "scuba_diving:type";
const OLD_WATER_KEY = "scuba_diving:waterbody";
const ENTRY_KEY = "scuba_diving:entry";
const EXIT_KEY = "scuba_diving:exit";
const BOAT_KEY = "scuba_diving:access_method:boat";
const SHORE_KEY = "scuba_diving:access_method:shore";
const OVERHEAD = ["cave", "cavern", "mine"];

/** What the dive is mainly on: scuba_diving:feature, or the older scuba_diving:type list. */
const featuresOf = (tags) => splitList(tags[FEATURE_KEY] ?? tags[OLD_TYPE_KEY]);

/** Best guess at the kind of site from existing tags, to pre-select the form. */
export function guessKind(tags) {
  const features = featuresOf(tags);
  if (tags.historic === "wreck" || features.includes("wreck")) return "wreck";
  if (tags.natural === "reef" || features.includes("reef")) return "reef";
  if (features.includes("wall")) return "wall";
  if (
    ["cave_entrance", "sinkhole"].includes(tags.natural) ||
    OVERHEAD.some((v) => features.includes(v))
  )
    return "cave";
  if (features.includes("artificial_reef")) return "artificial_reef";
  return "other";
}

/** Best guess at the kind of water from existing tags; "" for sea or unknown. */
export function guessWaterbody(tags) {
  const own = tags.waterbody ?? tags[OLD_WATER_KEY];
  if (own) return own;
  const features = featuresOf(tags);
  for (const value of ["quarry", "lagoon", "lake", "river", "pool"])
    if (features.includes(value)) return value;
  // Mine tunnels are always below ground; a cave may be in the sea, so isn't guessed.
  if (features.includes("mine")) return "underground";
  if (["spring", "sinkhole"].includes(tags.natural)) return tags.natural;
  if (tags.natural === "water" && tags.water in WATERBODIES) return tags.water;
  if (tags.natural === "water") return "lake";
  if (["swimming_pool", "sports_centre"].includes(tags.leisure)) return "pool";
  return "";
}

/** The kind of water a new pin is in, from the mapped areas around it, or "" if they don't say. */
export function waterAround(around = []) {
  const water = around.find((tags) => tags.natural === "water");
  if (!water) return "";
  if (water.water && water.water !== "pond" && !(water.water in WATERBODIES))
    return "";
  return guessWaterbody(water);
}

/** True when another tag on the point already says what kind of water it is. */
const waterSaid = (tags, value) =>
  (["spring", "sinkhole"].includes(value) && tags.natural === value) ||
  (value === "pool" && tags.leisure === "swimming_pool");

/** True for the older scuba_diving:entry, a list of methods such as shore;steps, not yes or no. */
const oldEntryList = (tags) =>
  tags[ENTRY_KEY] !== undefined && !["yes", "no"].includes(tags[ENTRY_KEY]);

/**
 * The ways in that general tags on the point already record. The page may add
 * those tags but never remove them, so the form shows these as fixed.
 */
function mappedEntries(tags) {
  return [
    ...(tags.waterway === "access_point" || tags.leisure === "slipway"
      ? ["shore"]
      : []),
    ...(tags.steps === "yes" ? ["steps"] : []),
    ...(tags.ladder === "yes" ? ["ladder"] : []),
  ];
}

/** How divers get in, in the form's words, from the current tags or the older list. */
export function entriesFromTags(tags) {
  const found = new Set(mappedEntries(tags));
  if (tags[BOAT_KEY] === "yes") found.add("boat");
  if (tags[SHORE_KEY] === "yes") found.add("shore");
  if (oldEntryList(tags))
    for (const v of splitList(tags[ENTRY_KEY]))
      found.add(v === "pier" ? "shore" : v);
  return Object.keys(ENTRY_LABELS).filter((v) => found.has(v));
}

/** Which way a point works, as one of EXITS. Older edits wrote out only as exit=only. */
export function directionFromTags(tags) {
  if (tags[ENTRY_KEY] === "no") return "only";
  return EXITS.includes(tags[EXIT_KEY]) ? tags[EXIT_KEY] : "";
}

/** True for a numbered marker on an underwater trail, which shows the way and isn't something to see. */
export const isTrailMarker = (tags) =>
  tags["scuba_diving:divespot"] === undefined &&
  tags.information === "route_marker";

/** True for a way in or out that isn't a site: an access point or slipway for divers, with no divespot. */
export const isWayIn = (tags) =>
  tags["scuba_diving:divespot"] === undefined &&
  (tags.waterway === "access_point" || tags.leisure === "slipway") &&
  splitList(tags.sport).includes("scuba_diving");

/**
 * Move scuba_diving:bottom_type to the seabed chart attribute whenever a diver
 * saves. The other old tags are replaced only when the diver answers the
 * question they belong to, because most don't convert with certainty.
 */
export function migrateTags(tags) {
  const t = { ...tags };
  if (t[OLD_BOTTOM_KEY] !== undefined && chartObject(t) !== "seabed_area") {
    if (t[BOTTOM_KEY] === undefined) t[BOTTOM_KEY] = t[OLD_BOTTOM_KEY];
    delete t[OLD_BOTTOM_KEY];
  }
  return t;
}

/** True for the old divespot=entry, which the diver must re-answer as a site or a way in. */
export const oldEntry = (tags) => tags["scuba_diving:divespot"] === "entry";

/** The chart object a node already is, from seamark:type, or "". */
export const chartObject = (tags) => tags["seamark:type"] || "";

/** The form's starting values for an element, so untouched fields can be told apart from changed ones. */
export function answersFromTags(tags) {
  const names = {};
  for (const [k, v] of Object.entries(tags)) {
    const m = k.match(/^name:([a-z]{2,3}(?:-[A-Za-z]+)*)$/);
    if (m) names[m[1]] = v;
  }
  const bottomWords = splitList(tags[BOTTOM_KEY] ?? tags[OLD_BOTTOM_KEY]);
  const weeds = splitList(tags[WEED_KEY]);
  const features = featuresOf(tags);
  const divespot = tags["scuba_diving:divespot"];
  return {
    kind: guessKind(tags),
    level: isWayIn(tags)
      ? "access_point"
      : LEVELS.includes(divespot)
        ? divespot
        : "",
    // A shore access method is only written for a site away from its way in.
    offshore: tags[SHORE_KEY] === "yes",
    name: tags.name || "",
    names,
    entry: entriesFromTags(tags),
    // Read-only: ways in the page can't remove (see mappedEntries).
    mappedEntry: mappedEntries(tags),
    exit: directionFromTags(tags),
    waterbody: guessWaterbody(tags),
    maxdepth: tags["scuba_diving:maxdepth"] || "",
    bottom: Object.keys(BOTTOM_CHOICES).filter((c) =>
      BOTTOM_CHOICES[c].some((w) => bottomWords.includes(w)),
    ),
    growth: [
      ...(tags[SEAGRASS_KEY] ? ["seagrass"] : []),
      ...(weeds.includes("kelp") ? ["kelp"] : []),
      ...(weeds.some((w) => w !== "kelp") ? ["weed"] : []),
    ],
    // Read-only: a charted seabed, weed or seagrass object isn't the form's to change.
    chart: chartObject(tags),
    description: tags.description || "",
    wreckType: tags["wreck:type"] || "",
    wreckYear: tags["wreck:date_sunk"] || "",
    wiki: tags.wikipedia || tags.wikidata || "",
    cave:
      ["mine", "cavern", "cave"].find((v) => features.includes(v)) ||
      (tags.natural === "sinkhole" ? "sinkhole" : ""),
    access: tags.access || "",
    fee: tags.fee || "",
    reservation: tags.reservation || "",
    website: tags.website || "",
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
 * Tags for a dive site point: a new site, attraction or access point, or an
 * existing one being corrected. `a` holds only the touched answers, and an
 * answer replaces any older tag for the same thing. Kind-specific tags such as
 * historic=wreck are added only where the key is absent.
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
  const t = migrateTags(existing);
  // An existing site keeps its sport and divespot unless the diver changes
  // them; a new point, or a mapped cave that's becoming a dive site, gains them.
  if (isNew || addSport) t.sport = addToList(t.sport, "scuba_diving");
  let level =
    a.level || answersFromTags(existing).level || (isNew ? "yes" : "");
  // A boat dive is entered where it's dived, so it's the site itself.
  if (
    (isNew || "level" in a || "entry" in a) &&
    ["access_point", "attraction"].includes(level) &&
    boatOnly(a.entry ?? entriesFromTags(t))
  ) {
    level = "yes";
  }
  if (isNew || "level" in a || "entry" in a) {
    if (level === "access_point") {
      if (!isNode) {
        throw new Error(
          "A way in or out has to be a point, and this is a line or an area. Add a new point on its edge, where divers get in or out.",
        );
      }
      t.sport = addToList(t.sport, "scuba_diving");
      delete t["scuba_diving:divespot"];
    } else if (level) t["scuba_diving:divespot"] = level;
  }

  if ("name" in a) setOrDelete(t, "name", a.name.trim());
  if (a.names) {
    for (const [lang, name] of Object.entries(a.names))
      setOrDelete(t, `name:${lang}`, name.trim());
  }
  if ("description" in a) setOrDelete(t, "description", a.description.trim());
  if ("maxdepth" in a)
    setOrDelete(
      t,
      "scuba_diving:maxdepth",
      a.maxdepth === "" ? "" : normaliseDepth(a.maxdepth),
    );
  // The seabed and what grows on it are chart attributes, written for divers
  // on a node that isn't already that chart object: a charted seabed area,
  // weed or seagrass patch is left alone, and seamark:type is never written.
  const chart = chartObject(t);
  if ("bottom" in a && chart !== "seabed_area") {
    // Each form choice writes its first chart word, e.g. "mud, silt or clay" writes mud.
    setOrDelete(
      t,
      BOTTOM_KEY,
      a.bottom
        .filter((c) => c in BOTTOM_CHOICES)
        .map((c) => BOTTOM_CHOICES[c][0])
        .join(";"),
    );
  }
  if ("growth" in a) {
    if (chart !== "seagrass") {
      // Keep a species already given, such as posidonia.
      setOrDelete(
        t,
        SEAGRASS_KEY,
        a.growth.includes("seagrass") ? t[SEAGRASS_KEY] || "unspecified" : "",
      );
    }
    if (chart !== "weed") {
      const others = splitList(t[WEED_KEY]).filter((w) => w !== "kelp");
      const weeds = [
        ...(a.growth.includes("kelp") ? ["kelp"] : []),
        ...(a.growth.includes("weed")
          ? others.length
            ? others
            : ["sea_weed"]
          : []),
      ];
      setOrDelete(t, WEED_KEY, weeds.join(";"));
    }
  }

  // Kind-specific tags are written only when the diver chose the kind, or for
  // a new point. A way in or out isn't what's dived, so it has no kind.
  const kind =
    level === "access_point" ? null : a.kind || (isNew ? "other" : null);
  const addAbsent = (key, value) => {
    if (t[key] !== undefined) return;
    if (key === "natural" && mappedAround(value, around)) return;
    t[key] = value;
  };
  // One value, left out when another tag on the point already says it.
  const setFeature = (value) => {
    setOrDelete(t, FEATURE_KEY, value);
    delete t[OLD_TYPE_KEY];
  };
  if (kind === "wreck") {
    addAbsent("historic", "wreck");
    setFeature(t.historic === "wreck" ? "" : "wreck");
  }
  // A reef is almost always bigger than a dive site, so a point never claims
  // to be one: natural=reef belongs on the reef's own area.
  if (kind === "reef") setFeature(t.natural === "reef" ? "" : "reef");
  if (kind === "wall" || kind === "artificial_reef") setFeature(kind);
  if (kind === "other" && a.kind) setFeature("");
  // Overhead sites: a cave or cavern is entered through a cave entrance; a
  // cenote or other sinkhole is natural=sinkhole, and the wiki files cenotes
  // under sinkhole=pit.
  const overhead = (which) => {
    if (which === "cenote" || which === "sinkhole") {
      addAbsent("natural", "sinkhole");
      if (which === "cenote" && t.natural === "sinkhole")
        addAbsent("sinkhole", "pit");
      setFeature("");
    } else {
      // Flooded mine tunnels are man-made: no natural=cave_entrance.
      if (which !== "mine" && level === "yes")
        addAbsent("natural", "cave_entrance");
      setFeature(which);
    }
  };
  if (kind === "cave") {
    overhead(a.cave || answersFromTags(existing).cave || "cave");
  } else if (
    !kind &&
    level !== "access_point" &&
    a.cave &&
    guessKind(existing) === "cave"
  ) {
    overhead(a.cave);
  }

  if ("waterbody" in a) {
    if (a.waterbody === "spring" && level === "yes")
      addAbsent("natural", "spring");
    setOrDelete(t, "waterbody", waterSaid(t, a.waterbody) ? "" : a.waterbody);
    delete t[OLD_WATER_KEY];
  }

  if (
    isNew ||
    ["level", "entry", "offshore", "exit", "kind"].some((k) => k in a)
  ) {
    writeEntries(t, a, { level, isNode, existing });
  }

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
  applyPointAnswers(t, a);

  if (confirmed) {
    if ((t.verified || "").toLowerCase().startsWith("no")) delete t.verified;
    t.check_date = date;
  }
  return t;
}

/**
 * How divers get in and out. Where the pin is the way in, the general tags that
 * swimmers and kayakers share say so: waterway=access_point, steps and ladder.
 * Where the site is out in the water, scuba_diving:access_method says whether
 * divers reach it by boat, from shore or both.
 */
function writeEntries(t, a, { level, isNode, existing }) {
  const entries = a.entry ?? entriesFromTags(existing);
  const direction = a.exit ?? directionFromTags(existing);
  if (oldEntryList(t)) delete t[ENTRY_KEY];
  if ("exit" in a || t[EXIT_KEY] === "only") {
    setOrDelete(t, ENTRY_KEY, direction === "only" ? "no" : "");
    setOrDelete(t, EXIT_KEY, direction === "no" ? "no" : "");
  }
  // An attraction is reached on the dive, so it has no way in of its own.
  if (level === "attraction") return;
  // Anything else tagged for diving is a site, even with no divespot tag.
  const isSite = level !== "access_point";

  const fromLand = entries.some((v) => v !== "boat");
  const features = featuresOf(t);
  // The pin goes on whatever the logbook name belongs to, which may be out in
  // the water: always for a wreck, for anywhere boats also drop divers, and
  // where the diver says so. A point that's already an access point isn't.
  const offshore =
    isSite &&
    t.waterway !== "access_point" &&
    ((a.offshore ?? existing[SHORE_KEY] === "yes") ||
      entries.includes("boat") ||
      t.historic === "wreck" ||
      features.includes("wreck"));
  const setFlag = (key, on) => {
    if (on) t[key] = "yes";
    else if (t[key] === "yes") delete t[key];
  };
  setFlag(BOAT_KEY, isSite && entries.includes("boat"));
  setFlag(SHORE_KEY, offshore && fromLand);
  if (offshore) return;

  for (const key of ["steps", "ladder"])
    if (entries.includes(key) && t[key] === undefined) t[key] = "yes";
  // A way in or out is always an access point, because that's what marks it as
  // one. A site is one unless the water is below ground, in a
  // cave, cavern or mine, where the pin marks the entrance and not the
  // waterline. A slipway is a way in already, and a line or area isn't a point.
  const underground =
    t.natural === "cave_entrance" || OVERHEAD.some((v) => features.includes(v));
  if (
    isNode &&
    t.waterway === undefined &&
    t.leisure !== "slipway" &&
    (!isSite || (fromLand && !underground))
  ) {
    t.waterway = "access_point";
  }
}

/** Access, fee, booking and website for a dive point. */
function applyPointAnswers(t, a) {
  if ("access" in a) setOrDelete(t, "access", a.access);
  if ("fee" in a) setOrDelete(t, "fee", a.fee);
  if ("reservation" in a) setOrDelete(t, "reservation", a.reservation);
  if ("website" in a) setOrDelete(t, "website", normaliseWebsite(a.website));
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

/**
 * Throw if the change from `before` to `after` touches anything it mustn't:
 * a key off the allowlist, a changed natural or historic value, a written
 * `verified` or replaced scuba_diving tag, a `sport` list that lost or gained anything but scuba_diving,
 * or the attributes of a charted object, such as the surface of a node
 * that is itself a seamark:type=seabed_area.
 */
export function checkChange(before, after, allowlist) {
  const problems = [];
  const keys = new Set([...Object.keys(before), ...Object.keys(after)]);
  const chart = chartObject(before);
  for (const key of keys) {
    if (before[key] === after[key]) continue;
    if (!isEditable(key, allowlist))
      problems.push(`${key} is not on the allowlist`);
    else if (chart && key.startsWith(`seamark:${chart}:`))
      problems.push(`${key} is chart data on a seamark:type=${chart}`);
  }
  for (const key of [
    "natural",
    "sinkhole",
    "historic",
    "waterway",
    "steps",
    "ladder",
  ]) {
    if (before[key] !== undefined && before[key] !== after[key])
      problems.push(`${key} may be added but not changed`);
  }
  for (const key of ["verified", OLD_TYPE_KEY, OLD_WATER_KEY, OLD_BOTTOM_KEY]) {
    if (after[key] !== undefined && after[key] !== before[key])
      problems.push(`${key} may only be removed`);
  }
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
