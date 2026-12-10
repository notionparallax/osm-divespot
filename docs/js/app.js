// SPDX-License-Identifier: GPL-2.0
// AI-generated (Claude)
// The page itself: place a pin, check what's nearby, fill in the form,
// review the exact tags, then save one changeset or leave a note.

import { SERVERS, DEFAULT_SERVER, EXTRACT_URL, HASHTAG } from "./config.js";
import { parseCoords, formatCoords } from "./coords.js";
import { formatDistance } from "./geo.js";
import { sortNearby, featureKind, isDiveSite, areasAround } from "./discover.js";
import {
  KINDS, ENTRY_VALUES, BOTTOM_CHOICES, BOTTOM_LABELS, parseAllowlist, isEditable,
  answersFromTags, touchedAnswers, buildPointTags, buildAreaTags, checkChange, diffTags, boatOnly,
  today, parseDiveDate,
} from "./tags.js";
import { osmChangeXml } from "./osmxml.js";
import * as osm from "./osm.js";

const PIN_ZOOM = 16;
const $ = id => document.getElementById(id);
const esc = text => String(text ?? "").replace(/[&<>"']/g, c =>
  ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

const state = {
  server: DEFAULT_SERVER,
  allowlist: [],
  pin: null,          // {lat, lon}
  pinMoved: false,    // dragged since an existing node was loaded
  mode: null,         // "new" | "existing" | "area"
  target: null,       // existing dive site element, fresh from the API
  area: null,         // existing area element, fresh from the API
  start: {},          // form starting values, by scope
  arrivalName: "",    // from a dive log's link: ?name=
  arrivalDepth: "",   // ?depth= or ?maxdepth=
  arrivalDate: "",    // ?date=, the day of the dive
  plan: null,         // what the review step will save
  around: null,       // tags of mapped areas the pin is inside, or null if unknown
};

// ---- small helpers ----------------------------------------------------------

function show(stepId) {
  for (const s of document.querySelectorAll("#panel > section")) s.hidden = s.id !== stepId;
  $("panel").scrollTop = 0;
}

let toastTimer;
function toast(message) {
  const t = $("toast");
  t.textContent = message;
  t.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.hidden = true; }, 4000);
}

function storedServer() {
  try { return localStorage.getItem("osm-divespot-server"); } catch { return null; }
}
function storeServer(value) {
  try { localStorage.setItem("osm-divespot-server", value); } catch { /* not important */ }
}

const elementUrl = (type, id) => `${SERVERS[state.server].web}/${type}/${id}`;
const displayName = tags => tags.name || tags["name:en"] || "(no name)";

// ---- map --------------------------------------------------------------------

const map = L.map("map", { worldCopyJump: true }).setView([10, 20], 2);
// Two backgrounds. Satellite helps place a pin exactly on a shore or pier.
// Esri World Imagery is one OpenStreetMap has permission to trace from
// (https://wiki.openstreetmap.org/wiki/Esri); Google's imagery is not.
const baseLayers = {
  Map: L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom: 20,
    maxNativeZoom: 19,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
  }),
  Satellite: L.tileLayer("https://services.arcgisonline.com/arcgis/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}", {
    maxZoom: 20,
    maxNativeZoom: 19,
    attribution: 'Imagery &copy; <a href="https://www.esri.com/">Esri</a> and its data providers · ' +
      '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
  }),
};
function storedBase() {
  try { return localStorage.getItem("osm-divespot-base"); } catch { return null; }
}
(baseLayers[storedBase()] || baseLayers.Map).addTo(map);
L.control.layers(baseLayers, null, { position: "topright", collapsed: false }).addTo(map);
map.on("baselayerchange", e => {
  try { localStorage.setItem("osm-divespot-base", e.name); } catch { /* not important */ }
});
const nearbyLayer = L.layerGroup().addTo(map);
let pinMarker = null;

function setPin(lat, lon, { zoom = false, moved = false } = {}) {
  state.pin = { lat, lon };
  if (!pinMarker) {
    pinMarker = L.marker([lat, lon], { draggable: true, autoPan: true }).addTo(map);
    pinMarker.on("dragend", () => {
      const p = pinMarker.getLatLng();
      state.pin = { lat: p.lat, lon: p.lng };
      state.pinMoved = true;
      updateReadout();
    });
  } else {
    pinMarker.setLatLng([lat, lon]);
  }
  state.pinMoved = moved;
  if (zoom) map.setView([lat, lon], Math.max(map.getZoom(), 17));
  updateReadout();
}

function updateReadout() {
  // The box always shows the pin, as the decimal degrees that will be saved.
  if (state.pin) $("coords").value = formatCoords(state.pin.lat, state.pin.lon);
  $("check-nearby").disabled = !state.pin;
}

map.on("click", e => {
  if (!$("step-place").hidden || !$("step-details").hidden) {
    if (map.getZoom() < PIN_ZOOM) {
      toast("Zoom in to street level before placing the pin, so the position is exact.");
      return;
    }
    setPin(e.latlng.lat, e.latlng.lng, { moved: true });
  }
});

/** The daily extract, drawn as small markers. Clicking one starts checking it. */
async function loadExtract() {
  try {
    const data = await (await fetch(EXTRACT_URL)).json();
    state.extract = data;
    L.geoJSON(data, {
      pointToLayer: (f, latlng) => {
        const tags = f.properties.tags || {};
        const needsCheck = (tags.verified || "").toLowerCase().startsWith("no");
        const style = needsCheck
          ? { radius: 5, weight: 1, color: "#fff", fillColor: "#e07b00", fillOpacity: 0.95 }
          : tags.name
            ? { radius: 4, weight: 1, color: "#fff", fillColor: "#1769aa", fillOpacity: 0.85 }
            : { radius: 4, weight: 2, color: "#8a8f94", fillColor: "#fff", fillOpacity: 1 };
        return L.circleMarker(latlng, style);
      },
      onEachFeature: (f, layer) => layer.bindPopup(() => extractPopup(f)),
    }).addTo(map);
  } catch (err) {
    toast(`Couldn't load the existing dive sites: ${err.message}`);
  }
}

function extractPopup(feature) {
  const tags = feature.properties.tags || {};
  const [type, id] = feature.id.split("/");
  const div = document.createElement("div");
  const needsCheck = (tags.verified || "").toLowerCase().startsWith("no");
  div.innerHTML = `<strong>${esc(displayName(tags))}</strong><br>
    <a href="https://www.openstreetmap.org/${esc(type)}/${esc(id)}" target="_blank" rel="noopener">${esc(feature.id)}</a>
    ${needsCheck ? "<br>Needs checking: from an old import." : ""}`;
  if (state.server === "live") {
    const button = document.createElement("button");
    button.textContent = "Check or correct this site";
    button.onclick = () => { map.closePopup(); selectExisting(type, id); };
    div.append(document.createElement("br"), button);
  } else {
    const p = document.createElement("p");
    p.className = "muted";
    p.textContent = "Switch to the live server to check this site. These sites aren't on the development server.";
    div.append(p);
  }
  return div;
}

// ---- step 1: place ----------------------------------------------------------

$("use-coords").onclick = () => {
  const parsed = parseCoords($("coords").value);
  $("place-error").textContent = parsed ? "" :
    "Couldn't read those coordinates. Try \"-33.7181, 151.3240\" or \"33°43.085'S 151°19.442'E\". Hover over the box for the formats.";
  if (parsed) setPin(parsed.lat, parsed.lon, { zoom: true, moved: true });
};
$("coords").addEventListener("keydown", e => { if (e.key === "Enter") $("use-coords").click(); });

$("check-nearby").onclick = async () => {
  show("step-nearby");
  $("nearby-status").textContent = "Looking for dive sites and mapped features near the pin…";
  $("add-new").textContent = "Add a new dive site";
  $("nearby-sites").innerHTML = "";
  $("nearby-features").innerHTML = "";
  nearbyLayer.clearLayers();
  state.around = null;
  const { lat, lon } = state.pin;
  setBusy(true);
  // On the live server, show dive sites from yesterday's extract straight away;
  // the live search then adds lakes and beaches and any newer sites.
  if (state.server === "live") await state.extractReady;
  const extract = state.server === "live" ? extractElements() : [];
  if (extract.length) {
    renderNearby(sortNearby(extract, lat, lon), { searching: true });
    $("nearby-status").textContent = "Checking the live map for newer sites, lakes and beaches…";
  }
  try {
    const elements = await osm.findNearby(state.server, lat, lon);
    if (!pinUnchanged(lat, lon)) return;
    state.around = areasAround(elements);
    renderNearby(sortNearby([...elements, ...extract], lat, lon));
    if (elements.partial) {
      $("nearby-status").textContent += " The full search was busy, so this is a quick search of a few hundred metres: a large lake around the pin may be missing.";
    }
  } catch (err) {
    if (!pinUnchanged(lat, lon)) return;
    renderNearby(sortNearby(extract, lat, lon));
    $("nearby-status").textContent = `Couldn't search the live map (${err.message}). ` +
      (extract.length ? "Dive sites are from yesterday's extract, but lakes and beaches can't be shown." : "Check the map for an existing site before adding one.");
  } finally {
    if (pinUnchanged(lat, lon)) setBusy(false);
  }
};

/** A spinner beside the search status while the live search runs. */
function setBusy(busy) {
  $("nearby-status").classList.toggle("busy", busy);
}

const pinUnchanged = (lat, lon) => state.pin && state.pin.lat === lat && state.pin.lon === lon && !$("step-nearby").hidden;

/** The extract's sites as search results, for when the live search fails. */
function extractElements() {
  return (state.extract?.features || []).map(f => {
    const [type, id] = f.id.split("/");
    return { type, id: Number(id), tags: f.properties.tags || {}, lat: f.geometry.coordinates[1], lon: f.geometry.coordinates[0] };
  });
}

// ---- step 2: nearby ---------------------------------------------------------

const FEATURE_LABELS = { lake: "Lake or water", beach: "Beach", reef: "Reef", cave: "Cave entrance", sinkhole: "Sinkhole or cenote", spring: "Spring", pier: "Pier", slipway: "Slipway or boat ramp", pool: "Pool or sports centre" };

function renderNearby({ sites, features }, { searching = false } = {}) {
  $("add-new").textContent = sites.length || features.length
    ? "None of these: add a new dive site"
    : searching ? "Add a new dive site" : "Nothing nearby: add a new dive site";
  $("nearby-status").textContent = (sites.length || features.length
    ? "If one of these is the site, use it rather than adding a duplicate."
    : "Nothing mapped near the pin.") +
    (state.server === "dev" ? " This is the development server, which has none of the real map's dive sites. Switch to the live server to see them." : "");
  const siteCards = sites.map(s => `<div class="card">
      <div class="title">${esc(displayName(s.tags))}</div>
      <div class="muted">${formatDistance(s.distance)} away · <a href="${esc(elementUrl(s.type, s.id))}" target="_blank" rel="noopener">${esc(s.key)}</a></div>
      <button type="button" data-site="${esc(s.key)}">This is it: check or correct it</button>
    </div>`).join("");
  $("nearby-sites").innerHTML = sites.length ? `<h3>Dive sites within 500 m</h3>${siteCards}` : "";
  nearbyLayer.clearLayers();
  // A cave entrance, sinkhole, spring or slipway mapped as a point is the
  // dive site itself: add dive details to it. Anything bigger is a dive area.
  const isPointSite = f => f.type === "node" && ["cave", "sinkhole", "spring", "slipway"].includes(f.kind);
  const featureCards = features.map(f => `<div class="card">
      <div class="title">${esc(f.tags.name || FEATURE_LABELS[f.kind])}</div>
      <div class="muted">${esc(FEATURE_LABELS[f.kind])} · ${f.distance < 20 ? "at the pin" : `${formatDistance(f.distance)} away`} · <a href="${esc(elementUrl(f.type, f.id))}" target="_blank" rel="noopener">${esc(f.key)}</a></div>
      ${isPointSite(f)
        ? `<button type="button" data-site="${esc(f.key)}">This is it: add dive details to it</button>`
        : `<button type="button" data-area="${esc(f.key)}">Mark this as a dive area</button>`}
    </div>`).join("");
  $("nearby-features").innerHTML = features.length ? `<h3>Mapped here, not yet a dive site</h3>${featureCards}` : "";

  for (const s of sites) {
    L.circleMarker([s.lat, s.lon], { radius: 9, weight: 3, color: "#1769aa", fillOpacity: 0 })
      .bindTooltip(displayName(s.tags)).addTo(nearbyLayer);
  }
  for (const f of features) {
    L.circleMarker([f.lat, f.lon], { radius: 7, weight: 2, color: "#2e8b57", fillOpacity: 0.15 })
      .bindTooltip(f.tags.name || FEATURE_LABELS[f.kind]).addTo(nearbyLayer);
  }
  for (const b of $("step-nearby").querySelectorAll("button[data-site]")) {
    b.onclick = () => { const [t, i] = b.dataset.site.split("/"); selectExisting(t, i); };
  }
  for (const b of $("nearby-features").querySelectorAll("button[data-area]")) {
    b.onclick = () => { const [t, i] = b.dataset.area.split("/"); selectArea(t, i); };
  }
}

$("add-new").onclick = () => {
  state.mode = "new";
  state.target = null;
  state.area = null;
  renderDetails();
};

async function selectExisting(type, id) {
  toast(`Loading ${type}/${id}…`);
  try {
    const element = await osm.fetchElement(state.server, type, id);
    const pos = await osm.positionOf(state.server, element);
    setPin(pos.lat, pos.lon, { zoom: true });
    state.mode = "existing";
    state.target = element;
    state.area = null;
    renderDetails();
  } catch (err) {
    const message = err.status === 404 || err.status === 410
      ? `${type}/${id} isn't on ${state.server === "live" ? "OpenStreetMap" : "the development server"}. It may have been deleted, or be on the other server.`
      : `Couldn't load ${type}/${id}: ${err.message}`;
    toast(message);
    // Arriving from a link, the place step is showing: keep the message there too.
    if (!$("step-place").hidden) $("place-error").textContent = message;
  }
}

async function selectArea(type, id) {
  try {
    state.area = await osm.fetchElement(state.server, type, id);
    state.mode = "area";
    state.target = null;
    renderDetails();
  } catch (err) {
    toast(`Couldn't load ${type}/${id}: ${err.message}`);
  }
}

// ---- step 3: details --------------------------------------------------------

const radio = (name, value, label, checked) =>
  `<label><input type="radio" name="${name}" value="${esc(value)}"${checked ? " checked" : ""}> ${esc(label)}</label>`;
const check = (name, value, label, checked) =>
  `<label><input type="checkbox" name="${name}" value="${esc(value)}"${checked ? " checked" : ""}> ${esc(label)}</label>`;
const options = (pairs, selected) => pairs
  .map(([v, l]) => `<option value="${esc(v)}"${v === selected ? " selected" : ""}>${esc(l)}</option>`).join("");

/** The fields for one dive site point, pre-filled from `start`. */
function pointFields(s) {
  const names = Object.entries(s.names).map(([lang, name]) => nameRow(lang, name)).join("");
  return `
  <label class="field"><span>Kind of site</span>
    <select name="kind">${options(Object.entries(KINDS), s.kind)}</select></label>
  <fieldset class="field"><legend>Where is the pin?</legend><div class="choices stacked">
    ${radio("level", "yes", "Both: divers get in where they dive, as on a boat dive to a wreck or reef", s.level === "yes")}
    ${radio("level", "entry", "Where divers go in, separate from what they visit: shore, pier or steps. Put the pin where they get into the water.", s.level === "entry")}
    ${radio("level", "attraction", "On something divers swim to from a separate entry: a wreck, reef or feature", s.level === "attraction")}
  </div></fieldset>
  <label class="field"><span>Name</span>
    <input type="text" name="name" value="${esc(s.name)}" placeholder="The name divers use locally"></label>
  <div class="field"><span>Names in other languages</span>
    <div id="name-rows">${names}</div>
    <button type="button" class="link" id="add-name">Add a name in another language</button></div>
  <fieldset class="field"><legend>Entry</legend><div class="choices">
    ${ENTRY_VALUES.map(v => check("entry", v, v[0].toUpperCase() + v.slice(1), s.entry.includes(v))).join("")}
  </div></fieldset>
  <label class="field"><span>Maximum depth, metres</span>
    <input type="text" name="maxdepth" inputmode="decimal" value="${esc(s.maxdepth)}" placeholder="18 or 45.5"></label>
  <fieldset class="field"><legend>Bottom</legend><div class="choices">
    ${Object.keys(BOTTOM_CHOICES).map(c => check("bottom", c, BOTTOM_LABELS[c], s.bottom.includes(c))).join("")}
  </div></fieldset>
  <div class="kind-only" data-kinds="wreck">
    <label class="field"><span>What it was</span>
      <select name="wreckType">${options([["", ""], ["ship", "Ship"], ["aircraft", "Aircraft"], ["submarine", "Submarine"], ["vehicle", "Vehicle"]], s.wreckType)}</select></label>
    <label class="field"><span>Year sunk</span>
      <input type="text" name="wreckYear" value="${esc(s.wreckYear)}" placeholder="1957"></label>
    <label class="field"><span>Wikipedia or Wikidata</span>
      <input type="text" name="wiki" value="${esc(s.wiki)}" placeholder="en:SS Yongala, a Wikipedia URL, or Q123"></label>
  </div>
  <div class="kind-only" data-kinds="cave">
    <label class="field"><span>Which</span>
      <select name="cave">${options([["", ""], ["cave", "Cave (beyond daylight)"], ["cavern", "Cavern (within daylight)"], ["cenote", "Cenote"], ["sinkhole", "Other sinkhole"], ["mine", "Mine tunnels (overhead)"]], s.cave)}</select></label>
  </div>
  <div class="kind-only" data-kinds="cave spring lake">
    <label class="field"><span>Access</span>
      <select name="access">${options([["", ""], ["yes", "Open to all"], ["permit", "Permit needed"], ["customers", "Customers or guided only"], ["private", "Private"]], s.access)}</select></label>
    <label class="field"><span>Entry fee</span>
      <select name="fee">${options([["", ""], ["yes", "Yes"], ["no", "No"]], s.fee)}</select></label>
    <label class="field"><span>Booking</span>
      <select name="reservation">${options([["", ""], ["required", "Must book ahead"], ["recommended", "Booking recommended"], ["yes", "Can book ahead"], ["no", "No booking"]], s.reservation)}</select></label>
    <label class="field"><span>Website</span>
      <input type="text" inputmode="url" name="website" value="${esc(s.website)}" placeholder="Where divers find access rules, permits or bookings"></label>
  </div>
  <label class="field"><span>Description</span>
    <textarea name="description" placeholder="Factual: what's there and how to get in. Put access, fees, booking and websites in their own fields above. No adverts or reviews.">${esc(s.description)}</textarea></label>`;
}

function nameRow(lang = "", name = "") {
  return `<div class="name-row"><input class="lang" type="text" maxlength="12" placeholder="de" value="${esc(lang)}" aria-label="Language code">
    <input class="value" type="text" value="${esc(name)}" aria-label="Name in that language"></div>`;
}

/** The fields for an area: lake, beach, reef, pier or pool. */
function areaFields(s) {
  return `
  <label class="field"><span>Access</span>
    <select name="access">${options([["", ""], ["yes", "Open to all"], ["permit", "Permit needed"], ["customers", "Customers only"], ["private", "Private"]], s.access)}</select></label>
  <label class="field"><span>Entry fee</span>
    <select name="fee">${options([["", ""], ["yes", "Yes"], ["no", "No"]], s.fee)}</select></label>
  <label class="field"><span>Booking</span>
    <select name="reservation">${options([["", ""], ["required", "Must book ahead"], ["recommended", "Booking recommended"], ["yes", "Can book ahead"], ["no", "No booking"]], s.reservation)}</select></label>
  <label class="field"><span>Website</span>
    <input type="text" inputmode="url" name="website" value="${esc(s.website)}" placeholder="Where divers find access rules, permits or bookings"></label>
  <label class="field"><span>Operator</span>
    <input type="text" name="operator" value="${esc(s.operator)}" placeholder="Who runs it, if anyone"></label>
  <label class="field"><span>Elevation of the water surface, metres above sea level</span>
    <input type="text" name="ele" inputmode="decimal" value="${esc(s.ele)}" placeholder="For lakes at altitude"></label>`;
}

function readOnlyTable(tags) {
  const rows = Object.keys(tags).sort().map(k => `<tr class="${isEditable(k, state.allowlist) ? "same" : "same locked"}">
    <td>${esc(k)}</td><td>${esc(tags[k])}</td></tr>`).join("");
  return `<table class="tags"><tbody>${rows}</tbody></table>`;
}

function renderDetails() {
  const form = $("details-form");
  let html = "";
  // The day of the dive becomes check_date: when someone last saw the site.
  const divedOn = note => `<label class="field"><span>When you dived it${note}</span>
    <input type="date" id="dived-on" value="${esc(state.arrivalDate || today())}" max="${today()}"></label>`;
  if (state.mode === "new") {
    $("details-title").textContent = "3. About the new dive site";
    state.start.point = answersFromTags({});
    html = divedOn("") +
      `<div data-scope="point">${pointFields({ ...state.start.point, name: state.arrivalName, maxdepth: state.arrivalDepth })}</div>`;
  } else if (state.mode === "existing") {
    const t = state.target;
    $("details-title").textContent = `3. ${displayName(t.tags)}`;
    state.start.point = answersFromTags(t.tags);
    html = (isDiveSite(t.tags) ? "" : `<p>This is mapped, but not yet as a dive site. Saving adds sport=scuba_diving and the details below. Its other tags stay as they are.</p>`) +
      `<p class="muted"><a href="${esc(elementUrl(t.type, t.id))}" target="_blank" rel="noopener">${esc(`${t.type}/${t.id}`)}</a>, version ${t.version}.
      ${t.type === "node" ? "Drag the pin if the position is wrong." : "Its position can't be moved here."}</p>
      <label class="field"><input type="checkbox" id="confirmed"> I've dived here, and the position, name and kind are right</label>
      ${divedOn(", saved if you tick the box above")}
      <div data-scope="point">${pointFields({ ...state.start.point, maxdepth: state.start.point.maxdepth || state.arrivalDepth })}</div>
      <h3>All tags on this element now</h3>${readOnlyTable(t.tags)}
      <div class="note-box"><p class="muted">Can't find it, or it isn't a dive site? Don't delete it: leave a note for local mappers.</p>
      <textarea id="problem-text" placeholder="What's wrong, for example: no dive site here, the entry is 200 m north"></textarea>
      <button type="button" id="problem-note">Leave a note</button></div>`;
  } else {
    const a = state.area;
    $("details-title").textContent = `3. ${a.tags.name || "This area"} as a dive area`;
    state.start.area = answersFromTags(a.tags);
    state.start.point = answersFromTags({});
    html = `<p class="muted">Adds sport=scuba_diving to <a href="${esc(elementUrl(a.type, a.id))}" target="_blank" rel="noopener">${esc(`${a.type}/${a.id}`)}</a>. Its other tags stay as they are.</p>
      <div data-scope="area">${areaFields(state.start.area)}</div>
      <label class="field"><input type="checkbox" id="add-entry" checked> Also add an entry point at the pin</label>
      <div id="entry-fields"><h3>The entry point</h3>${divedOn("")}<div data-scope="point">${pointFields({ ...state.start.point, level: "entry" })}</div></div>
      <h3>All tags on this area now</h3>${readOnlyTable(a.tags)}`;
  }
  form.innerHTML = html;
  $("details-error").textContent = "";

  const kindSelect = form.querySelector("select[name=kind]");
  const syncKind = () => {
    const kind = kindSelect?.value;
    for (const block of form.querySelectorAll(".kind-only")) block.hidden = !block.dataset.kinds.split(" ").includes(kind);
  };
  kindSelect?.addEventListener("change", syncKind);
  syncKind();
  const addName = form.querySelector("#add-name");
  if (addName) addName.onclick = () => form.querySelector("#name-rows").insertAdjacentHTML("beforeend", nameRow());
  // A boat dive is entered where it's dived: pick "both" when boat is the only entry.
  for (const scope of form.querySelectorAll("[data-scope=point]")) {
    for (const box of scope.querySelectorAll("input[name=entry]")) {
      box.addEventListener("change", () => {
        const entries = [...scope.querySelectorAll("input[name=entry]:checked")].map(i => i.value);
        if (boatOnly(entries)) scope.querySelector("input[name=level][value=yes]").checked = true;
      });
    }
  }
  const addEntry = form.querySelector("#add-entry");
  if (addEntry) addEntry.onchange = () => { $("entry-fields").hidden = !addEntry.checked; };
  const problem = form.querySelector("#problem-note");
  if (problem) problem.onclick = () => leaveNote(problemNoteText());
  show("step-details");
}

/** Read the current form values for one scope, in the same shape as answersFromTags(). */
function collect(scope) {
  const root = $("details-form").querySelector(`[data-scope="${scope}"]`);
  const start = state.start[scope];
  const field = name => root.querySelector(`[name="${name}"]`);
  const visible = el => el && !el.closest(".kind-only[hidden]");
  const value = name => (visible(field(name)) ? field(name).value : start[name]);
  const checked = name => [...root.querySelectorAll(`input[name="${name}"]:checked`)].map(i => i.value);
  if (scope === "area") {
    return { ...start, access: value("access"), fee: value("fee"), reservation: value("reservation"), website: value("website"), operator: value("operator"), ele: value("ele") };
  }
  const names = Object.fromEntries(Object.keys(start.names).map(lang => [lang, ""]));
  for (const row of root.querySelectorAll(".name-row")) {
    const lang = row.querySelector(".lang").value.trim().toLowerCase();
    const name = row.querySelector(".value").value.trim();
    if (lang) names[lang] = name;
  }
  const level = root.querySelector("input[name=level]:checked")?.value || "";
  return {
    ...start,
    kind: value("kind"), level, name: value("name"), names,
    entry: checked("entry"), maxdepth: value("maxdepth"), bottom: checked("bottom"),
    description: value("description"), wreckType: value("wreckType"), wreckYear: value("wreckYear"),
    wiki: value("wiki"), cave: value("cave"), access: value("access"), fee: value("fee"),
    reservation: value("reservation"), website: value("website"),
  };
}

function validNewPoint(answers) {
  if (!answers.name?.trim()) throw new Error("A new dive site needs a name.");
  if (!answers.level) throw new Error("Say where the pin is: where divers go in, on the thing they visit, or both.");
  for (const lang of Object.keys(answers.names || {})) {
    if (!/^[a-z]{2,3}(-[A-Za-z]+)*$/.test(lang)) throw new Error(`"${lang}" isn't a language code. Use two or three letters, such as de or fr.`);
  }
}

/** Work out exactly what will be saved, without saving it. */
function planChanges() {
  const pin = state.pin;
  const create = [];
  const modify = [];
  const around = state.around || [];
  const divedOn = () => parseDiveDate($("dived-on").value);
  let comment;
  if (state.mode === "new") {
    const current = collect("point");
    validNewPoint(current);
    const a = touchedAnswers(answersFromTags({}), current);
    create.push({ id: -1, lat: pin.lat, lon: pin.lon, before: {}, tags: buildPointTags({}, a, { isNew: true, around, confirmed: true, date: divedOn() }) });
    comment = `Add dive site ${current.name.trim()}`;
  } else if (state.mode === "existing") {
    const t = state.target;
    const confirmed = $("confirmed").checked;
    const current = collect("point");
    const a = touchedAnswers(state.start.point, current);
    // A cave, sinkhole or spring that isn't a dive site yet becomes one.
    const becoming = !isDiveSite(t.tags);
    if (becoming) {
      if (!current.level) throw new Error("Say where the pin is: where divers go in, on the thing they visit, or both.");
      a.kind = current.kind;
      a.level = current.level;
    }
    const tags = buildPointTags(t.tags, a, { confirmed, date: confirmed ? divedOn() : undefined, addSport: becoming, around, isNode: t.type === "node" });
    const moved = t.type === "node" && state.pinMoved;
    if (!moved && JSON.stringify(tags) === JSON.stringify(t.tags)) {
      throw new Error("Nothing has changed. Tick the box to confirm the site, or correct a field.");
    }
    modify.push({ ...t, lat: moved ? pin.lat : t.lat, lon: moved ? pin.lon : t.lon, before: t.tags, tags });
    comment = becoming
      ? `Add dive details to ${displayName(tags)}`
      : `${confirmed && !Object.keys(a).length ? "Confirm" : "Update"} dive site ${displayName(tags)}`;
  } else {
    const ar = state.area;
    const a = touchedAnswers(state.start.area, collect("area"));
    modify.push({ ...ar, before: ar.tags, tags: buildAreaTags(ar.tags, a) });
    const label = FEATURE_LABELS[featureKind(ar.tags)] || "area";
    comment = `Mark ${ar.tags.name || `${label.toLowerCase()} ${ar.type}/${ar.id}`} as a dive area`;
    if ($("add-entry").checked) {
      const current = collect("point");
      validNewPoint(current);
      const pa = touchedAnswers(state.start.point, current);
      create.push({ id: -1, lat: pin.lat, lon: pin.lon, before: {}, tags: buildPointTags({}, pa, { isNew: true, around: [...around, ar.tags], confirmed: true, date: divedOn() }) });
      comment += ` and add entry point ${current.name.trim()}`;
    }
  }
  for (const e of [...create, ...modify]) checkChange(e.before, e.tags, state.allowlist);
  // Without the full search the page can't tell whether a lake or sinkhole around the pin already maps the feature.
  const warnings = [];
  const addsNatural = e => e.tags.natural !== undefined && e.tags.natural !== e.before.natural;
  if (state.around === null && [...create, ...modify].some(addsNatural)) {
    warnings.push("The full search didn't run, so the page couldn't check for a mapped lake or sinkhole around the pin. " +
      "If one is there, it already maps this feature: go back and mark that area as a dive area instead.");
  }
  return { create, modify, comment, warnings };
}

$("to-review").onclick = () => {
  try {
    state.plan = planChanges();
  } catch (err) {
    $("details-error").textContent = err.message;
    return;
  }
  renderReview();
};

// ---- step 4: review and save ------------------------------------------------

function diffTable(before, after) {
  const rows = diffTags(before, after).map(r => `<tr class="${r.change}${isEditable(r.key, state.allowlist) ? "" : " locked"}">
    <td>${esc(r.key)}</td><td>${esc(r.before ?? "")}</td><td>${esc(r.after ?? "")}</td></tr>`).join("");
  return `<table class="tags"><thead><tr><th>Tag</th><th>Before</th><th>After</th></tr></thead><tbody>${rows}</tbody></table>`;
}

function renderReview() {
  const { create, modify, comment, warnings } = state.plan;
  const parts = warnings.map(w => `<p class="warning">${esc(w)}</p>`);
  for (const e of modify) {
    const where = e.type === "node" && (e.lat !== state.target?.lat || e.lon !== state.target?.lon) && state.mode === "existing"
      ? ` (moved to ${formatCoords(e.lat, e.lon)})` : "";
    parts.push(`<h3>Change ${esc(`${e.type}/${e.id}`)}${esc(where)}</h3>${diffTable(e.before, e.tags)}`);
  }
  for (const e of create) parts.push(`<h3>New point at ${esc(formatCoords(e.lat, e.lon))}</h3>${diffTable({}, e.tags)}`);
  $("review-tables").innerHTML = (state.server === "live"
    ? "<p><strong>This saves to the live OpenStreetMap.</strong> Everyone will see the change.</p>"
    : "<p>This saves to the development server, as a test. The real map won't change.</p>") + parts.join("");
  $("cs-comment").value = comment;
  $("review-error").textContent = "";
  $("review-status").textContent = "";
  $("save").textContent = osm.savedToken(state.server) ? "Save" : "Log in and save";
  // Changesets say source=survey, so the diver must say they've been there.
  // Ticking "I've dived here" on an existing site already says so.
  const attested = state.mode === "existing" && $("confirmed").checked;
  $("seen-it-field").hidden = attested;
  $("seen-it").checked = attested;
  syncSave();
  show("step-review");
}

/** Saving needs the diver to say they've been there; until then, a note is the way to send it. */
function syncSave() {
  $("save").disabled = saving || !$("seen-it").checked;
  $("save").title = $("seen-it").checked ? "" : "Tick the box to say you've dived here, or leave a note instead";
}
$("seen-it").onchange = syncSave;

let saving = false;

$("save").onclick = async () => {
  if (saving || !$("seen-it").checked) return;
  const button = $("save");
  $("review-error").textContent = "";
  let token = osm.savedToken(state.server);
  if (!token) {
    // The button stays usable while the popup is open: clicking it again
    // starts a fresh login, in case the popup was closed.
    $("review-status").textContent = "Log in to OpenStreetMap in the popup window. If you closed it, click the button again.";
    try {
      token = await osm.login(state.server);
    } catch (err) {
      if (err.superseded) return;
      $("review-status").textContent = "";
      $("review-error").textContent = err.message;
      return;
    }
    $("review-status").textContent = "";
  }
  saving = true;
  button.disabled = true;
  try {
    try {
      $("who").textContent = `Logged in as ${await osm.whoAmI(state.server, token)}`;
    } catch (err) {
      if (err.status === 401) {
        osm.logout(state.server);
        throw new Error("Your login has expired. Click the button again to log in.");
      }
    }
    button.textContent = "Saving…";
    const { create, modify } = state.plan;
    const changesetTags = { comment: $("cs-comment").value.trim() || "Dive site edit", source: "survey", hashtags: HASHTAG };
    const result = await osm.saveChangeset(state.server, token, changesetTags,
      id => osmChangeXml(id, { create, modify }));
    const web = SERVERS[state.server].web;
    const links = result.created.map(c => `<li><a href="${esc(`${web}/node/${c.id}`)}" target="_blank" rel="noopener">New point node/${esc(c.id)}</a></li>`).join("");
    $("done-message").innerHTML = `<p>Saved in <a href="${esc(`${web}/changeset/${result.id}`)}" target="_blank" rel="noopener">changeset ${esc(result.id)}</a> on the ${esc(SERVERS[state.server].label)}.</p>
      ${links ? `<ul>${links}</ul>` : ""}
      ${state.server === "live" ? "<p class=\"muted\">It will appear in the daily extract, and so in Subsurface, within a day.</p>" : "<p class=\"muted\">This was a test edit. Nothing changed in the real map.</p>"}`;
    show("step-done");
  } catch (err) {
    $("review-error").textContent = err.message;
  } finally {
    saving = false;
    syncSave();
    if (!$("step-review").hidden) button.textContent = osm.savedToken(state.server) ? "Save" : "Log in and save";
  }
};

// ---- notes ------------------------------------------------------------------

function summaryLines() {
  const lines = [];
  for (const e of [...state.plan.modify, ...state.plan.create]) {
    const changed = diffTags(e.before, e.tags).filter(r => r.change !== "same");
    lines.push(e.id < 0 ? `New dive site at this spot:` : `Changes to ${e.type}/${e.id}:`);
    for (const r of changed) lines.push(`  ${r.key}=${r.after ?? "(remove)"}`);
  }
  return lines;
}

function problemNoteText() {
  const t = state.target;
  const text = $("problem-text").value.trim();
  if (!text) { toast("Say what's wrong first."); return null; }
  return `About ${t.type}/${t.id} (${displayName(t.tags)}): ${text}\n\nLeft with OSM-divespot ${HASHTAG}`;
}

async function leaveNote(text) {
  if (!text || !state.pin) return;
  try {
    const id = await osm.createNote(state.server, osm.savedToken(state.server), state.pin.lat, state.pin.lon, text);
    const url = `${SERVERS[state.server].web}/note/${id}`;
    $("done-message").innerHTML = `<p>Thanks. <a href="${esc(url)}" target="_blank" rel="noopener">Note ${esc(id)}</a> is on the map for a volunteer to look at.</p>`;
    show("step-done");
  } catch (err) {
    const msg = [401, 403].includes(err.status)
      ? "This area doesn't accept notes without an account. Log in to leave one."
      : `Couldn't leave the note: ${err.message}`;
    toast(msg);
  }
}

$("leave-note").onclick = () => {
  const lines = summaryLines();
  leaveNote(`A diver suggests this dive site edit:\n${lines.join("\n")}\n\nLeft with OSM-divespot ${HASHTAG}`);
};

// ---- navigation and start-up ------------------------------------------------

for (const b of document.querySelectorAll("button.back")) b.onclick = () => show(b.dataset.to);

$("start-again").onclick = () => {
  state.mode = null; state.target = null; state.area = null; state.plan = null;
  nearbyLayer.clearLayers();
  show("step-place");
};

function setupServerSelect() {
  const select = $("server");
  select.innerHTML = Object.entries(SERVERS).map(([key, s]) =>
    `<option value="${key}">${esc(s.label)}${s.clientId ? "" : " (login not set up)"}</option>`).join("");
  const saved = storedServer();
  state.server = saved && SERVERS[saved] ? saved : DEFAULT_SERVER;
  select.value = state.server;
  select.onchange = () => {
    state.server = select.value;
    storeServer(state.server);
    $("who").textContent = "";
    $("start-again").click();
  };
}

async function start() {
  setupServerSelect();
  try {
    state.allowlist = parseAllowlist(await (await fetch("editable-tags.txt")).text());
  } catch {
    $("place-error").textContent = "Couldn't load the tag allowlist, so saving is switched off.";
    $("check-nearby").remove();
    return;
  }
  state.extractReady = loadExtract();
  const params = new URLSearchParams(location.search);
  const ref = params.get("osm");
  // A dive log can pass the dive's depth and date; the diver can change either.
  state.arrivalDepth = params.get("maxdepth") || params.get("depth") || "";
  try {
    if (params.get("date")) state.arrivalDate = parseDiveDate(params.get("date"));
  } catch {
    // An unreadable or future date falls back to today.
  }
  if (ref && /^(node|way|relation)\/\d+$/.test(ref)) {
    const [type, id] = ref.split("/");
    selectExisting(type, id);
  } else if (params.has("lat") && params.has("lon")) {
    const p = parseCoords(`${params.get("lat")}, ${params.get("lon")}`);
    state.arrivalName = params.get("name") || "";
    if (p) {
      // A link with a position goes straight to the search; Back returns to
      // the pin if it needs moving.
      setPin(p.lat, p.lon, { zoom: true, moved: true });
      $("check-nearby").click();
    } else {
      $("place-error").textContent = `The link's position (${params.get("lat")}, ${params.get("lon")}) can't be read. Place the pin on the map instead.`;
    }
  }
}

start();
