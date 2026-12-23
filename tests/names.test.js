// SPDX-License-Identifier: GPL-2.0
// AI-generated (Claude)

import { test } from "node:test";
import assert from "node:assert/strict";

import {
  inScripts,
  readableName,
  scriptsOf,
  translatedName,
} from "../docs/js/names.js";

// node/14334571159
const blueGrotto = {
  name: "青の洞窟",
  "name:en": "Blue Grotto",
  "name:ja-Hira": "あおのどうくつ",
  "name:ja-Latn": "Ao-no-dōkutsu",
};

test("languages map to the scripts they're written in", () => {
  assert.deepEqual(scriptsOf("en-AU"), ["Latn"]);
  assert.deepEqual(scriptsOf("ru"), ["Cyrl"]);
  assert.deepEqual(scriptsOf("ja"), ["Hani", "Hira", "Kana"]);
  assert.deepEqual(scriptsOf("not a language"), []);
});

test("a name is in a script when most of its letters are", () => {
  assert.ok(inScripts("Gouldens Sinkhole", ["Latn"]));
  assert.ok(!inScripts("青の洞窟", ["Latn"]));
  assert.ok(inScripts("青の洞窟", scriptsOf("ja")));
  assert.ok(inScripts("12", ["Latn"]), "nothing to read");
});

test("a name in the diver's language comes first", () => {
  assert.equal(translatedName(blueGrotto, ["en-AU", "en"]), "Blue Grotto");
  assert.equal(
    translatedName({ ...blueGrotto, "name:es": "Gruta Azul" }, ["es", "en"]),
    "Gruta Azul",
  );
});

test("otherwise a name in the diver's script, not English by preference", () => {
  assert.equal(translatedName(blueGrotto, ["es"]), "Ao-no-dōkutsu");
  const noSpelling = { ...blueGrotto };
  delete noSpelling["name:ja-Latn"];
  assert.equal(translatedName(noSpelling, ["es"]), "Blue Grotto");
  assert.equal(
    translatedName({ ...noSpelling, int_name: "Ao no Dokutsu" }, ["es"]),
    "Ao no Dokutsu",
  );
});

test("nothing is added when the name is readable or nothing else fits", () => {
  assert.equal(translatedName(blueGrotto, ["ja", "en"]), "");
  assert.equal(translatedName({ name: "Gouldens Sinkhole" }, ["en"]), "");
  assert.equal(translatedName({ name: "青の洞窟" }, ["en"]), "");
  assert.equal(
    translatedName({ name: "青の洞窟", "name:ko": "푸른 동굴" }, ["fr"]),
    "",
  );
  assert.equal(
    translatedName({ name: "青の洞窟", "name:etymology": "Blue" }, ["en"]),
    "",
  );
});

test("the second name follows the first in brackets", () => {
  assert.equal(
    readableName("青の洞窟", blueGrotto, ["en"]),
    "青の洞窟 (Blue Grotto)",
  );
  assert.equal(
    readableName("Gouldens", { name: "Gouldens" }, ["en"]),
    "Gouldens",
  );
  // A fallback label isn't the name, so nothing is added to it.
  assert.equal(
    readableName("Cave entrance", { "name:en": "x" }, ["en"]),
    "Cave entrance",
  );
});
