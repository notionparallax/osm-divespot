// SPDX-License-Identifier: GPL-2.0

import { featureKind, possibleDuplicates } from "./discover.js";
import { formatDistance } from "./geo.js";
import { FEATURE_LABELS } from "./forms.js";
import { siteKind } from "./sitestyle.js";
import { entriesFromTags, oldEntry } from "./tags.js";
import { byId as $, escapeHtml as esc, shownName } from "./ui.js";

// AI-generated (Claude): what a dive site is, from siteKind.
const KIND_WORDS = {
  site: "Dive site",
  attraction: "Something to see on a dive",
  entry: "Way in or out",
  marker: "Marker on an underwater trail",
};

const ENTRY_WORDS = {
  shore: "from shore",
  boat: "by boat",
  steps: "by steps",
  ladder: "by ladder",
};

/**
 * AI-generated (Claude): short facts that tell one nearby element from
 * another with the same name: what it is, point or area, how divers get in,
 * how deep, and when it was last edited.
 */
export function cardFacts(element, { site = false, locale } = {}) {
  const tags = element.tags;
  const facts = [];
  if (site) {
    facts.push(
      oldEntry(tags) ? "Way in (old entry tag)" : KIND_WORDS[siteKind(tags)],
    );
    const kind = featureKind(tags);
    if (kind && kind !== "entry") facts.push(FEATURE_LABELS[kind]);
  }
  facts.push(element.type === "node" ? "point" : "area");
  const entries = entriesFromTags(tags);
  // Steps and ladders are from shore too, so only the more exact words show.
  const exact = entries.some((v) => v === "steps" || v === "ladder");
  const words = entries
    .filter((v) => !(exact && v === "shore"))
    .map((v) => ENTRY_WORDS[v]);
  if (words.length) facts.push(`in ${words.join(" or ")}`);
  const depth = tags["scuba_diving:maxdepth"];
  if (depth)
    facts.push(
      /^\d+(\.\d+)?$/.test(depth) ? `${depth} m deep` : `depth ${depth}`,
    );
  if (element.timestamp && element.version) {
    const date = new Date(element.timestamp).toLocaleDateString(locale, {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
    facts.push(
      element.version === 1
        ? `1 edit, on ${date}`
        : `${element.version} edits, the last on ${date}`,
    );
  }
  return facts.join(" · ");
}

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

  const twins = possibleDuplicates(sites);
  const twinNote = (site) =>
    twins.has(site.key)
      ? `<p class="warning">Possibly the same site as ${twins
          .get(site.key)
          .map(esc)
          .join(
            " and ",
          )}, mapped twice. Choose the one with the most detail; a full OpenStreetMap editor can merge them.</p>`
      : "";
  const siteCards = sites
    .map(
      (site) => `<div class="card">
      <div class="title">${esc(shownName(site.tags))}</div>
      <div class="muted">${formatDistance(site.distance)} away · <a href="${esc(elementUrl(site.type, site.id))}" target="_blank" rel="noopener">${esc(site.key)}</a></div>
      <div class="muted">${esc(cardFacts(site, { site: true }))}</div>
      ${twinNote(site)}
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
      <div class="muted">${esc(cardFacts(feature))}</div>
      ${
        feature.forDiving
          ? `<p class="muted">Tagged for diving as a whole${feature.inside ? ", and the pin is inside it" : ""}. OSM-divespot doesn't edit whole areas, so check or add the dive point itself.</p>`
          : isPointSite(feature)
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
