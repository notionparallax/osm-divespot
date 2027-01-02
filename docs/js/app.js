// SPDX-License-Identifier: GPL-2.0
// AI-generated (Claude)
// The page itself: place a pin, check what's nearby, fill in the form,
// review the exact tags, then save one changeset or leave a note.

import { SERVERS, DEFAULT_SERVER, HASHTAG, TODO_URL } from "./config.js";
import { parseCoords, formatCoords } from "./coords.js";
import { sortNearby, isDiveSite, areasAround } from "./discover.js";
import {
  parseAllowlist,
  answersFromTags,
  boatOnly,
  isTrailMarker,
  oldEntry,
  today,
  waterAround,
  parseDiveDate,
} from "./tags.js";
import {
  collectAnswers,
  LEVEL_MISSING,
  nameRow,
  pointFields,
  readOnlyTable,
  validNewPoint,
} from "./forms.js";
import { buildChangePlan } from "./plan.js";
import {
  byId as $,
  displayName,
  escapeHtml as esc,
  setupTips,
  show,
  toast,
} from "./ui.js";
import * as osm from "./osm.js";
import { createMapController } from "./map.js";
import { renderNearby } from "./nearby.js";
import { createReviewController } from "./review.js";

const state = {
  server: DEFAULT_SERVER,
  allowlist: [],
  pin: null, // {lat, lon}
  pinMoved: false, // dragged since an existing node was loaded
  mode: null, // "new" | "existing"
  target: null, // existing dive site element, fresh from the API
  start: {}, // form starting values, by scope
  arrivalName: "", // from a dive log's link: ?name=
  arrivalDepth: "", // ?depth= or ?maxdepth=
  arrivalDate: "", // ?date=, the day of the dive
  todoId: null, // the ring this edit started from, if any
  plan: null, // what the review step will save
  around: null, // tags of mapped areas the pin is inside, or null if unknown
};

// ---- small helpers ----------------------------------------------------------

function storedServer() {
  try {
    return localStorage.getItem("osm-divespot-server");
  } catch {
    return null;
  }
}
function storeServer(value) {
  try {
    localStorage.setItem("osm-divespot-server", value);
  } catch {
    /* not important */
  }
}

const elementUrl = (type, id) => `${SERVERS[state.server].web}/${type}/${id}`;

// ---- map --------------------------------------------------------------------

function pinCanMove() {
  return (
    state.mode !== "existing" ||
    state.target === null ||
    state.target.type === "node"
  );
}

function updateReadout() {
  // The box always shows the pin, as the decimal degrees that will be saved.
  if (state.pin) $("coords").value = formatCoords(state.pin.lat, state.pin.lon);
  $("check-nearby").disabled = !state.pin;
}

const mapController = createMapController({
  getServer: () => state.server,
  canMovePin: pinCanMove,
  canPlacePin: () => !$("step-place").hidden || !$("step-details").hidden,
  onPinMoved: (lat, lon, moved) => {
    state.pin = { lat, lon };
    state.pinMoved = moved;
    updateReadout();
  },
  onSelectExisting: (type, id) => selectExisting(type, id),
  onMapTodo: (arrival) => startFromTodo(arrival),
});

const setPin = (...args) => mapController.setPin(...args);
const syncPinInteraction = () => mapController.syncPinInteraction();

// AI-generated (Claude): start adding a site from a ring on the map. Its
// position comes from divers' logs, so the diver is asked to move the pin
// to where the site really is before searching nearby.
function startFromTodo({ id, lat, lon, name }) {
  state.todoId = id;
  state.mode = null;
  state.target = null;
  state.plan = null;
  mapController.clearNearby();
  state.arrivalName = name;
  show("step-place");
  setPin(lat, lon, { zoom: true, moved: true });
  $("place-note").textContent =
    `The pin is where dive-sites.net puts "${name}". That position comes from divers' logs and can be hundreds of metres out. Drag the pin to where you know the site is, then check what's nearby.`;
}

// ---- step 1: place ----------------------------------------------------------

$("use-coords").onclick = () => {
  const parsed = parseCoords($("coords").value);
  $("place-error").textContent = parsed
    ? ""
    : 'Couldn\'t read those coordinates. Try "-33.7181, 151.3240" or "33°43.085\'S 151°19.442\'E". Hover over the box for the formats.';
  if (parsed) setPin(parsed.lat, parsed.lon, { zoom: true, moved: true });
};
$("coords").addEventListener("keydown", (e) => {
  if (e.key === "Enter") $("use-coords").click();
});

$("check-nearby").onclick = async () => {
  show("step-nearby");
  $("nearby-status").textContent =
    "Looking for dive sites and mapped features near the pin…";
  $("add-new").textContent = "Add a new dive site";
  $("nearby-sites").innerHTML = "";
  $("nearby-features").innerHTML = "";
  mapController.clearNearby();
  state.around = null;
  const { lat, lon } = state.pin;
  setBusy(true);
  // On the live server, show dive sites from yesterday's extract straight away;
  // the live search then adds lakes and beaches and any newer sites.
  if (state.server === "live") await state.extractReady;
  const extract =
    state.server === "live" ? mapController.extractElements() : [];
  if (extract.length) {
    renderNearbyResults(sortNearby(extract, lat, lon), { searching: true });
    $("nearby-status").textContent =
      "Checking the live map for newer sites, lakes and beaches…";
  }
  try {
    const elements = await osm.findNearby(state.server, lat, lon);
    if (!pinUnchanged(lat, lon)) return;
    state.around = areasAround(elements);
    renderNearbyResults(sortNearby([...elements, ...extract], lat, lon));
    if (elements.partial) {
      $("nearby-status").textContent +=
        " The full search was busy, so this is a quick search of a few hundred metres: a large lake around the pin may be missing.";
    }
  } catch (err) {
    if (!pinUnchanged(lat, lon)) return;
    renderNearbyResults(sortNearby(extract, lat, lon));
    $("nearby-status").textContent =
      `Couldn't search the live map (${err.message}). ` +
      (extract.length
        ? "Dive sites are from yesterday's extract, but lakes and beaches can't be shown."
        : "Check the map for an existing site before adding one.");
  } finally {
    if (pinUnchanged(lat, lon)) setBusy(false);
  }
};

/** A spinner beside the search status while the live search runs. */
function setBusy(busy) {
  $("nearby-status").classList.toggle("busy", busy);
}

const pinUnchanged = (lat, lon) =>
  state.pin &&
  state.pin.lat === lat &&
  state.pin.lon === lon &&
  !$("step-nearby").hidden;

// ---- step 2: nearby ---------------------------------------------------------

function renderNearbyResults(results, options = {}) {
  renderNearby(results, {
    ...options,
    server: state.server,
    elementUrl,
    onSelectSite: selectExisting,
    showOnMap: mapController.showNearby,
  });
}

$("add-new").onclick = () => {
  state.mode = "new";
  state.target = null;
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
    renderDetails();
  } catch (err) {
    const message =
      err.status === 404 || err.status === 410
        ? `${type}/${id} isn't on ${state.server === "live" ? "OpenStreetMap" : "the development server"}. It may have been deleted, or be on the other server.`
        : `Couldn't load ${type}/${id}: ${err.message}`;
    toast(message);
    // Arriving from a link, the place step is showing: keep the message there too.
    if (!$("step-place").hidden) $("place-error").textContent = message;
  }
}

// ---- step 3: details --------------------------------------------------------

function renderDetails() {
  const form = $("details-form");
  let html = "";
  // The day of the dive becomes check_date: when someone last saw the site.
  const divedOn = (
    note,
  ) => `<label class="field"><span>When you dived it${note}</span>
    <input type="date" id="dived-on" value="${esc(state.arrivalDate || today())}" max="${today()}"></label>`;
  // Inside a mapped lake or other water, a blank answer doesn't mean the sea.
  const fieldOptions = {
    insideWater: (state.around || []).some((tags) => tags.natural === "water"),
  };
  if (state.mode === "new") {
    $("details-title").textContent = "3. About the new dive site";
    state.start.point = answersFromTags({});
    html =
      divedOn("") +
      `<div data-scope="point">${pointFields({ ...state.start.point, name: state.arrivalName, maxdepth: state.arrivalDepth, waterbody: waterAround(state.around || []) }, fieldOptions)}</div>`;
  } else if (state.mode === "existing") {
    const t = state.target;
    $("details-title").textContent = `3. ${displayName(t.tags)}`;
    state.start.point = answersFromTags(t.tags);
    html =
      (isDiveSite(t.tags)
        ? ""
        : `<p>This is mapped, but not yet as a dive site. Saving adds sport=scuba_diving and the details below. Its other tags stay as they are.</p>`) +
      (oldEntry(t.tags)
        ? `<p class="warning">This was mapped as an "entry", which the tagging no longer uses. Choose what it is under <strong>What is this pin?</strong>: usually a dive site, if divers would log it by this name.</p>`
        : "") +
      (isTrailMarker(t.tags)
        ? `<p>This is a marker on an underwater trail. You can correct its position or depth here, but leave <strong>What is this pin?</strong> blank.</p>`
        : "") +
      `<p class="muted"><a href="${esc(elementUrl(t.type, t.id))}" target="_blank" rel="noopener">${esc(`${t.type}/${t.id}`)}</a>, version ${t.version}.
      ${t.type === "node" ? "Drag the pin if the position is wrong." : "Its position can't be moved here."}</p>
      <label class="field"><input type="checkbox" id="confirmed"> I've dived here, and the position, name and kind are right</label>
      ${divedOn(", saved if you tick the box above")}
      <div data-scope="point">${pointFields({ ...state.start.point, maxdepth: state.start.point.maxdepth || state.arrivalDepth }, fieldOptions)}</div>
      <h3>All tags on this element now</h3>${readOnlyTable(t.tags, state.allowlist)}
      <div class="note-box"><p class="muted">Can't find it, or it isn't a dive site? Don't delete it: leave a note for local mappers.</p>
      <textarea id="problem-text" placeholder="What's wrong, for example: no dive site here, the entry is 200 m north"></textarea>
      <button type="button" id="problem-note">Leave a note</button></div>`;
  }
  form.innerHTML = html;
  $("details-error").textContent = "";
  syncPinInteraction();

  const kindSelect = form.querySelector("select[name=kind]");
  const syncKind = () => {
    const kind = kindSelect?.value;
    for (const block of form.querySelectorAll(".kind-only"))
      block.hidden = !block.dataset.kinds.split(" ").includes(kind);
  };
  kindSelect?.addEventListener("change", syncKind);
  syncKind();
  // AI-generated (Claude): show the fields for what the pin is. With no
  // answer yet, everything shows, so a new form isn't empty.
  const syncLevel = () => {
    const level = form.querySelector("input[name=level]:checked")?.value;
    for (const block of form.querySelectorAll(".level-only"))
      block.hidden =
        Boolean(level) && !block.dataset.levels.split(" ").includes(level);
    // "Out only" is for a way in or out; a hidden choice can't stay picked.
    const exit = form.querySelector("input[name=exit]:checked");
    if (exit?.closest(".level-only[hidden]"))
      form.querySelector('input[name=exit][value=""]').checked = true;
  };
  for (const input of form.querySelectorAll("input[name=level]"))
    input.addEventListener("change", syncLevel);
  syncLevel();
  const addName = form.querySelector("#add-name");
  if (addName)
    addName.onclick = () =>
      form
        .querySelector("#name-rows")
        .insertAdjacentHTML("beforeend", nameRow());
  // A boat dive is entered where it's dived: pick "a dive site" when boat is the only entry.
  for (const scope of form.querySelectorAll("[data-scope=point]")) {
    for (const box of scope.querySelectorAll("input[name=entry]")) {
      box.addEventListener("change", () => {
        const entries = [
          ...scope.querySelectorAll("input[name=entry]:checked"),
        ].map((i) => i.value);
        if (boatOnly(entries)) {
          scope.querySelector("input[name=level][value=yes]").checked = true;
          syncLevel();
        }
      });
    }
  }
  const problem = form.querySelector("#problem-note");
  if (problem) problem.onclick = () => leaveNote(problemNoteText());
  show("step-details");
}

function collectPoint() {
  return collectAnswers($("details-form"), state.start.point);
}

/** Work out exactly what will be saved, without saving it. */
function planChanges() {
  const pointAnswers = collectPoint();
  if (state.mode === "new") {
    validNewPoint(pointAnswers);
  } else if (
    state.mode === "existing" &&
    (!isDiveSite(state.target.tags) || oldEntry(state.target.tags)) &&
    !pointAnswers.level
  ) {
    throw new Error(LEVEL_MISSING);
  }
  const confirmed = state.mode === "existing" && $("confirmed").checked;
  return buildChangePlan({
    mode: state.mode,
    pin: state.pin,
    target: state.target,
    start: state.start,
    around: state.around,
    pointAnswers,
    confirmed,
    date: parseDiveDate($("dived-on").value),
    moved: state.target?.type === "node" && state.pinMoved,
    allowlist: state.allowlist,
  });
}

$("to-review").onclick = () => {
  try {
    state.plan = planChanges();
  } catch (err) {
    $("details-error").textContent = err.message;
    return;
  }
  reviewController.render();
};

// ---- step 4: review and save ------------------------------------------------

const reviewController = createReviewController(state);

// ---- notes ------------------------------------------------------------------

function summaryLines() {
  return reviewController.summaryLines();
}

function problemNoteText() {
  const t = state.target;
  const text = $("problem-text").value.trim();
  if (!text) {
    toast("Say what's wrong first.");
    return null;
  }
  return `About ${t.type}/${t.id} (${displayName(t.tags)}): ${text}\n\nLeft with OSM-divespot ${HASHTAG}`;
}

let creatingNote = false;

async function leaveNote(text) {
  if (!text || !state.pin || creatingNote) return;
  creatingNote = true;
  const buttons = [
    $("leave-note"),
    $("details-form").querySelector("#problem-note"),
  ].filter(Boolean);
  const labels = new Map(buttons.map((button) => [button, button.textContent]));
  for (const button of buttons) {
    button.disabled = true;
    button.classList.add("busy");
    button.setAttribute("aria-busy", "true");
    button.textContent = "Leaving note…";
  }
  try {
    const id = await osm.createNote(
      state.server,
      osm.savedToken(state.server),
      state.pin.lat,
      state.pin.lon,
      text,
    );
    const url = `${SERVERS[state.server].web}/note/${id}`;
    $("done-message").innerHTML =
      `<p>Thanks. <a href="${esc(url)}" target="_blank" rel="noopener">Note ${esc(id)}</a> is on the map for a volunteer to look at.</p>`;
    show("step-done");
  } catch (err) {
    const msg =
      err.status === 403
        ? "OpenStreetMap did not allow this note. Log in with an account that can create notes and try again."
        : `Couldn't leave the note: ${err.message}`;
    toast(msg);
  } finally {
    creatingNote = false;
    for (const [button, label] of labels) {
      button.disabled = false;
      button.classList.remove("busy");
      button.removeAttribute("aria-busy");
      button.textContent = label;
    }
  }
}

$("leave-note").onclick = () => {
  const lines = summaryLines();
  leaveNote(
    `A diver suggests this dive site edit:\n${lines.join("\n")}\n\nLeft with OSM-divespot ${HASHTAG}`,
  );
};

// ---- navigation and start-up ------------------------------------------------

for (const b of document.querySelectorAll("button.back"))
  b.onclick = () => show(b.dataset.to);

// A site saved to the live map from a ring needn't show as still to map.
state.onSaved = () => {
  if (state.server === "live" && state.todoId)
    mapController.hideTodo(state.todoId);
};

$("start-again").onclick = () => {
  state.todoId = null;
  state.arrivalName = "";
  $("place-note").textContent = "";
  state.mode = null;
  state.target = null;
  state.plan = null;
  mapController.clearNearby();
  syncPinInteraction();
  show("step-place");
};

function setupServerSelect() {
  const select = $("server");
  select.innerHTML = Object.entries(SERVERS)
    .map(
      ([key, s]) =>
        `<option value="${key}">${esc(s.label)}${s.clientId ? "" : " (login not set up)"}</option>`,
    )
    .join("");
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

// AI-generated (Claude): a short welcome on the first visit, including
// arrivals from another app's link; About in the header opens it again.
const WELCOMED_KEY = "osm-divespot-welcomed";
function setupWelcome() {
  const dialog = $("welcome");
  $("show-welcome").onclick = () => dialog.showModal();
  dialog.addEventListener("close", () => {
    try {
      localStorage.setItem(WELCOMED_KEY, "1");
    } catch {
      /* private browsing: it shows again next time */
    }
  });
  let welcomed = false;
  try {
    welcomed = Boolean(localStorage.getItem(WELCOMED_KEY));
  } catch {
    /* no storage */
  }
  if (!welcomed) dialog.showModal();
}

// AI-generated (Claude): on a narrow screen, say the page isn't designed
// for phones yet. The CSS shows it only below the narrow-layout width; OK
// hides it for good.
const SMALL_SCREEN_KEY = "osm-divespot-small-screen-ok";
function setupSmallScreenWarning() {
  const note = $("small-screen");
  try {
    if (localStorage.getItem(SMALL_SCREEN_KEY)) return;
  } catch {
    /* no storage: show it each visit */
  }
  note.hidden = false;
  $("small-screen-ok").onclick = () => {
    note.hidden = true;
    try {
      localStorage.setItem(SMALL_SCREEN_KEY, "1");
    } catch {
      /* private browsing */
    }
  };
}

async function start() {
  setupServerSelect();
  setupTips();
  setupWelcome();
  setupSmallScreenWarning();
  try {
    state.allowlist = parseAllowlist(
      await (await fetch("editable-tags.txt")).text(),
    );
  } catch {
    $("place-error").textContent =
      "Couldn't load the tag allowlist, so saving is switched off.";
    $("check-nearby").remove();
    return;
  }
  state.extractReady = mapController.loadExtract();
  mapController.loadTodo(
    new URLSearchParams(location.search).get("todo") || TODO_URL,
  );
  const params = new URLSearchParams(location.search);
  const ref = params.get("osm");
  // A dive log can pass the dive's depth and date; the diver can change either.
  state.arrivalDepth = params.get("maxdepth") || params.get("depth") || "";
  try {
    if (params.get("date"))
      state.arrivalDate = parseDiveDate(params.get("date"));
  } catch {
    // An unreadable or future date falls back to today.
  }
  if (ref && /^relation\/\d+$/.test(ref)) {
    $("place-error").textContent =
      "Relation links aren't supported here. Open a node or way representing the site instead.";
  } else if (ref && /^(node|way)\/\d+$/.test(ref)) {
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
      $("place-error").textContent =
        `The link's position (${params.get("lat")}, ${params.get("lon")}) can't be read. Place the pin on the map instead.`;
    }
  }
}

start();
