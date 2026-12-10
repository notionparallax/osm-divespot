// SPDX-License-Identifier: GPL-2.0
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { buildChangePlan } from "../docs/js/plan.js";
import {
  answersFromTags,
  KINDS,
  LEVELS,
  parseAllowlist,
} from "../docs/js/tags.js";

const allowlist = parseAllowlist(
  readFileSync(new URL("../docs/editable-tags.txt", import.meta.url), "utf8"),
);
const pin = { lat: -33.7, lon: 151.3 };
const date = "2026-12-01";

function pointAnswers(tags = {}, changes = {}) {
  return { ...answersFromTags(tags), ...changes };
}

test("new and existing points make the expected transition", () => {
  const newPoint = buildChangePlan({
    mode: "new",
    pin,
    start: { point: answersFromTags({}) },
    around: [],
    pointAnswers: pointAnswers(
      {},
      { kind: "reef", level: "yes", name: "Bommie", entry: ["boat"] },
    ),
    date,
    allowlist,
  });
  assert.equal(newPoint.create.length, 1);
  assert.equal(newPoint.modify.length, 0);
  assert.equal(newPoint.create[0].tags["scuba_diving:type"], "reef");
  assert.equal(newPoint.create[0].tags.check_date, date);

  const existing = {
    type: "node",
    id: 1,
    version: 4,
    lat: pin.lat,
    lon: pin.lon,
    tags: {
      name: "Old name",
      sport: "swimming;scuba_diving",
      "scuba_diving:divespot": "yes",
    },
  };
  const correction = buildChangePlan({
    mode: "existing",
    pin,
    target: existing,
    start: { point: answersFromTags(existing.tags) },
    around: [],
    pointAnswers: pointAnswers(existing.tags, { name: "New name" }),
    allowlist,
  });
  assert.equal(correction.modify[0].tags.name, "New name");
  assert.equal(correction.modify[0].tags.sport, "swimming;scuba_diving");

  const lockedWay = buildChangePlan({
    mode: "existing",
    pin: { lat: -34, lon: 152 },
    target: {
      ...existing,
      type: "way",
      id: 8,
      nodes: [1, 2, 1],
    },
    start: { point: answersFromTags(existing.tags) },
    around: [],
    pointAnswers: pointAnswers(existing.tags, { name: "Way name" }),
    moved: true,
    allowlist,
  });
  assert.equal(lockedWay.modify[0].lat, existing.lat);
  assert.equal(lockedWay.modify[0].lon, existing.lon);

  const confirmation = buildChangePlan({
    mode: "existing",
    pin,
    target: existing,
    start: { point: answersFromTags(existing.tags) },
    around: [],
    pointAnswers: pointAnswers(existing.tags),
    confirmed: true,
    date,
    allowlist,
  });
  assert.equal(confirmation.modify[0].tags.check_date, date);

  const feature = {
    type: "node",
    id: 2,
    version: 1,
    lat: pin.lat,
    lon: pin.lon,
    tags: { natural: "cave_entrance", name: "Cave" },
  };
  const becoming = buildChangePlan({
    mode: "existing",
    pin,
    target: feature,
    start: { point: answersFromTags(feature.tags) },
    around: [],
    pointAnswers: pointAnswers(feature.tags, {
      kind: "cave",
      cave: "cave",
      level: "entry",
    }),
    date,
    allowlist,
  });
  assert.equal(becoming.modify[0].tags.sport, "scuba_diving");
  assert.equal(becoming.modify[0].tags.natural, "cave_entrance");

  assert.throws(
    () =>
      buildChangePlan({
        mode: "area",
        pin,
        start: { point: answersFromTags({}) },
        around: [],
        pointAnswers: pointAnswers({}),
        allowlist,
      }),
    /Unknown change mode/,
  );
});

test("every offered kind and placement builds a valid tag transition", () => {
  const expected = {
    wreck: { historic: "wreck", "scuba_diving:type": "wreck" },
    reef: { "scuba_diving:type": "reef" },
    wall: { "scuba_diving:type": "wall" },
    cave: { natural: "cave_entrance", "scuba_diving:type": "cave" },
    spring: { natural: "spring" },
    lake: {},
    beach: {},
    pool: { "scuba_diving:type": "pool" },
    other: {},
  };
  for (const kind of Object.keys(KINDS)) {
    for (const level of LEVELS) {
      const plan = buildChangePlan({
        mode: "new",
        pin,
        start: { point: answersFromTags({}) },
        around: [],
        pointAnswers: pointAnswers(
          {},
          { kind, cave: "cave", level, name: `${kind} ${level}` },
        ),
        date,
        allowlist,
      });
      const tags = plan.create[0].tags;
      assert.equal(tags["scuba_diving:divespot"], level, `${kind}/${level}`);
      for (const [key, value] of Object.entries(expected[kind])) {
        if (level === "attraction" && ["natural"].includes(key)) continue;
        assert.equal(tags[key], value, `${kind}/${level}: ${key}`);
      }
    }
  }
});
