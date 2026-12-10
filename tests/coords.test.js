// SPDX-License-Identifier: GPL-2.0
// AI-generated (Claude)
import { test } from "node:test";
import assert from "node:assert/strict";
import { parseCoords } from "../docs/js/coords.js";

const near = (got, lat, lon) => {
  assert.ok(got, "expected a position");
  assert.ok(Math.abs(got.lat - lat) < 1e-5, `lat ${got.lat} != ${lat}`);
  assert.ok(Math.abs(got.lon - lon) < 1e-5, `lon ${got.lon} != ${lon}`);
};

test("decimal pairs with comma, space or semicolon", () => {
  near(parseCoords("-33.718088, 151.324035"), -33.718088, 151.324035);
  near(parseCoords("-33.718088 151.324035"), -33.718088, 151.324035);
  near(parseCoords("+50.8022;7.2193"), 50.8022, 7.2193);
});

test("degrees and decimal minutes with letters after", () => {
  near(
    parseCoords("33°43.085'S 151°19.442'E"),
    -(33 + 43.085 / 60),
    151 + 19.442 / 60,
  );
});

test("letters before, and longitude first", () => {
  near(
    parseCoords("S33 43.085 E151 19.442"),
    -(33 + 43.085 / 60),
    151 + 19.442 / 60,
  );
  near(
    parseCoords("E151 19.442 S33 43.085"),
    -(33 + 43.085 / 60),
    151 + 19.442 / 60,
  );
  near(
    parseCoords("N 50° 48.150' E 7° 13.157'"),
    50 + 48.15 / 60,
    7 + 13.157 / 60,
  );
});

test("degrees, minutes and seconds, with typographic marks", () => {
  near(
    parseCoords("33 43 5.1 S, 151 19 26.5 E"),
    -(33 + 43 / 60 + 5.1 / 3600),
    151 + 19 / 60 + 26.5 / 3600,
  );
  near(
    parseCoords("33°43′5.1″S 151°19′26.5″E"),
    -(33 + 43 / 60 + 5.1 / 3600),
    151 + 19 / 60 + 26.5 / 3600,
  );
});

test("degrees and minutes without letters use signs", () => {
  near(
    parseCoords("-33 43.085 151 19.442"),
    -(33 + 43.085 / 60),
    151 + 19.442 / 60,
  );
});

test("rejects what can't be read or can't exist", () => {
  for (const bad of [
    "",
    "abc",
    "91, 0",
    "0, 181",
    "33 61 S 151 0 E",
    "33 43.5 10 S 151 0 E",
    "-33 43 S 151 E",
    "N 33 N 151",
    "33.5 S",
    "1 2 3",
    "MGA 56 340000 6270000",
  ]) {
    assert.equal(parseCoords(bad), null, `should reject "${bad}"`);
  }
});
