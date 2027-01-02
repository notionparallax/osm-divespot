// SPDX-License-Identifier: GPL-2.0
// AI-generated (Claude)
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  COLOURS,
  describeAccess,
  misplacedName,
  needsDiver,
  siteKind,
  siteMarkerStyle,
} from "../docs/js/sitestyle.js";
import { displayName } from "../docs/js/ui.js";

const oldMansHat = {
  "scuba_diving:divespot": "Old Man's Hat",
  sport: "scuba_diving",
};
const trailDrum = { "scuba_diving:divespot": "attraction", ref: "25" };
const mantaBowl = {
  name: "Manta Bowl",
  sport: "scuba_diving",
  verified: "no, please check and del this tag",
};

test("the kind comes from scuba_diving:divespot", () => {
  assert.equal(siteKind({ "scuba_diving:divespot": "entry" }), "entry");
  assert.equal(siteKind(trailDrum), "attraction");
  assert.equal(siteKind({ "scuba_diving:divespot": "yes" }), "site");
  assert.equal(siteKind({ sport: "scuba_diving" }), "site");
  assert.equal(siteKind(oldMansHat), "site");
});

test("a name left in scuba_diving:divespot is found, real values aren't", () => {
  assert.equal(misplacedName(oldMansHat), "Old Man's Hat");
  for (const value of ["yes", "wreck", "water_tube", "*", ""])
    assert.equal(misplacedName({ "scuba_diving:divespot": value }), "");
});

test("sites that need a diver say why", () => {
  assert.match(needsDiver(mantaBowl), /old import/);
  assert.match(needsDiver(oldMansHat), /wrong tag/);
  assert.match(needsDiver({ sport: "scuba_diving" }), /no name/);
  assert.equal(needsDiver({ name: "Shark Point" }), "");
  assert.equal(needsDiver(trailDrum), "", "a numbered marker is fine");
});

test("hollow markers need a diver, filled ones don't", () => {
  assert.equal(siteMarkerStyle(mantaBowl).fillOpacity, 0);
  assert.equal(siteMarkerStyle(mantaBowl).color, COLOURS.site);
  assert.ok(siteMarkerStyle({ name: "Shark Point" }).fillOpacity > 0);
  const entry = siteMarkerStyle({
    name: "Steps",
    "scuba_diving:divespot": "entry",
  });
  assert.equal(entry.fillColor, COLOURS.entry);
});

test("attractions are small white dots", () => {
  const style = siteMarkerStyle(trailDrum);
  assert.equal(style.fillColor, COLOURS.attraction);
  assert.ok(style.radius < siteMarkerStyle({ name: "Shark Point" }).radius);
});

test("names fall back to a ref, then a misplaced name", () => {
  assert.equal(displayName(trailDrum), "25");
  assert.equal(displayName(oldMansHat), "Old Man's Hat");
  assert.equal(displayName({}), "(no name)");
});

test("a way in or out is green whatever it's called, and needs no name", () => {
  for (const steps of [
    { waterway: "access_point", sport: "scuba_diving" },
    { "scuba_diving:divespot": "access_point" },
  ]) {
    assert.equal(siteKind(steps), "entry");
    assert.equal(needsDiver(steps), "");
  }
  // A dive site where divers get in has both tags, and is still a site.
  assert.equal(
    siteKind({
      waterway: "access_point",
      sport: "scuba_diving",
      "scuba_diving:divespot": "yes",
    }),
    "site",
  );
});

test("direction is described in words", () => {
  assert.equal(describeAccess({}), "");
  assert.match(describeAccess({ "scuba_diving:exit": "no" }), /not out/);
  assert.match(describeAccess({ "scuba_diving:exit": "only" }), /only get out/);
  assert.match(describeAccess({ "scuba_diving:entry": "no" }), /only get out/);
  assert.match(
    describeAccess({
      "scuba_diving:exit": "only",
      "scuba_diving:exit:conditional": "yes @ (May-Sep)",
    }),
    /only get out.*seasons differ/,
  );
});

test("a trail marker is a small dot that needs no name, not an attraction", () => {
  const drum = {
    sport: "scuba_diving",
    tourism: "information",
    information: "route_marker",
    ref: "1",
  };
  assert.equal(siteKind(drum), "marker");
  assert.equal(needsDiver(drum), "");
  assert.deepEqual(siteMarkerStyle(drum), siteMarkerStyle(trailDrum));
  assert.equal(displayName(drum), "1");
});
