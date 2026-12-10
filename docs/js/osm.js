// SPDX-License-Identifier: GPL-2.0
// AI-generated (Claude)
// Talks to OpenStreetMap from the browser: OAuth 2 login with PKCE in a
// popup, reading elements, finding what's near the pin, and writing one
// changeset. The access token stays in this browser tab; no other server sees it.

import { SERVERS, OVERPASS_URLS, VERSION } from "./config.js";
import { fromApiMap, fromOverpass, overpassQuery } from "./discover.js";
import { bboxAround } from "./geo.js";
import { changesetXml } from "./osmxml.js";

const SCOPES = "read_prefs write_api write_notes";
const tokenKey = (server) => `osm-divespot-token-${server}`;
let cancelPendingLogin = null; // set while a login popup is waiting for its reply

function storageGet(key) {
  try {
    return sessionStorage.getItem(key);
  } catch {
    return null;
  }
}
function storageSet(key, value) {
  try {
    if (value === null) sessionStorage.removeItem(key);
    else sessionStorage.setItem(key, value);
  } catch {
    /* private mode: the diver just logs in again */
  }
}

export function savedToken(server) {
  return storageGet(tokenKey(server));
}

export function logout(server) {
  storageSet(tokenKey(server), null);
}

function base64url(bytes) {
  return btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

function randomString() {
  return base64url(crypto.getRandomValues(new Uint8Array(32)));
}

async function challengeFor(verifier) {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(verifier),
  );
  return base64url(new Uint8Array(digest));
}

export function redirectUri() {
  return new URL("land.html", location.href.split(/[?#]/)[0]).href;
}

export function httpErrorMessage(status, detail = "") {
  const suffix = detail ? `: ${detail}` : "";
  if (status === 401)
    return `OpenStreetMap login expired or was not accepted${suffix}`;
  if (status === 403)
    return `OpenStreetMap refused this account or action${suffix}`;
  if (status === 404 || status === 410)
    return `The OpenStreetMap object no longer exists${suffix}`;
  if (status === 409 || status === 412) {
    return `The map changed after it was loaded. Reload the object and review the change again${suffix}`;
  }
  if (status === 429)
    return `OpenStreetMap is rate-limiting requests. Wait a moment and try again${suffix}`;
  if (status >= 500)
    return `OpenStreetMap is temporarily unavailable (HTTP ${status})${suffix}`;
  return `OpenStreetMap said HTTP ${status}${suffix}`;
}

/**
 * Log in to the chosen server in a popup and return an access token.
 * Must be called from a click, or the browser blocks the popup.
 */
export async function login(server) {
  const s = SERVERS[server];
  if (!s.clientId) {
    throw new Error(
      `The page isn't registered with ${s.label} yet. See config.js for how to register it.`,
    );
  }
  const verifier = randomString();
  const state = randomString();
  const popup = window.open("", "osm-divespot-login", "width=600,height=700");
  if (!popup)
    throw new Error(
      "The login window was blocked. Allow popups for this page and try again.",
    );
  const params = new URLSearchParams({
    client_id: s.clientId,
    redirect_uri: redirectUri(),
    response_type: "code",
    scope: SCOPES,
    state,
    code_challenge: await challengeFor(verifier),
    code_challenge_method: "S256",
  });
  popup.location = `${s.web}/oauth2/authorize?${params}`;

  // The reply arrives on a BroadcastChannel from land.html. OpenStreetMap's
  // Cross-Origin-Opener-Policy cuts the link to the popup, so popup.closed
  // can't be trusted; give up after ten minutes instead.
  if (cancelPendingLogin) cancelPendingLogin();
  const code = await new Promise((resolve, reject) => {
    const channel = new BroadcastChannel("osm-divespot-auth");
    cancelPendingLogin = () => {
      cleanup();
      const err = new Error("Replaced by a newer login attempt");
      err.superseded = true;
      reject(err);
    };
    const timer = setTimeout(
      () => {
        cleanup();
        reject(new Error("Login timed out. Please try again."));
      },
      10 * 60 * 1000,
    );
    function onReply(data, origin) {
      if (origin !== location.origin || data?.type !== "osm-divespot-auth")
        return;
      const back = new URLSearchParams(data.search);
      if (back.get("state") !== state) return; // a reply to some other login attempt
      cleanup();
      if (back.get("error"))
        reject(
          new Error(
            `Login refused: ${back.get("error_description") || back.get("error")}`,
          ),
        );
      else resolve(back.get("code"));
    }
    const onChannel = (event) => onReply(event.data, location.origin);
    const onMessage = (event) => onReply(event.data, event.origin);
    function cleanup() {
      cancelPendingLogin = null;
      clearTimeout(timer);
      channel.removeEventListener("message", onChannel);
      channel.close();
      window.removeEventListener("message", onMessage);
    }
    channel.addEventListener("message", onChannel);
    window.addEventListener("message", onMessage);
  });

  const response = await fetch(`${s.web}/oauth2/token`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "authorization_code",
      code,
      redirect_uri: redirectUri(),
      client_id: s.clientId,
      code_verifier: verifier,
    }),
  });
  if (!response.ok) {
    throw new Error(
      `Login failed. ${httpErrorMessage(response.status, (await response.text()).slice(0, 300))}`,
    );
  }
  const token = (await response.json()).access_token;
  storageSet(tokenKey(server), token);
  return token;
}

async function api(
  server,
  path,
  { method = "GET", token, body, type = "text/xml" } = {},
) {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers["Content-Type"] = type;
  const response = await fetch(`${SERVERS[server].api}/api/0.6/${path}`, {
    method,
    headers,
    body,
  });
  if (!response.ok) {
    const detail = (await response.text()).slice(0, 300);
    const error = new Error(httpErrorMessage(response.status, detail));
    error.status = response.status;
    throw error;
  }
  return response;
}

/** The logged-in user's display name, to show who the edits will be saved as. */
export async function whoAmI(server, token) {
  const json = await (await api(server, "user/details.json", { token })).json();
  return json.user.display_name;
}

/** Fetch one element fresh from the API, with its version, nodes or members. */
export async function fetchElement(server, type, id) {
  const json = await (await api(server, `${type}/${id}.json`)).json();
  const e = json.elements.find((x) => x.type === type && x.id === Number(id));
  if (!e) throw new Error(`${type}/${id} not found`);
  e.tags = e.tags || {};
  return e;
}

/** A position for any element: a node's own, or the middle of a way's nodes. */
export async function positionOf(server, element) {
  if (element.type === "node") return { lat: element.lat, lon: element.lon };
  if (element.type === "way") {
    const json = await (
      await api(server, `way/${element.id}/full.json`)
    ).json();
    const nodes = json.elements.filter((x) => x.type === "node");
    return {
      lat: nodes.reduce((s, n) => s + n.lat, 0) / nodes.length,
      lon: nodes.reduce((s, n) => s + n.lon, 0) / nodes.length,
    };
  }
  throw new Error("Relations can't be placed on the map by this page yet.");
}

/**
 * Elements near the pin. On the live server this asks Overpass, which can
 * find a lake the pin is inside; on the development server it asks the API
 * for a small box, since there's no Overpass there.
 */
export async function findNearby(server, lat, lon) {
  if (server === "live") {
    try {
      return await findNearbyOverpass(lat, lon);
    } catch (err) {
      // Overpass is busy: ask the main API for a small box instead. That
      // finds caves, springs, piers and lake shores near the pin, but not a
      // lake whose shore is far from it.
      const elements = await findNearbyApi(server, lat, lon);
      elements.partial = err.message;
      return elements;
    }
  }
  return findNearbyApi(server, lat, lon);
}

async function findNearbyApi(server, lat, lon) {
  const box = bboxAround(lat, lon, 300).join(",");
  const elements = fromApiMap(
    await (await api(server, `map.json?bbox=${box}`)).json(),
  );
  // The API can't say which areas enclose the pin.
  elements.noAreas = true;
  return elements;
}

/** Overpass finds everything the page wants, including a lake the pin is inside. */
async function findNearbyOverpass(lat, lon) {
  let status;
  for (const url of OVERPASS_URLS) {
    try {
      const response = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({ data: overpassQuery(lat, lon) }),
        signal: AbortSignal.timeout(15000),
      });
      if (response.ok) return fromOverpass(await response.json());
      status = `HTTP ${response.status}`;
    } catch (err) {
      status = err.message;
    }
  }
  throw new Error(`the Overpass servers are busy (${status})`);
}

/** Open a changeset, upload the change, close it, and return the changeset id and new ids. */
export async function saveChangeset(server, token, changesetTags, buildUpload) {
  const id = (
    await (
      await api(server, "changeset/create", {
        method: "PUT",
        token,
        body: changesetXml({
          created_by: `OSM-divespot ${VERSION}`,
          ...changesetTags,
        }),
      })
    ).text()
  ).trim();
  let result;
  let uploadError;
  try {
    const diff = await (
      await api(server, `changeset/${id}/upload`, {
        method: "POST",
        token,
        body: buildUpload(id),
      })
    ).text();
    const doc = new DOMParser().parseFromString(diff, "application/xml");
    const created = [...doc.querySelectorAll("node[old_id^='-']")].map((n) => ({
      type: "node",
      id: n.getAttribute("new_id"),
    }));
    result = { id, created };
  } catch (err) {
    uploadError = err;
  }

  let closeError;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      await api(server, `changeset/${id}/close`, { method: "PUT", token });
      closeError = undefined;
      break;
    } catch (err) {
      closeError = err;
    }
  }
  if (uploadError) throw uploadError;
  return { ...result, closeError };
}

/** Leave a note on the map. Works without a token where the server allows anonymous notes. */
export async function createNote(server, token, lat, lon, text) {
  const params = new URLSearchParams({
    lat: lat.toFixed(7),
    lon: lon.toFixed(7),
    text,
  });
  const json = await (
    await api(server, `notes.json?${params}`, { method: "POST", token })
  ).json();
  return json.properties.id;
}
