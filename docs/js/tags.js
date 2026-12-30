// SPDX-License-Identifier: GPL-2.0
// AI-generated (Claude)
// Turns the diver's form answers into OpenStreetMap tags, and checks that a
// change only touches tags the page is allowed to edit (editable-tags.txt).

/** What divers dive, written to scuba_diving:type. */
export const KINDS = {
  wreck: "Wreck",
  reef: "Reef",
  wall: "Wall",
  cave: "Cave, cavern, cenote, sinkhole or mine tunnels",
  artificial: "Artificial: made or placed by people",
  other: "Other",
};

/**
 * The kind of water, written to scuba_diving:waterbody. Sea is the default,
 * so it writes nothing. Values follow water=* where one fits.
 */
export const WATERBODIES = {
  "": "Sea or ocean",
  lagoon: "Lagoon",
  lake: "Lake",
  reservoir: "Reservoir",
  river: "River",
  quarry: "Flooded quarry or open pit",
  sinkhole: "Sinkhole or cenote",
  spring: "Spring",
  underground: "Underground: a cave or flooded mine",
  pool: "Swimming pool",
};

export const ENTRY_VALUES = ["shore", "boat", "pier", "steps", "ladder"];

/**
 * Values of scuba_diving:divespot the form offers. yes: a dive site, which is
 * whatever the name in a diver's logbook belongs to, with the pin on it.
 * attraction: something seen on a dive that's logged under another name.
 * access_point: a way in or out that isn't the site itself.
 */
export const LEVELS = ["yes", "attraction", "access_point"];

/** scuba_diving:exit: unset is in and out, no is in only, only is out only. */
export const EXITS = ["", "no", "only"];

/** Entries from land or a structure, which make a point a waterway=access_point. */
export const ACCESS_POINT_ENTRIES = ["shore", "pier", "steps", "ladder"];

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
  if (
    ["artificial", "attraction", "artificial_reef"].some((v) =>
      type.includes(v),
    )
  )
    return "artificial";
  return "other";
}

/** Best guess at the kind of water from existing tags; "" for sea or unknown. */
export function guessWaterbody(tags) {
  const own = tags["scuba_diving:waterbody"];
  if (own) return own;
  const type = splitList(tags["scuba_diving:type"]);
  for (const value of ["quarry", "lagoon", "lake", "river", "pool"])
    if (type.includes(value)) return value;
  // Mine tunnels are always below ground; a cave may be in the sea, so isn't guessed.
  if (type.includes("mine")) return "underground";
  if (tags.natural === "spring") return "spring";
  if (tags.natural === "water" && tags.water in WATERBODIES) return tags.water;
  if (tags.natural === "water") return "lake";
  if (["swimming_pool", "sports_centre"].includes(tags.leisure)) return "pool";
  return "";
}

/**
 * Bring a dive point's tags up to date: scuba_diving:bottom_type moves to the
 * seabed chart attribute, and scuba_diving:type=attraction becomes
 * artificial. Used whenever a diver saves, so old tags change only alongside
 * an edit someone made. divespot=entry isn't changed here: most old entries
 * are dive sites (yes), some are only ways in (access_point), and only a
 * diver can say which (see oldEntry).
 */
export function migrateTags(tags) {
  const t = { ...tags };
  if (t[OLD_BOTTOM_KEY] !== undefined && chartObject(t) !== "seabed_area") {
    if (t[BOTTOM_KEY] === undefined) t[BOTTOM_KEY] = t[OLD_BOTTOM_KEY];
    delete t[OLD_BOTTOM_KEY];
  }
  const type = splitList(t["scuba_diving:type"]);
  if (type.includes("attraction")) {
    t["scuba_diving:type"] = [
      ...new Set(type.map((v) => (v === "attraction" ? "artificial" : v))),
    ].join(";");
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
  const type = splitList(tags["scuba_diving:type"]);
  const divespot = tags["scuba_diving:divespot"];
  return {
    kind: guessKind(tags),
    level: LEVELS.includes(divespot) ? divespot : "",
    // Not stored in the tags: the diver says so when it matters.
    offshore: false,
    name: tags.name || "",
    names,
    entry: splitList(tags["scuba_diving:entry"]).filter((v) =>
      ENTRY_VALUES.includes(v),
    ),
    exit: EXITS.includes(tags["scuba_diving:exit"])
      ? tags["scuba_diving:exit"]
      : "",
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
 * existing one being corrected. `a` holds only the touched answers. Old tags
 * are brought up to date first (migrateTags). Kind-specific tags such as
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
    ["access_point", "attraction"].includes(t["scuba_diving:divespot"])
  ) {
    t["scuba_diving:divespot"] = "yes";
  }
  if ("exit" in a) setOrDelete(t, "scuba_diving:exit", a.exit);
  if ("waterbody" in a) setOrDelete(t, "scuba_diving:waterbody", a.waterbody);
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

  // Kind-specific tags are written only when the diver chose the kind, or for a new point.
  const kind = a.kind || (isNew ? "other" : null);
  const level = t["scuba_diving:divespot"];
  // A point with a way in: a dive site, or a way in or out.
  const isEntry = level === "access_point" || level === "yes";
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
  if (kind === "artificial") addType("artificial");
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
  if (a.waterbody === "spring" && isEntry) addAbsent("natural", "spring");
  // The pin goes on whatever the logbook name belongs to, which may be out in
  // the water: always for a wreck, for anywhere boats also drop divers, and
  // where the diver says so. Then the entry says how divers reach the site,
  // and the general tags for steps, ladders and access points would be wrong.
  const entries = splitList(t["scuba_diving:entry"]);
  const offshore =
    level === "yes" &&
    (Boolean(a.offshore) ||
      entries.includes("boat") ||
      t.historic === "wreck" ||
      splitList(t["scuba_diving:type"]).includes("wreck"));
  // Steps and ladders are also general tags that swimmers' apps read.
  if ((isNew || "entry" in a) && isEntry && !offshore) {
    if (entries.includes("steps")) addAbsent("steps", "yes");
    if (entries.includes("ladder")) addAbsent("ladder", "yes");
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

  // A dive site or a way in, reached from land or a structure, is where
  // divers get into the water: waterway=access_point, which swimmers and
  // kayakers share. Not where the pin is offshore; not where the water is below ground, in a cave,
  // cavern or mine, since the point marks the entrance and not the waterline;
  // not on a sinkhole or spring, which is the way in already; and not on a
  // way, such as a pier drawn as an area.
  const touchedEntry = isNew || "level" in a || "entry" in a || "kind" in a;
  const underground = splitList(t["scuba_diving:type"]).some((v) =>
    ["cave", "cavern", "mine"].includes(v),
  );
  const viaFeature =
    underground || ["cave_entrance", "sinkhole", "spring"].includes(t.natural);
  if (
    touchedEntry &&
    isNode &&
    isEntry &&
    !offshore &&
    !viaFeature &&
    t.leisure !== "slipway" &&
    entries.some((v) => ACCESS_POINT_ENTRIES.includes(v))
  ) {
    addAbsent("waterway", "access_point");
  }

  if (confirmed) {
    if ((t.verified || "").toLowerCase().startsWith("no")) delete t.verified;
    t.check_date = date;
  }
  return t;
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
 * `verified`, a `sport` list that lost or gained anything but scuba_diving,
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
