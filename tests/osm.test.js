// SPDX-License-Identifier: GPL-2.0
// AI-generated (Claude)
import { test } from "node:test";
import assert from "node:assert/strict";
import { changesetXml, osmChangeXml, escapeXml } from "../docs/js/osmxml.js";
import {
  isDiveSite,
  featureKind,
  fromOverpass,
  fromApiMap,
  sortNearby,
  overpassQuery,
  areasAround,
  isDiveArea,
  possibleDuplicates,
} from "../docs/js/discover.js";
import { cardFacts } from "../docs/js/nearby.js";
import { distanceMetres, bboxAround } from "../docs/js/geo.js";
import { httpErrorMessage, saveChangeset } from "../docs/js/osm.js";

test("XML escaping", () => {
  assert.equal(
    escapeXml(`a<b & "c" 'd'>\ne`),
    "a&lt;b &amp; &quot;c&quot; &apos;d&apos;&gt;&#10;e",
  );
});

test("changeset XML", () => {
  const xml = changesetXml({
    comment: "Add dive site Fly Point",
    hashtags: "#osmdivespot",
  });
  assert.match(xml, /<tag k="comment" v="Add dive site Fly Point"\/>/);
  assert.match(xml, /<tag k="hashtags" v="#osmdivespot"\/>/);
});

test("osmChange creates a node and modifies a way with its nodes", () => {
  const xml = osmChangeXml(42, {
    create: [{ id: -1, lat: -33.1, lon: 151.2, tags: { name: "Fly & Point" } }],
    modify: [
      {
        type: "way",
        id: 7,
        version: 3,
        nodes: [1, 2, 3, 1],
        tags: { natural: "water" },
      },
    ],
  });
  assert.match(
    xml,
    /<create>\n {4}<node id="-1" changeset="42" lat="-33.1000000" lon="151.2000000">/,
  );
  assert.match(xml, /v="Fly &amp; Point"/);
  assert.match(
    xml,
    /<way id="7" changeset="42" version="3">\n {6}<nd ref="1"\/>/,
  );
  assert.equal((xml.match(/<nd /g) || []).length, 4);
});

test("osmChange keeps relation members", () => {
  const xml = osmChangeXml(1, {
    modify: [
      {
        type: "relation",
        id: 9,
        version: 1,
        members: [{ type: "way", ref: 5, role: "outer" }],
        tags: { type: "multipolygon", natural: "water" },
      },
    ],
  });
  assert.match(xml, /<member type="way" ref="5" role="outer"\/>/);
});

test("dive site and feature tests", () => {
  assert.equal(isDiveSite({ sport: "scuba_diving" }), true);
  assert.equal(isDiveSite({ "sport:scuba_diving": "yes" }), true);
  assert.equal(isDiveSite({ "sport:scuba_diving": "no" }), false);
  assert.equal(
    isDiveSite({ sport: "scuba_diving", shop: "scuba_diving" }),
    false,
  );
  assert.equal(
    isDiveSite({ sport: "scuba_diving", amenity: "dive_centre" }),
    false,
  );
  assert.equal(
    isDiveSite({ "scuba_diving:divespot": "yes", amenity: "dive_centre" }),
    true,
  );
  assert.equal(
    isDiveSite({ "scuba_diving:divespot": "no", sport: "scuba_diving" }),
    false,
  );
  assert.equal(featureKind({ natural: "water", water: "lake" }), "lake");
  assert.equal(featureKind({ man_made: "pier" }), "pier");
  assert.equal(
    featureKind({ natural: "sinkhole", sinkhole: "pit" }),
    "sinkhole",
  );
  assert.equal(featureKind({ natural: "spring" }), "spring");
  assert.equal(featureKind({ waterway: "access_point" }), "entry");
  assert.equal(featureKind({ leisure: "slipway" }), "slipway");
  assert.equal(
    featureKind({ leisure: "swimming_pool", name: "Clovelly Pool" }),
    "pool",
  );
  assert.equal(featureKind({ leisure: "swimming_area" }), "pool");
  // A pool traced from imagery with nothing else is usually a back garden.
  assert.equal(featureKind({ leisure: "swimming_pool" }), null);
  assert.equal(
    featureKind({ leisure: "swimming_pool", access: "private", name: "Ours" }),
    null,
  );
  assert.equal(
    featureKind({ leisure: "swimming_pool", access: "customers" }),
    "pool",
  );
  assert.equal(featureKind({ leisure: "sports_centre" }), null);
  assert.equal(featureKind({ highway: "residential" }), null);
});

test("Overpass results mark the areas the pin is inside", () => {
  const elements = fromOverpass({
    elements: [
      { type: "way", id: 7 },
      {
        type: "way",
        id: 7,
        center: { lat: -37.9, lon: 140.4 },
        tags: { natural: "water", water: "sinkhole" },
      },
      {
        type: "way",
        id: 8,
        center: { lat: -37.9, lon: 140.4 },
        tags: { natural: "beach" },
      },
      {
        type: "relation",
        id: 9,
        center: { lat: -37.9, lon: 140.4 },
        tags: { natural: "water" },
      },
    ],
  });
  assert.deepEqual(
    elements.map((e) => [e.id, !!e.inside]),
    [
      [7, true],
      [8, false],
    ],
  );
  assert.deepEqual(areasAround(elements), [
    { natural: "water", water: "sinkhole" },
  ]);
  const api = fromApiMap({ elements: [] });
  api.noAreas = true;
  assert.equal(areasAround(api), null);
});

test("nearby sorting splits, dedupes and limits by distance", () => {
  const elements = fromOverpass({
    elements: [
      {
        type: "node",
        id: 1,
        lat: -33.7181,
        lon: 151.3241,
        tags: { sport: "scuba_diving", name: "Near" },
      },
      {
        type: "node",
        id: 1,
        lat: -33.7181,
        lon: 151.3241,
        tags: { sport: "scuba_diving", name: "Near" },
      },
      {
        type: "node",
        id: 2,
        lat: -33.7,
        lon: 151.324,
        tags: { sport: "scuba_diving", name: "Far" },
      },
      {
        type: "way",
        id: 3,
        center: { lat: -33.7185, lon: 151.324 },
        tags: { natural: "beach", name: "Beach" },
      },
      {
        type: "way",
        id: 4,
        center: { lat: -33.7185, lon: 151.324 },
        tags: { highway: "path" },
      },
    ],
  });
  const { sites, features } = sortNearby(elements, -33.7181, 151.324);
  assert.deepEqual(
    sites.map((s) => s.key),
    ["node/1"],
  );
  assert.deepEqual(
    features.map((f) => [f.key, f.kind]),
    [["way/3", "beach"]],
  );
});

test("API map responses give ways a centre", () => {
  const out = fromApiMap({
    elements: [
      { type: "node", id: 1, lat: 0, lon: 0 },
      { type: "node", id: 2, lat: 0, lon: 2 },
      { type: "way", id: 5, nodes: [1, 2], tags: { man_made: "pier" } },
    ],
  });
  assert.deepEqual(out, [
    { type: "way", id: 5, tags: { man_made: "pier" }, lat: 0, lon: 1 },
  ]);
});

test("geometry and query", () => {
  assert.ok(Math.abs(distanceMetres(0, 0, 0, 1) - 111195) < 10);
  const [minLon, minLat, maxLon, maxLat] = bboxAround(-33.7, 151.3, 300);
  assert.ok(
    minLon < 151.3 && maxLon > 151.3 && minLat < -33.7 && maxLat > -33.7,
  );
  assert.match(
    overpassQuery(-33.7, 151.3),
    /is_in\(-33\.7000000,151\.3000000\)/,
  );
  assert.match(overpassQuery(-33.7, 151.3), /"sport:scuba_diving"="yes"/);
  assert.doesNotMatch(overpassQuery(-33.7, 151.3), /sports_centre/);
  assert.match(overpassQuery(-33.7, 151.3), /"waterway"="access_point"/);
  assert.doesNotMatch(overpassQuery(-33.7, 151.3), /rel\(pivot\.inside\)/);
});

test("the common OSM HTTP failures have actionable messages", () => {
  assert.match(httpErrorMessage(401), /login expired/);
  assert.match(httpErrorMessage(403), /refused/);
  assert.match(httpErrorMessage(404), /no longer exists/);
  assert.match(httpErrorMessage(409), /Reload the object/);
  assert.match(httpErrorMessage(429), /rate-limiting/);
  assert.match(httpErrorMessage(503), /temporarily unavailable/);
});

test("saveChangeset retries closing and reports a persistent close failure", async () => {
  const oldFetch = globalThis.fetch;
  const oldParser = globalThis.DOMParser;
  const calls = [];
  globalThis.DOMParser = class {
    parseFromString() {
      return { querySelectorAll: () => [] };
    }
  };
  const response = (ok, body = "") => ({
    ok,
    status: ok ? 200 : 500,
    text: async () => body,
  });
  try {
    let closeAttempts = 0;
    globalThis.fetch = async (url) => {
      calls.push(String(url));
      if (String(url).endsWith("changeset/create")) return response(true, "12");
      if (String(url).endsWith("changeset/12/upload"))
        return response(true, "<diff/>");
      closeAttempts++;
      return closeAttempts === 1
        ? response(false, "temporary close failure")
        : response(true);
    };
    const saved = await saveChangeset("live", "token", {}, () => "<upload/>");
    assert.equal(saved.id, "12");
    assert.equal(saved.closeError, undefined);
    assert.equal(closeAttempts, 2);

    closeAttempts = 0;
    globalThis.fetch = async (url) => {
      if (String(url).endsWith("changeset/create")) return response(true, "13");
      if (String(url).endsWith("changeset/13/upload"))
        return response(true, "<diff/>");
      closeAttempts++;
      return response(false, "still open");
    };
    const warning = await saveChangeset("live", "token", {}, () => "<upload/>");
    assert.equal(warning.id, "13");
    assert.match(warning.closeError.message, /temporarily unavailable/);
    assert.equal(closeAttempts, 2);

    globalThis.fetch = async (url) => {
      if (String(url).endsWith("changeset/create")) return response(true, "14");
      if (String(url).endsWith("changeset/14/upload"))
        return {
          ok: false,
          status: 409,
          text: async () => "upload conflict",
        };
      return response(false, "close also failed");
    };
    await assert.rejects(
      saveChangeset("live", "token", {}, () => "<upload/>"),
      /map changed after it was loaded/i,
    );
  } finally {
    globalThis.fetch = oldFetch;
    globalThis.DOMParser = oldParser;
  }
  assert.ok(calls.every((url) => url.includes("/api/0.6/")));
});

// AI-generated (Claude): issue #1, Gouldens Sinkhole.
test("a lake tagged for diving is context, not a site to edit", () => {
  const elements = fromOverpass({
    elements: [
      { type: "way", id: 1416212152 },
      {
        type: "way",
        id: 1416212152,
        center: { lat: -37.94647, lon: 140.68279 },
        timestamp: "2026-11-01T00:00:00Z",
        version: 2,
        tags: {
          name: "Gouldens Sinkhole",
          natural: "water",
          water: "sinkhole",
          sport: "scuba_diving",
        },
      },
      {
        type: "node",
        id: 13014662611,
        lat: -37.94645,
        lon: 140.6828,
        timestamp: "2026-12-02T04:50:25Z",
        version: 3,
        tags: {
          name: "Gouldens Sinkhole",
          "scuba_diving:divespot": "entry",
          sport: "scuba_diving",
        },
      },
    ],
  });
  assert.equal(elements[1].version, 3);
  assert.ok(isDiveArea("way", elements[0].tags));
  assert.ok(!isDiveArea("node", elements[0].tags));
  assert.ok(
    !isDiveArea("way", {
      sport: "scuba_diving",
      "scuba_diving:divespot": "yes",
    }),
  );
  const { sites, features } = sortNearby(elements, -37.94646, 140.6828);
  assert.deepEqual(
    sites.map((s) => s.key),
    ["node/13014662611"],
  );
  assert.deepEqual(
    features.map((f) => [f.key, f.kind, f.forDiving, f.inside]),
    [["way/1416212152", "lake", true, true]],
  );
});

test("a far-off area tagged for diving isn't listed", () => {
  const area = {
    type: "way",
    id: 9,
    lat: 0,
    lon: 0.01,
    tags: { natural: "reef", sport: "scuba_diving" },
  };
  assert.deepEqual(sortNearby([area], 0, 0).features, []);
});

test("sites with the same name within 100 m may be duplicates", () => {
  const site = (id, lat, name) => ({
    key: `node/${id}`,
    lat,
    lon: 140.68,
    tags: { name },
  });
  const twins = possibleDuplicates([
    site(1, -37.9464, "Gouldens Sinkhole"),
    site(2, -37.9465, "gouldens  sinkhole"),
    site(3, -37.9, "Gouldens Sinkhole"),
    site(4, -37.9464, "Ela Elap"),
    site(5, -37.9464, ""),
    site(6, -37.9464, ""),
  ]);
  assert.deepEqual(Object.fromEntries(twins), {
    "node/1": ["node/2"],
    "node/2": ["node/1"],
  });
});

test("cards say what each element is", () => {
  const node = {
    type: "node",
    timestamp: "2026-12-02T04:50:25Z",
    version: 3,
    tags: {
      "scuba_diving:divespot": "entry",
      natural: "cave_entrance",
      waterway: "access_point",
      "scuba_diving:entry": "ladder;steps",
      "scuba_diving:maxdepth": "17",
    },
  };
  assert.equal(
    cardFacts(node, { site: true, locale: "en-AU" }),
    "Way in (old entry tag) · Cave entrance · point · in by steps or by ladder · 17 m deep · 3 edits, the last on 2 Dec 2026",
  );
  assert.equal(cardFacts({ type: "way", tags: { natural: "water" } }), "area");
});
