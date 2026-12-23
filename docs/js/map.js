// SPDX-License-Identifier: GPL-2.0

import { EXTRACT_URL } from "./config.js";
import { isDiveArea } from "./discover.js";
import { byId, escapeHtml as esc, shownName, toast } from "./ui.js";
import { describeAccess, needsDiver, siteMarkerStyle } from "./sitestyle.js";
import { reportUrl } from "./report.js";
import {
  DEFAULT_MIN_CONFIDENCE,
  arrivalFromTodo,
  confidenceFromSlider,
  confidenceRange,
  formatDistance,
  sliderFromConfidence,
  visibleTodo,
} from "./todo.js";

const PIN_ZOOM = 16;

export function createMapController({
  getServer,
  canMovePin,
  canPlacePin,
  onPinMoved,
  onSelectExisting,
  onMapTodo,
}) {
  const map = L.map("map", { worldCopyJump: true }).setView([10, 20], 2);
  // AI-generated (Claude): the satellite photos have no names on them, so
  // Esri's place labels (countries, islands, water, towns, but hardly any
  // roads) go on top. They sit under the dive site markers, and let clicks
  // through to the map.
  map.createPane("labels").style.zIndex = 250;
  map.getPane("labels").style.pointerEvents = "none";
  const esri = (service, options = {}) =>
    L.tileLayer(
      `https://services.arcgisonline.com/arcgis/rest/services/${service}/MapServer/tile/{z}/{y}/{x}`,
      { maxZoom: 20, maxNativeZoom: 19, ...options },
    );
  const baseLayers = {
    Map: L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 20,
      maxNativeZoom: 19,
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    }),
    Satellite: L.layerGroup([
      esri("World_Imagery", {
        attribution:
          'Imagery and labels &copy; <a href="https://www.esri.com/">Esri</a> and its data providers · ' +
          '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      }),
      esri("Reference/World_Boundaries_and_Places", { pane: "labels" }),
    ]),
  };
  let extract = null;
  let pinMarker = null;
  const nearbyLayer = L.layerGroup().addTo(map);
  // AI-generated (Claude): sites still to map sit in their own pane, under
  // the OpenStreetMap sites, and are drawn on a canvas since there are
  // thousands of them.
  map.createPane("todo").style.zIndex = 390;
  const todoRenderer = L.canvas({ pane: "todo" });
  const todoLayer = L.layerGroup().addTo(map);
  let todo = [];
  let todoMin = 0;
  // Sites saved from a ring in this browser session. They stay hidden until
  // the tab closes, by which time the next extract will have caught up.
  const todoDone = new Set(readTodoDone());

  function readTodoDone() {
    try {
      return JSON.parse(sessionStorage.getItem("osm-divespot-todo-done")) || [];
    } catch {
      return [];
    }
  }

  function storedBase() {
    try {
      return localStorage.getItem("osm-divespot-base");
    } catch {
      return null;
    }
  }

  (baseLayers[storedBase()] || baseLayers.Map).addTo(map);
  L.control
    .layers(baseLayers, null, { position: "topright", collapsed: false })
    .addTo(map);
  map.on("baselayerchange", (e) => {
    try {
      localStorage.setItem("osm-divespot-base", e.name);
    } catch {
      /* not important */
    }
  });

  function setPin(lat, lon, { zoom = false, moved = false } = {}) {
    onPinMoved(lat, lon, moved);
    if (!pinMarker) {
      pinMarker = L.marker([lat, lon], {
        draggable: canMovePin(),
        autoPan: true,
      }).addTo(map);
      pinMarker.on("dragend", () => {
        if (!canMovePin()) return;
        const p = pinMarker.getLatLng();
        onPinMoved(p.lat, p.lng, true);
      });
    } else {
      pinMarker.setLatLng([lat, lon]);
    }
    if (zoom) map.setView([lat, lon], Math.max(map.getZoom(), 17));
    syncPinInteraction();
  }

  function syncPinInteraction() {
    if (!pinMarker) return;
    if (canMovePin()) pinMarker.dragging?.enable();
    else pinMarker.dragging?.disable();
  }

  map.on("click", (e) => {
    if (!canPlacePin() || !canMovePin()) return;
    if (map.getZoom() < PIN_ZOOM) {
      toast(
        "Zoom in to street level before placing the pin, so the position is exact.",
      );
      return;
    }
    setPin(e.latlng.lat, e.latlng.lng, { moved: true });
  });

  // AI-generated (Claude)
  function reportLink(site) {
    return `<a href="${esc(reportUrl(site))}" target="_blank" rel="noopener">Something wrong with this site?</a>`;
  }

  function extractPopup(feature) {
    const tags = feature.properties.tags || {};
    const [type, id] = feature.id.split("/");
    const div = document.createElement("div");
    const why = needsDiver(tags);
    const access = describeAccess(tags);
    div.innerHTML = `<strong>${esc(shownName(tags))}</strong><br>
      <a href="https://www.openstreetmap.org/${esc(type)}/${esc(id)}" target="_blank" rel="noopener">${esc(feature.id)}</a>
      ${access ? `<br>${esc(access)}` : ""}
      ${why ? `<br>${esc(why)}` : ""}
      <br>${reportLink({ id: feature.id, name: tags.name || "", lat: feature.geometry.coordinates[1], lon: feature.geometry.coordinates[0] })}`;
    if (isDiveArea(type, tags)) {
      // AI-generated (Claude): a whole lake or other area tagged for diving.
      const p = document.createElement("p");
      p.className = "muted";
      p.textContent =
        "This whole area is tagged for diving. OSM-divespot doesn't edit whole areas: place the pin where divers get in to check or add the dive point.";
      div.append(p);
    } else if (getServer() === "live") {
      const button = document.createElement("button");
      button.textContent = "Check or correct this site";
      button.onclick = () => {
        map.closePopup();
        onSelectExisting(type, id);
      };
      div.append(document.createElement("br"), button);
    } else {
      const p = document.createElement("p");
      p.className = "muted";
      p.textContent =
        "Switch to the live server to check this site. These sites aren't on the development server.";
      div.append(p);
    }
    return div;
  }

  async function loadExtract() {
    try {
      extract = await (await fetch(EXTRACT_URL)).json();
      L.geoJSON(extract, {
        pointToLayer: (f, latlng) => {
          const tags = f.properties.tags || {};
          // AI-generated (Claude): colour by kind, hollow if it needs a diver.
          return L.circleMarker(latlng, siteMarkerStyle(tags));
        },
        onEachFeature: (f, layer) => layer.bindPopup(() => extractPopup(f)),
      }).addTo(map);
    } catch (err) {
      toast(`Couldn't load the existing dive sites: ${err.message}`);
    }
    return extract;
  }

  // AI-generated (Claude)
  function todoPopup(feature) {
    const p = feature.properties;
    const div = document.createElement("div");
    const aliases = (p.aliases || []).length
      ? `<br>Also logged as: ${p.aliases.map(esc).join("; ")}`
      : "";
    let nearest = "";
    if (p.nearest_osm) {
      const [type, id] = p.nearest_osm.id.split("/");
      nearest = `<br>Nearest site already mapped:
        <a href="https://www.openstreetmap.org/${esc(type)}/${esc(id)}" target="_blank" rel="noopener">${esc(p.nearest_osm.name || p.nearest_osm.id)}</a>,
        ${esc(formatDistance(p.nearest_osm.distance_m))} away. Check it isn't the same place.`;
    }
    div.innerHTML = `<strong>${esc(p.name)}</strong><br>
      Still to map: from <a href="https://dive-sites.net" target="_blank" rel="noopener">dive-sites.net</a>,
      confidence ${esc(p.confidence)}.${aliases}${nearest}
      <br>${reportLink({ id: feature.id, name: p.name, lat: feature.geometry.coordinates[1], lon: feature.geometry.coordinates[0] })}`;
    const button = document.createElement("button");
    button.textContent = "Map this site";
    button.onclick = () => {
      map.closePopup();
      onMapTodo(arrivalFromTodo(feature));
    };
    div.append(document.createElement("br"), button);
    return div;
  }

  function drawTodo(minConfidence) {
    todoMin = minConfidence;
    todoLayer.clearLayers();
    const shown = visibleTodo(todo, minConfidence, todoDone);
    // Draw the busiest last, so they sit on top where rings overlap.
    for (const f of [...shown].reverse()) {
      const [lon, lat] = f.geometry.coordinates;
      // The same size as the OpenStreetMap dots.
      L.circleMarker([lat, lon], {
        renderer: todoRenderer,
        radius: 4,
        weight: 2,
        color: "#e07b00",
        fill: true,
        fillOpacity: 0,
        // A click on a ring shouldn't also place the pin.
        bubblingMouseEvents: false,
      })
        .bindPopup(() => todoPopup(f))
        .addTo(todoLayer);
    }
    byId("todo-min").textContent = minConfidence;
    byId("todo-count").textContent =
      `${shown.length.toLocaleString()} of ${todo.length.toLocaleString()} shown`;
  }

  function storedMinConfidence() {
    try {
      const value = Number(localStorage.getItem("osm-divespot-todo-min"));
      return value > 0 ? value : DEFAULT_MIN_CONFIDENCE;
    } catch {
      return DEFAULT_MIN_CONFIDENCE;
    }
  }

  async function loadTodo(url) {
    try {
      const response = await fetch(url);
      // No list yet is normal, for example before the first daily run.
      if (response.status === 404) return;
      todo = (await response.json()).features || [];
    } catch (err) {
      toast(`Couldn't load the sites still to map: ${err.message}`);
      return;
    }
    if (!todo.length) return;
    const range = confidenceRange(todo);
    const slider = byId("todo-slider");
    const start = Math.min(
      Math.max(storedMinConfidence(), range.min),
      range.max,
    );
    slider.value = sliderFromConfidence(start, range);
    byId("todo-range").textContent = `${range.min} to ${range.max}`;
    slider.oninput = () => drawTodo(confidenceFromSlider(slider.value, range));
    slider.onchange = () => {
      try {
        localStorage.setItem(
          "osm-divespot-todo-min",
          String(confidenceFromSlider(slider.value, range)),
        );
      } catch {
        /* not important */
      }
    };
    byId("todo-filter").hidden = false;
    drawTodo(start);
  }

  // Hide a ring once its site has been saved to OpenStreetMap.
  function hideTodo(id) {
    todoDone.add(id);
    try {
      sessionStorage.setItem(
        "osm-divespot-todo-done",
        JSON.stringify([...todoDone]),
      );
    } catch {
      /* not important */
    }
    if (todo.length) drawTodo(todoMin);
  }

  function extractElements() {
    return (extract?.features || []).map((f) => {
      const [type, id] = f.id.split("/");
      return {
        type,
        id: Number(id),
        tags: f.properties.tags || {},
        lat: f.geometry.coordinates[1],
        lon: f.geometry.coordinates[0],
      };
    });
  }

  function showNearby({ sites, features, featureLabel }) {
    nearbyLayer.clearLayers();
    for (const site of sites) {
      L.circleMarker([site.lat, site.lon], {
        radius: 9,
        weight: 3,
        color: "#1769aa",
        fillOpacity: 0,
      })
        .bindTooltip(shownName(site.tags))
        .addTo(nearbyLayer);
    }
    for (const feature of features) {
      L.circleMarker([feature.lat, feature.lon], {
        radius: 7,
        weight: 2,
        color: "#2e8b57",
        fillOpacity: 0.15,
      })
        .bindTooltip(
          shownName(
            feature.tags,
            feature.tags.name || featureLabel(feature.kind),
          ),
        )
        .addTo(nearbyLayer);
    }
  }

  return {
    clearNearby: () => nearbyLayer.clearLayers(),
    extractElements,
    hideTodo,
    loadExtract,
    loadTodo,
    setPin,
    showNearby,
    syncPinInteraction,
  };
}
