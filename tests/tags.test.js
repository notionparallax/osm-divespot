// SPDX-License-Identifier: GPL-2.0
// AI-generated (Claude)
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  parseAllowlist,
  isEditable,
  normaliseDepth,
  parseWikiLink,
  answersFromTags,
  touchedAnswers,
  buildPointTags,
  buildAreaTags,
  checkChange,
  diffTags,
  guessKind,
  normaliseWebsite,
  parseDiveDate,
  today,
} from "../docs/js/tags.js";

const allowlist = parseAllowlist(
  readFileSync(new URL("../docs/editable-tags.txt", import.meta.url), "utf8"),
);
const hastie = JSON.parse(
  readFileSync(
    new URL("./fixtures/george-h-hastie.json", import.meta.url),
    "utf8",
  ),
);

test("allowlist protects chart, depth and contact tags", () => {
  for (const key of [
    "seamark:type",
    "seamark:wreck:category",
    "depth",
    "depth:source_quality",
    "opening_hours",
    "addr:street",
    "surface",
    "wreck:cargo",
    "scuba_diving:depth:extra",
  ]) {
    assert.equal(isEditable(key, allowlist), false, key);
  }
  for (const key of [
    "name",
    "name:de",
    "name:zh-Hant",
    "scuba_diving:maxdepth",
    "scuba_diving:bottom_type",
    "check_date",
    "wikipedia",
    "ele",
  ]) {
    assert.equal(isEditable(key, allowlist), true, key);
  }
});

test("depth is unsigned metres", () => {
  assert.equal(normaliseDepth("45.5"), "45.5");
  assert.equal(normaliseDepth("45.50 m"), "45.5");
  assert.equal(normaliseDepth("18m"), "18");
  for (const bad of ["-40", "abc", "5-30", "0", "900"])
    assert.throws(() => normaliseDepth(bad), bad);
});

test("the dive date is a past day, from a date or a dive log's date and time", () => {
  assert.equal(parseDiveDate("2026-11-30", "2026-12-10"), "2026-11-30");
  assert.equal(
    parseDiveDate("2026-11-30T09:15:00+11:00", "2026-12-10"),
    "2026-11-30",
  );
  for (const bad of ["30/11/2026", "2026-02-30", "", "2026-12-11"]) {
    assert.throws(() => parseDiveDate(bad, "2026-12-10"), bad);
  }
  assert.equal(today(new Date(2026, 0, 5, 8, 30)), "2026-01-05");
});

test("a new point records the day of the dive as check_date", () => {
  const tags = buildPointTags(
    {},
    { level: "yes", name: "Shark Point" },
    { isNew: true, confirmed: true, date: "2026-11-30" },
  );
  assert.equal(tags.check_date, "2026-11-30");
});

test("wiki links", () => {
  assert.deepEqual(parseWikiLink("en:SS Yongala"), {
    wikipedia: "en:SS Yongala",
  });
  assert.deepEqual(parseWikiLink("https://en.wikipedia.org/wiki/SS_Yongala"), {
    wikipedia: "en:SS Yongala",
  });
  assert.deepEqual(parseWikiLink("q1286267"), { wikidata: "Q1286267" });
  assert.throws(() => parseWikiLink("SS Yongala"));
});

test("a new wreck point gets the wreck tags, and a boat dive is the site itself", () => {
  const tags = buildPointTags(
    {},
    {
      kind: "wreck",
      level: "attraction",
      name: " SS Yongala ",
      entry: ["boat"],
      maxdepth: "28 m",
      bottom: ["sand", "mud"],
      wreckType: "ship",
      wreckYear: "1911",
      wiki: "en:SS Yongala",
    },
    { isNew: true },
  );
  assert.deepEqual(tags, {
    sport: "scuba_diving",
    "scuba_diving:divespot": "yes",
    name: "SS Yongala",
    "scuba_diving:entry": "boat",
    "scuba_diving:maxdepth": "28",
    "scuba_diving:bottom_type": "sand;mud",
    historic: "wreck",
    "scuba_diving:type": "wreck",
    "wreck:type": "ship",
    "wreck:date_sunk": "1911",
    wikipedia: "en:SS Yongala",
  });
  checkChange({}, tags, allowlist);
});

test("a new cave entry point gets natural=cave_entrance; a cavern says so", () => {
  const tags = buildPointTags(
    {},
    { kind: "cave", level: "entry", name: "Eagle's Nest", cave: "cavern" },
    { isNew: true },
  );
  assert.equal(tags.natural, "cave_entrance");
  assert.equal(tags["scuba_diving:type"], "cavern");
});

test("a boat reef is the site, but never claims to be the reef", () => {
  const boat = buildPointTags(
    {},
    { kind: "reef", level: "entry", name: "Cheese Bommie", entry: ["boat"] },
    { isNew: true },
  );
  assert.equal(boat["scuba_diving:divespot"], "yes");
  assert.equal(boat["scuba_diving:type"], "reef");
  assert.equal(boat.natural, undefined);
  assert.equal(boat.reef, undefined);
  checkChange({}, boat, allowlist);
  // An existing entry-level site keeps its level until the diver touches level or entry.
  const old = {
    sport: "scuba_diving",
    "scuba_diving:divespot": "entry",
    "scuba_diving:entry": "boat",
    name: "Old",
  };
  assert.equal(
    buildPointTags(old, { maxdepth: "20" })["scuba_diving:divespot"],
    "entry",
  );
  assert.equal(
    buildPointTags(old, { level: "entry" })["scuba_diving:divespot"],
    "yes",
  );
  assert.equal(
    answersFromTags({ "scuba_diving:divespot": "yes" }).level,
    "yes",
  );
});

test("a point inside a mapped sinkhole or reef doesn't map it again", () => {
  const lake = {
    natural: "water",
    water: "sinkhole",
    sinkhole: "pit",
    name: "Little Blue Lake",
  };
  const entry = buildPointTags(
    {},
    { kind: "cave", level: "entry", name: "Little Blue Lake", cave: "cenote" },
    { isNew: true, around: [lake] },
  );
  assert.equal(entry.natural, undefined);
  assert.equal(entry.sinkhole, undefined);
  // A cave entrance inside a lake is a separate feature, so it's still added.
  const cave = buildPointTags(
    {},
    { kind: "cave", level: "entry", name: "Lake cave", cave: "cave" },
    { isNew: true, around: [{ natural: "water" }] },
  );
  assert.equal(cave.natural, "cave_entrance");
});

test("a shore or pier entry is a waterway=access_point; caves, springs and boats aren't", () => {
  const pier = buildPointTags(
    {},
    {
      kind: "other",
      level: "entry",
      name: "Rye pier",
      entry: ["pier", "steps"],
    },
    { isNew: true },
  );
  assert.equal(pier.waterway, "access_point");
  checkChange({}, pier, allowlist);
  const cave = buildPointTags(
    {},
    {
      kind: "cave",
      level: "entry",
      name: "Nettlebed",
      entry: ["ladder"],
      cave: "cave",
    },
    { isNew: true },
  );
  assert.equal(cave.waterway, undefined);
  const spring = buildPointTags(
    {},
    { kind: "spring", level: "entry", name: "Ginnie", entry: ["steps"] },
    { isNew: true },
  );
  assert.equal(spring.waterway, undefined);
  const boat = buildPointTags(
    {},
    { kind: "wreck", level: "entry", name: "Wreck", entry: ["boat"] },
    { isNew: true },
  );
  assert.equal(boat.waterway, undefined);
  const feature = buildPointTags(
    {},
    { kind: "wreck", level: "attraction", name: "Drum", entry: ["shore"] },
    { isNew: true },
  );
  assert.equal(feature.waterway, undefined);
  // A pier into a lake that already maps the sinkhole is an access point, not a sinkhole.
  const lake = buildPointTags(
    {},
    {
      kind: "cave",
      level: "entry",
      name: "Little Blue Lake",
      entry: ["pier", "ladder"],
      cave: "cenote",
    },
    { isNew: true, around: [{ natural: "water", water: "sinkhole" }] },
  );
  assert.equal(lake.natural, undefined);
  assert.equal(lake.waterway, "access_point");
  // Flooded mine tunnels are an overhead site, entered below ground: no access point, no cave entrance.
  const mine = buildPointTags(
    {},
    {
      kind: "cave",
      level: "entry",
      name: "Blair Athol Mine",
      entry: ["shore"],
      cave: "mine",
    },
    { isNew: true },
  );
  assert.equal(mine["scuba_diving:type"], "mine");
  assert.equal(mine.natural, undefined);
  assert.equal(mine.waterway, undefined);
  assert.equal(guessKind(mine), "cave");
  assert.equal(answersFromTags(mine).cave, "mine");
  // A flooded open pit is open water, like a quarry: it is an access point.
  const pit = buildPointTags(
    {},
    { kind: "lake", level: "entry", name: "Open pit", entry: ["shore"] },
    { isNew: true },
  );
  assert.equal(pit.waterway, "access_point");
  // A cave whose entrance is mapped by an area around it still isn't one.
  const cavern = buildPointTags(
    {},
    {
      kind: "cave",
      level: "entry",
      name: "Cavern",
      entry: ["ladder"],
      cave: "cavern",
    },
    { isNew: true, around: [{ natural: "cave_entrance" }] },
  );
  assert.equal(cavern.waterway, undefined);
  // A slipway is already the way in; a way isn't a point; an existing waterway is never changed.
  assert.equal(
    buildPointTags({ leisure: "slipway" }, { level: "entry", entry: ["shore"] })
      .waterway,
    undefined,
  );
  assert.equal(
    buildPointTags({}, { level: "entry", entry: ["shore"] }, { isNode: false })
      .waterway,
    undefined,
  );
  assert.equal(
    buildPointTags({ waterway: "canal" }, { level: "entry", entry: ["shore"] })
      .waterway,
    "canal",
  );
  assert.throws(
    () =>
      checkChange(
        { waterway: "canal" },
        { waterway: "access_point" },
        allowlist,
      ),
    /waterway may be added/,
  );
  // An untouched existing entry isn't changed.
  assert.equal(
    buildPointTags(
      { "scuba_diving:divespot": "entry", "scuba_diving:entry": "shore" },
      { maxdepth: "5" },
    ).waterway,
    undefined,
  );
});

test("a mapped cave entrance becomes a dive site without losing its tags", () => {
  const pines = {
    access: "permit",
    description:
      "Public can view cave entrance, divers require licence and permit",
    fee: "no",
    name: "Pines Cave",
    natural: "cave_entrance",
    sinkhole: "pit",
  };
  const after = buildPointTags(
    pines,
    { kind: "cave", level: "entry", cave: "cave", maxdepth: "35" },
    { addSport: true },
  );
  assert.equal(after.sport, "scuba_diving");
  assert.equal(after["scuba_diving:divespot"], "entry");
  assert.equal(after["scuba_diving:type"], "cave");
  assert.equal(after["scuba_diving:maxdepth"], "35");
  for (const k of Object.keys(pines)) assert.equal(after[k], pines[k], k);
  checkChange(pines, after, allowlist);
});

test("a cenote is a sinkhole pit; a spring is a spring", () => {
  const cenote = buildPointTags(
    {},
    { kind: "cave", level: "entry", name: "Dos Ojos", cave: "cenote" },
    { isNew: true },
  );
  assert.equal(cenote.natural, "sinkhole");
  assert.equal(cenote.sinkhole, "pit");
  assert.equal(cenote["scuba_diving:type"], undefined);
  checkChange({}, cenote, allowlist);
  const sinkhole = buildPointTags(
    {},
    { kind: "cave", level: "attraction", name: "Blue Hole", cave: "sinkhole" },
    { isNew: true },
  );
  assert.equal(sinkhole.natural, "sinkhole");
  assert.equal(sinkhole.sinkhole, undefined);
  const spring = buildPointTags(
    {},
    { kind: "spring", level: "entry", name: "Ginnie Spring" },
    { isNew: true },
  );
  assert.equal(spring.natural, "spring");
  // An existing cenote mapped as water keeps natural=water.
  const water = buildPointTags(
    { natural: "water", sport: "scuba_diving" },
    { kind: "cave", cave: "cenote" },
  );
  assert.equal(water.natural, "water");
  assert.equal(water.sinkhole, undefined);
  assert.equal(guessKind({ natural: "sinkhole" }), "cave");
  assert.equal(answersFromTags({ natural: "sinkhole" }).cave, "sinkhole");
});

test("confirming George H. Hastie touches only verified and check_date", () => {
  const after = buildPointTags(
    hastie.tags,
    {},
    { confirmed: true, date: "2026-12-02" },
  );
  checkChange(hastie.tags, after, allowlist);
  const changed = diffTags(hastie.tags, after).filter(
    (r) => r.change !== "same",
  );
  assert.deepEqual(changed, [
    {
      key: "check_date",
      before: undefined,
      after: "2026-12-02",
      change: "added",
    },
    {
      key: "verified",
      before: "no, please check and del this tag",
      after: undefined,
      change: "removed",
    },
  ]);
  // Every chart and depth tag comes back byte for byte.
  for (const key of Object.keys(hastie.tags).filter(
    (k) => k.startsWith("seamark:") || k.startsWith("depth"),
  )) {
    assert.equal(after[key], hastie.tags[key], key);
  }
});

test("correcting one field leaves the untouched ones alone", () => {
  const start = answersFromTags(hastie.tags);
  assert.equal(start.kind, "wreck");
  const current = { ...start, maxdepth: "12", entry: ["boat"] };
  const a = touchedAnswers(start, current);
  assert.deepEqual(Object.keys(a).sort(), ["entry", "maxdepth"]);
  const after = buildPointTags(hastie.tags, a);
  const changed = diffTags(hastie.tags, after)
    .filter((r) => r.change !== "same")
    .map((r) => r.key);
  assert.deepEqual(changed, ["scuba_diving:entry", "scuba_diving:maxdepth"]);
});

test("names in other languages are added and removed", () => {
  const before = {
    name: "Kreidesee",
    "name:en": "Chalk Lake",
    sport: "scuba_diving",
  };
  const start = answersFromTags(before);
  const a = touchedAnswers(start, {
    ...start,
    names: { en: "", de: "Kreidesee Hemmoor" },
  });
  const after = buildPointTags(before, a);
  assert.equal(after["name:en"], undefined);
  assert.equal(after["name:de"], "Kreidesee Hemmoor");
});

test("an area keeps its sport list and natural tag", () => {
  const lake = {
    natural: "water",
    water: "lake",
    name: "Gurrensee",
    sport: "swimming",
  };
  const after = buildAreaTags(lake, {
    fee: "yes",
    ele: "275 m",
    access: "permit",
  });
  assert.equal(after.sport, "swimming;scuba_diving");
  assert.equal(after.natural, "water");
  assert.equal(after.ele, "275");
  checkChange(lake, after, allowlist);
});

test("booking and website move out of the description into their own tags", () => {
  const pines = {
    access: "permit",
    fee: "no",
    name: "Pines Cave",
    natural: "cave_entrance",
    sport: "scuba_diving",
    description: "Divers must book via the CDAA website",
  };
  const start = answersFromTags(pines);
  const a = touchedAnswers(start, {
    ...start,
    reservation: "required",
    website: "cavedivers.com.au",
    description: "",
  });
  const after = buildPointTags(pines, a);
  assert.equal(after.reservation, "required");
  assert.equal(after.website, "https://cavedivers.com.au");
  assert.equal(after.description, undefined);
  checkChange(pines, after, allowlist);
  const lake = buildAreaTags(
    { natural: "water" },
    { reservation: "recommended", website: "http://example.org/dive" },
  );
  assert.equal(lake.reservation, "recommended");
  assert.equal(lake.website, "http://example.org/dive");
});

test("a website must be a web address", () => {
  assert.equal(normaliseWebsite(""), "");
  assert.equal(
    normaliseWebsite(" https://example.org/a?b=1 "),
    "https://example.org/a?b=1",
  );
  assert.throws(() => normaliseWebsite("call the shop"), /Website should be/);
  assert.throws(() => normaliseWebsite("localhost"), /Website should be/);
});

test("checkChange refuses forbidden edits", () => {
  assert.throws(
    () => checkChange(hastie.tags, { ...hastie.tags, depth: "30" }, allowlist),
    /depth is not on the allowlist/,
  );
  assert.throws(
    () =>
      checkChange(
        hastie.tags,
        { ...hastie.tags, historic: "aircraft_wreck" },
        allowlist,
      ),
    /historic may be added/,
  );
  assert.throws(
    () =>
      checkChange(hastie.tags, { ...hastie.tags, verified: "yes" }, allowlist),
    /verified may only be removed/,
  );
  assert.throws(
    () =>
      checkChange(
        { sport: "swimming;scuba_diving" },
        { sport: "scuba_diving" },
        allowlist,
      ),
    /sport may only/,
  );
  const withoutSeamark = { ...hastie.tags };
  delete withoutSeamark["seamark:type"];
  assert.throws(
    () => checkChange(hastie.tags, withoutSeamark, allowlist),
    /seamark:type/,
  );
});

test("kind guesses", () => {
  assert.equal(guessKind({ natural: "water" }), "lake");
  assert.equal(guessKind({ "scuba_diving:type": "wall" }), "wall");
  assert.equal(guessKind({ leisure: "sports_centre" }), "pool");
  assert.equal(guessKind({}), "other");
});
