// SPDX-License-Identifier: GPL-2.0

import {
  BOTTOM_CHOICES,
  BOTTOM_LABELS,
  ENTRY_VALUES,
  KINDS,
  isEditable,
} from "./tags.js";
import { escapeHtml as esc } from "./ui.js";

export const FEATURE_LABELS = {
  lake: "Lake or water",
  beach: "Beach",
  reef: "Reef",
  cave: "Cave entrance",
  sinkhole: "Sinkhole or cenote",
  spring: "Spring",
  pier: "Pier",
  slipway: "Slipway or boat ramp",
  pool: "Pool or sports centre",
};

const radio = (name, value, label, checked) =>
  `<label><input type="radio" name="${name}" value="${esc(value)}"${checked ? " checked" : ""}> ${esc(label)}</label>`;
const check = (name, value, label, checked) =>
  `<label><input type="checkbox" name="${name}" value="${esc(value)}"${checked ? " checked" : ""}> ${esc(label)}</label>`;
const options = (pairs, selected) =>
  pairs
    .map(
      ([value, label]) =>
        `<option value="${esc(value)}"${value === selected ? " selected" : ""}>${esc(label)}</option>`,
    )
    .join("");

export function nameRow(lang = "", name = "") {
  return `<div class="name-row"><input class="lang" type="text" maxlength="12" placeholder="de" value="${esc(lang)}" aria-label="Language code">
    <input class="value" type="text" value="${esc(name)}" aria-label="Name in that language"></div>`;
}

export function pointFields(start) {
  const names = Object.entries(start.names)
    .map(([lang, name]) => nameRow(lang, name))
    .join("");
  return `
  <label class="field"><span>Kind of site</span>
    <select name="kind">${options(Object.entries(KINDS), start.kind)}</select></label>
  <fieldset class="field"><legend>Where is the pin?</legend><div class="choices stacked">
    ${radio("level", "yes", "Both: divers get in where they dive, as on a boat dive to a wreck or reef", start.level === "yes")}
    ${radio("level", "entry", "Where divers go in, separate from what they visit: shore, pier or steps. Put the pin where they get into the water.", start.level === "entry")}
    ${radio("level", "attraction", "On something divers swim to from a separate entry: a wreck, reef or feature", start.level === "attraction")}
  </div></fieldset>
  <label class="field"><span>Name</span>
    <input type="text" name="name" value="${esc(start.name)}" placeholder="The name divers use locally"></label>
  <div class="field"><span>Names in other languages</span>
    <div id="name-rows">${names}</div>
    <button type="button" class="link" id="add-name">Add a name in another language</button></div>
  <fieldset class="field"><legend>Entry</legend><div class="choices">
    ${ENTRY_VALUES.map((value) => check("entry", value, value[0].toUpperCase() + value.slice(1), start.entry.includes(value))).join("")}
  </div></fieldset>
  <label class="field"><span>Maximum depth, metres</span>
    <input type="text" name="maxdepth" inputmode="decimal" value="${esc(start.maxdepth)}" placeholder="18 or 45.5"></label>
  <fieldset class="field"><legend>Bottom</legend><div class="choices">
    ${Object.keys(BOTTOM_CHOICES)
      .map((choice) =>
        check(
          "bottom",
          choice,
          BOTTOM_LABELS[choice],
          start.bottom.includes(choice),
        ),
      )
      .join("")}
  </div></fieldset>
  <div class="kind-only" data-kinds="wreck">
    <label class="field"><span>What it was</span>
      <select name="wreckType">${options(
        [
          ["", ""],
          ["ship", "Ship"],
          ["aircraft", "Aircraft"],
          ["submarine", "Submarine"],
          ["vehicle", "Vehicle"],
        ],
        start.wreckType,
      )}</select></label>
    <label class="field"><span>Year sunk</span>
      <input type="text" name="wreckYear" value="${esc(start.wreckYear)}" placeholder="1957"></label>
    <label class="field"><span>Wikipedia or Wikidata</span>
      <input type="text" name="wiki" value="${esc(start.wiki)}" placeholder="en:SS Yongala, a Wikipedia URL, or Q123"></label>
  </div>
  <div class="kind-only" data-kinds="cave">
    <label class="field"><span>Which</span>
      <select name="cave">${options(
        [
          ["", ""],
          ["cave", "Cave (beyond daylight)"],
          ["cavern", "Cavern (within daylight)"],
          ["cenote", "Cenote"],
          ["sinkhole", "Other sinkhole"],
          ["mine", "Mine tunnels (overhead)"],
        ],
        start.cave,
      )}</select></label>
  </div>
  <div class="kind-only" data-kinds="cave spring lake">
    <label class="field"><span>Access</span>
      <select name="access">${options(
        [
          ["", ""],
          ["yes", "Open to all"],
          ["permit", "Permit needed"],
          ["customers", "Customers or guided only"],
          ["private", "Private"],
        ],
        start.access,
      )}</select></label>
    <label class="field"><span>Entry fee</span>
      <select name="fee">${options(
        [
          ["", ""],
          ["yes", "Yes"],
          ["no", "No"],
        ],
        start.fee,
      )}</select></label>
    <label class="field"><span>Booking</span>
      <select name="reservation">${options(
        [
          ["", ""],
          ["required", "Must book ahead"],
          ["recommended", "Booking recommended"],
          ["yes", "Can book ahead"],
          ["no", "No booking"],
        ],
        start.reservation,
      )}</select></label>
    <label class="field"><span>Website</span>
      <input type="text" inputmode="url" name="website" value="${esc(start.website)}" placeholder="Where divers find access rules, permits or bookings"></label>
  </div>
  <label class="field"><span>Description</span>
    <textarea name="description" placeholder="Factual: what's there and how to get in. Put access, fees, booking and websites in their own fields above. No adverts or reviews.">${esc(start.description)}</textarea></label>`;
}

export function areaFields(start) {
  return `
  <label class="field"><span>Access</span>
    <select name="access">${options(
      [
        ["", ""],
        ["yes", "Open to all"],
        ["permit", "Permit needed"],
        ["customers", "Customers only"],
        ["private", "Private"],
      ],
      start.access,
    )}</select></label>
  <label class="field"><span>Entry fee</span>
    <select name="fee">${options(
      [
        ["", ""],
        ["yes", "Yes"],
        ["no", "No"],
      ],
      start.fee,
    )}</select></label>
  <label class="field"><span>Booking</span>
    <select name="reservation">${options(
      [
        ["", ""],
        ["required", "Must book ahead"],
        ["recommended", "Booking recommended"],
        ["yes", "Can book ahead"],
        ["no", "No booking"],
      ],
      start.reservation,
    )}</select></label>
  <label class="field"><span>Website</span>
    <input type="text" inputmode="url" name="website" value="${esc(start.website)}" placeholder="Where divers find access rules, permits or bookings"></label>
  <label class="field"><span>Operator</span>
    <input type="text" name="operator" value="${esc(start.operator)}" placeholder="Who runs it, if anyone"></label>
  <label class="field"><span>Elevation of the water surface, metres above sea level</span>
    <input type="text" name="ele" inputmode="decimal" value="${esc(start.ele)}" placeholder="For lakes at altitude"></label>`;
}

export function readOnlyTable(tags, allowlist) {
  const rows = Object.keys(tags)
    .sort()
    .map(
      (
        key,
      ) => `<tr class="${isEditable(key, allowlist) ? "same" : "same locked"}">
    <td>${esc(key)}</td><td>${esc(tags[key])}</td></tr>`,
    )
    .join("");
  return `<table class="tags"><tbody>${rows}</tbody></table>`;
}

export function collectAnswers(form, scope, start) {
  const root = form.querySelector(`[data-scope="${scope}"]`);
  const field = (name) => root.querySelector(`[name="${name}"]`);
  const visible = (element) =>
    element && !element.closest(".kind-only[hidden]");
  const value = (name) =>
    visible(field(name)) ? field(name).value : start[name];
  const checked = (name) =>
    [...root.querySelectorAll(`input[name="${name}"]:checked`)].map(
      (input) => input.value,
    );
  if (scope === "area") {
    return {
      ...start,
      access: value("access"),
      fee: value("fee"),
      reservation: value("reservation"),
      website: value("website"),
      operator: value("operator"),
      ele: value("ele"),
    };
  }
  const names = Object.fromEntries(
    Object.keys(start.names).map((lang) => [lang, ""]),
  );
  for (const row of root.querySelectorAll(".name-row")) {
    const lang = row.querySelector(".lang").value.trim().toLowerCase();
    const name = row.querySelector(".value").value.trim();
    if (lang) names[lang] = name;
  }
  const level = root.querySelector("input[name=level]:checked")?.value || "";
  return {
    ...start,
    kind: value("kind"),
    level,
    name: value("name"),
    names,
    entry: checked("entry"),
    maxdepth: value("maxdepth"),
    bottom: checked("bottom"),
    description: value("description"),
    wreckType: value("wreckType"),
    wreckYear: value("wreckYear"),
    wiki: value("wiki"),
    cave: value("cave"),
    access: value("access"),
    fee: value("fee"),
    reservation: value("reservation"),
    website: value("website"),
  };
}

export function validNewPoint(answers) {
  if (!answers.name?.trim()) throw new Error("A new dive site needs a name.");
  if (!answers.level)
    throw new Error(
      "Say where the pin is: where divers go in, on the thing they visit, or both.",
    );
  for (const lang of Object.keys(answers.names || {})) {
    if (!/^[a-z]{2,3}(-[A-Za-z]+)*$/.test(lang)) {
      throw new Error(
        `"${lang}" isn't a language code. Use two or three letters, such as de or fr.`,
      );
    }
  }
}
