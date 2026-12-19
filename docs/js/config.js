// SPDX-License-Identifier: GPL-2.0
// AI-generated (Claude)
// Where the page reads from and writes to.
//
// Each server needs the page registered as an OAuth 2 application, under
// "My settings > OAuth 2 applications" on that server:
//   - Redirect URI: the address of land.html, for example
//     https://notionparallax.github.io/osm-divespot/land.html
//     (add http://127.0.0.1:8000/land.html for local testing)
//   - Confidential application: unticked (the page has no server to keep a secret)
//   - Permissions: read user preferences, modify the map, modify notes
// Then paste the client ID below. Client IDs are public; there is no secret.

export const VERSION = "0.1.0";

export const SERVERS = {
  dev: {
    label: "Development server (test edits only)",
    web: "https://master.apis.dev.openstreetmap.org",
    api: "https://master.apis.dev.openstreetmap.org",
    clientId: "",
  },
  live: {
    label: "OpenStreetMap (live)",
    web: "https://www.openstreetmap.org",
    api: "https://api.openstreetmap.org",
    clientId: "2FpaJnYot7o84BJ_90KjbAycShiHJXOaWg-AfMwlDks",
  },
};

// Start on the development server once it's registered; until then, live.
export const DEFAULT_SERVER = SERVERS.dev.clientId ? "dev" : "live";

export const EXTRACT_URL =
  "https://raw.githubusercontent.com/notionparallax/osm-dive-data/data/sites.geojson";
// Sites from other sources that aren't in OpenStreetMap yet, worked out by
// the same daily job. A ?todo= parameter overrides it, for local testing.
export const TODO_URL =
  "https://raw.githubusercontent.com/notionparallax/osm-dive-data/todo/todo.geojson";
export const OVERPASS_URLS = [
  "https://overpass-api.de/api/interpreter",
  "https://overpass.private.coffee/api/interpreter",
];
export const HASHTAG = "#osmdivespot";
