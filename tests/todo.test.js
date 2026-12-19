// SPDX-License-Identifier: GPL-2.0
// AI-generated (Claude)
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  DEFAULT_MIN_CONFIDENCE,
  SLIDER_STEPS,
  arrivalFromTodo,
  confidenceFromSlider,
  confidenceRange,
  formatDistance,
  sliderFromConfidence,
  visibleTodo,
} from "../docs/js/todo.js";

const site = (id, confidence, name = `Site ${id}`) => ({
  type: "Feature",
  id: `dive-sites.net/${id}`,
  geometry: { type: "Point", coordinates: [151.26, -33.91] },
  properties: { name, confidence, aliases: [] },
});

const features = [site(1, 5), site(2, 988), site(3, 15), site(4, 40)];
const range = { min: 5, max: 988 };

test("the range covers every confidence", () => {
  assert.deepEqual(confidenceRange(features), range);
  assert.deepEqual(confidenceRange([]), { min: 0, max: 0 });
});

test("the slider reaches both ends of the range", () => {
  assert.equal(confidenceFromSlider(0, range), 5);
  assert.equal(confidenceFromSlider(SLIDER_STEPS, range), 988);
  assert.equal(confidenceFromSlider(-10, range), 5);
  assert.equal(confidenceFromSlider(SLIDER_STEPS + 10, range), 988);
});

test("the slider is spaced on a log scale, so low values get room", () => {
  const middle = confidenceFromSlider(SLIDER_STEPS / 2, range);
  assert.ok(middle > 50 && middle < 90, `middle was ${middle}`);
});

test("a confidence survives a round trip through the slider", () => {
  // Low values, including the default, come back exactly; at the top the
  // steps are a few apart, which is close enough.
  for (const c of [5, DEFAULT_MIN_CONFIDENCE, 40, 100]) {
    assert.equal(
      confidenceFromSlider(sliderFromConfidence(c, range), range),
      c,
    );
  }
  for (const c of [300, 988]) {
    const back = confidenceFromSlider(sliderFromConfidence(c, range), range);
    assert.ok(Math.abs(back - c) <= c * 0.01, `${c} came back as ${back}`);
  }
});

test("a range of one value doesn't divide by zero", () => {
  const one = { min: 7, max: 7 };
  assert.equal(confidenceFromSlider(500, one), 7);
  assert.equal(sliderFromConfidence(7, one), 0);
});

test("only sites at or above the minimum are shown, busiest first", () => {
  assert.deepEqual(
    visibleTodo(features, 15).map((f) => f.properties.confidence),
    [988, 40, 15],
  );
  assert.equal(features[0].properties.confidence, 5, "input isn't reordered");
});

test("sites mapped in this session are left out", () => {
  assert.deepEqual(
    visibleTodo(features, 15, new Set(["dive-sites.net/2"])).map(
      (f) => f.properties.confidence,
    ),
    [40, 15],
  );
});

test("distances read naturally", () => {
  assert.equal(formatDistance(349.6), "350 m");
  assert.equal(formatDistance(1415), "1.4 km");
});

test("a ring gives the editor its position and name", () => {
  assert.deepEqual(arrivalFromTodo(site(9, 20, "Shark Point")), {
    id: "dive-sites.net/9",
    lat: -33.91,
    lon: 151.26,
    name: "Shark Point",
  });
});
