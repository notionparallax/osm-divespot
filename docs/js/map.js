// SPDX-License-Identifier: GPL-2.0

import { EXTRACT_URL } from "./config.js";
import { displayName, escapeHtml as esc, toast } from "./ui.js";

const PIN_ZOOM = 16;

export function createMapController({
  getServer,
  canMovePin,
  canPlacePin,
  onPinMoved,
  onSelectExisting,
}) {
  const map = L.map("map", { worldCopyJump: true }).setView([10, 20], 2);
  const baseLayers = {
    Map: L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 20,
      maxNativeZoom: 19,
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    }),
    Satellite: L.tileLayer(
      "https://services.arcgisonline.com/arcgis/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
      {
        maxZoom: 20,
        maxNativeZoom: 19,
        attribution:
          'Imagery &copy; <a href="https://www.esri.com/">Esri</a> and its data providers · ' +
          '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      },
    ),
  };
  let extract = null;
  let pinMarker = null;
  const nearbyLayer = L.layerGroup().addTo(map);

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

  function extractPopup(feature) {
    const tags = feature.properties.tags || {};
    const [type, id] = feature.id.split("/");
    const div = document.createElement("div");
    const needsCheck = (tags.verified || "").toLowerCase().startsWith("no");
    div.innerHTML = `<strong>${esc(displayName(tags))}</strong><br>
      <a href="https://www.openstreetmap.org/${esc(type)}/${esc(id)}" target="_blank" rel="noopener">${esc(feature.id)}</a>
      ${needsCheck ? "<br>Needs checking: from an old import." : ""}`;
    if (getServer() === "live") {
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
          const needsCheck = (tags.verified || "")
            .toLowerCase()
            .startsWith("no");
          return L.circleMarker(
            latlng,
            needsCheck
              ? {
                  radius: 5,
                  weight: 1,
                  color: "#fff",
                  fillColor: "#e07b00",
                  fillOpacity: 0.95,
                }
              : tags.name
                ? {
                    radius: 4,
                    weight: 1,
                    color: "#fff",
                    fillColor: "#1769aa",
                    fillOpacity: 0.85,
                  }
                : {
                    radius: 4,
                    weight: 2,
                    color: "#8a8f94",
                    fillColor: "#fff",
                    fillOpacity: 1,
                  },
          );
        },
        onEachFeature: (f, layer) => layer.bindPopup(() => extractPopup(f)),
      }).addTo(map);
    } catch (err) {
      toast(`Couldn't load the existing dive sites: ${err.message}`);
    }
    return extract;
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
        .bindTooltip(displayName(site.tags))
        .addTo(nearbyLayer);
    }
    for (const feature of features) {
      L.circleMarker([feature.lat, feature.lon], {
        radius: 7,
        weight: 2,
        color: "#2e8b57",
        fillOpacity: 0.15,
      })
        .bindTooltip(feature.tags.name || featureLabel(feature.kind))
        .addTo(nearbyLayer);
    }
  }

  return {
    clearNearby: () => nearbyLayer.clearLayers(),
    extractElements,
    loadExtract,
    setPin,
    showNearby,
    syncPinInteraction,
  };
}
