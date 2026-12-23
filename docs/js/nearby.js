// SPDX-License-Identifier: GPL-2.0

import { formatDistance } from "./geo.js";
import { FEATURE_LABELS } from "./forms.js";
import { byId as $, escapeHtml as esc, shownName } from "./ui.js";

export function renderNearby(
  { sites, features },
  { searching = false, server, elementUrl, onSelectSite, showOnMap } = {},
) {
  $("add-new").textContent =
    sites.length || features.length
      ? "None of these: add a new dive site"
      : searching
        ? "Add a new dive site"
        : "Nothing nearby: add a new dive site";
  $("nearby-status").textContent =
    (sites.length || features.length
      ? "If one of these is the site, use it rather than adding a duplicate."
      : "Nothing mapped near the pin.") +
    (server === "dev"
      ? " This is the development server, which has none of the real map's dive sites. Switch to the live server to see them."
      : "");

  const siteCards = sites
    .map(
      (site) => `<div class="card">
      <div class="title">${esc(shownName(site.tags))}</div>
      <div class="muted">${formatDistance(site.distance)} away · <a href="${esc(elementUrl(site.type, site.id))}" target="_blank" rel="noopener">${esc(site.key)}</a></div>
      <button type="button" data-site="${esc(site.key)}">This is it: check or correct it</button>
    </div>`,
    )
    .join("");
  $("nearby-sites").innerHTML = sites.length
    ? `<h3>Dive sites within 500 m</h3>${siteCards}`
    : "";

  const isPointSite = (feature) =>
    feature.type === "node" &&
    ["entry", "cave", "sinkhole", "spring", "pier", "slipway"].includes(
      feature.kind,
    );
  const featureCards = features
    .map(
      (feature) => `<div class="card">
      <div class="title">${esc(shownName(feature.tags, feature.tags.name || FEATURE_LABELS[feature.kind]))}</div>
      <div class="muted">${esc(FEATURE_LABELS[feature.kind])} · ${feature.distance < 20 ? "at the pin" : `${formatDistance(feature.distance)} away`} · <a href="${esc(elementUrl(feature.type, feature.id))}" target="_blank" rel="noopener">${esc(feature.key)}</a></div>
      ${
        isPointSite(feature)
          ? `<button type="button" data-site="${esc(feature.key)}">This is it: add dive details to it</button>`
          : '<p class="muted">Mapped feature for context only. Place or edit the dive point separately.</p>'
      }
    </div>`,
    )
    .join("");
  $("nearby-features").innerHTML = features.length
    ? `<h3>Mapped nearby</h3><p class="muted">These features are context; OSM-divespot does not tag whole lakes, beaches or seas as dive areas.</p>${featureCards}`
    : "";

  showOnMap({
    sites,
    features,
    featureLabel: (kind) => FEATURE_LABELS[kind],
  });

  for (const button of $("step-nearby").querySelectorAll("button[data-site]")) {
    button.onclick = () => onSelectSite(...button.dataset.site.split("/"));
  }
}
