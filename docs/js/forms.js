// SPDX-License-Identifier: GPL-2.0

import {
  BOTTOM_CHOICES,
  BOTTOM_LABELS,
  ENTRY_LABELS,
  GROWTH_LABELS,
  KINDS,
  WATERBODIES,
  isEditable,
} from "./tags.js";
import { escapeHtml as esc, tip } from "./ui.js";

export const FEATURE_LABELS = {
  lake: "Lake or water",
  beach: "Beach",
  reef: "Reef",
  cave: "Cave entrance",
  sinkhole: "Sinkhole or cenote",
  spring: "Spring",
  entry: "Water access point",
  pier: "Pier",
  slipway: "Slipway or boat ramp",
  pool: "Pool or swimming area",
  area: "Area tagged for diving",
};

// AI-generated (Claude): `help` adds a (?) tip after the label; `levels`
// shows the option only for those values of the "What is this pin?" question.
const radio = (name, value, label, checked, { help = "", levels = "" } = {}) =>
  `<label${levels ? ` class="level-only" data-levels="${levels}"` : ""}><input type="radio" name="${name}" value="${esc(value)}"${checked ? " checked" : ""}> ${esc(label)}${help ? ` ${tip(help)}` : ""}</label>`;
const check = (
  name,
  value,
  label,
  checked,
  { levels = "", fixed = false } = {},
) =>
  `<label${levels ? ` class="level-only" data-levels="${levels}"` : ""}><input type="checkbox" name="${name}" value="${esc(value)}"${checked ? " checked" : ""}${fixed ? " disabled" : ""}> ${esc(label)}</label>`;
const heading = (label, help) => `${esc(label)}${help ? ` ${tip(help)}` : ""}`;

// The tips' wording, kept together so it reads as one voice.
const HELP = {
  site: "Whatever the name in your logbook belongs to, with the pin on it. If you'd log the wreck, that's the wreck, even if you swim out to it. If you'd log the bay or the entry, that's where you get in.",
  attraction:
    "Something you see on a dive that you'd log under another name, such as a sculpture or a sunken plane in a quarry. Put the pin on it. Numbered markers on an underwater trail aren't this: add those in a full OpenStreetMap editor such as iD.",
  access:
    "Steps, a ladder or a beach that divers use to get in or out, but wouldn't log as the site, such as the beach you swim out to a wreck from. Only needed when it isn't already a dive site's pin. It needs no name: use the description to say what it's for.",
  name: "The name divers use locally. A dive site needs one; for the others it's optional.",
  entry:
    "Tick every way divers reach the site. If the site is where they get in, put the pin at the water's edge, or where the steps or ladder meet the water. Steps and ladders are tags that other apps read too.",
  offshore:
    "Tick this if divers swim out to the site, so the pin isn't where they get in. A wreck, or a site boats go to, is treated this way already. Add the place where they get in as its own pin, with any steps or ladder, if it isn't mapped yet.",
  exit: "Most places work both ways. In only: you can't get out there, such as jumping in off rocks. Out only: you can only get out there. If it depends on the time of day or the season, save this first, then add a scuba_diving:entry:conditional or scuba_diving:exit:conditional tag in a full OpenStreetMap editor such as iD.",
  kind: "Reef or wall: natural, including swim-throughs and gullies. Wreck: a sunken ship, plane or vehicle, whether it sank or was sunk for divers. Artificial reef: structures put on the bottom to make a reef. Cave: anything with an overhead. Other: anything else, such as a sculpture.",
  water:
    "Freshwater needs less lead, and quarries, sinkholes, springs and underground water need different planning. Leave it as sea for the ocean, including sea caves. Underground is for a cave or flooded mine reached from land, with no spring, sinkhole or lake.",
  bottom:
    "What the seabed is made of. These are the words nautical charts use, so chart apps can read them too.",
  growth:
    "What grows on the bottom. Nautical charts map seagrass, kelp and weed separately from the seabed itself.",
  wiki: "The wreck's Wikipedia article or Wikidata item. OpenStreetMap keeps background links to these two.",
};
// A value already in OpenStreetMap that isn't one of ours is offered as it is,
// or saving anything else would quietly remove it.
const options = (pairs, selected) =>
  (pairs.some(([value]) => value === selected)
    ? pairs
    : [...pairs, [selected, selected]]
  )
    .map(
      ([value, label]) =>
        `<option value="${esc(value)}"${value === selected ? " selected" : ""}>${esc(label)}</option>`,
    )
    .join("");

export function nameRow(lang = "", name = "") {
  return `<div class="name-row"><input class="lang" type="text" maxlength="12" placeholder="de" value="${esc(lang)}" aria-label="Language code">
    <input class="value" type="text" value="${esc(name)}" aria-label="Name in that language"></div>`;
}

/**
 * The form for one dive point. Which fields show depends on the answer to
 * "What is this pin?" (.level-only) and on what divers dive (.kind-only);
 * app.js keeps them in step. `insideWater`: the pin is inside a mapped lake
 * or other water, so a blank answer doesn't mean the sea.
 */
export function pointFields(start, { insideWater = false } = {}) {
  const names = Object.entries(start.names)
    .map(([lang, name]) => nameRow(lang, name))
    .join("");
  const filled = (...keys) => keys.some((k) => start[k]);
  const bottomChoices = Object.keys(BOTTOM_CHOICES)
    .map((choice) =>
      check(
        "bottom",
        choice,
        BOTTOM_LABELS[choice],
        start.bottom.includes(choice),
      ),
    )
    .join("");
  const growthChoices = Object.keys(GROWTH_LABELS)
    .map((choice) =>
      check(
        "growth",
        choice,
        GROWTH_LABELS[choice],
        start.growth.includes(choice),
      ),
    )
    .join("");
  const charted = (what) =>
    `<p class="hint">This point is a charted ${what}, so it can only be changed in a full OpenStreetMap editor.</p>`;
  return `
  <fieldset class="field"><legend>What is this pin?</legend><div class="choices stacked">
    ${radio("level", "yes", "A dive site", start.level === "yes", { help: HELP.site })}
    ${radio("level", "attraction", "Something to see on a dive", start.level === "attraction", { help: HELP.attraction })}
    ${radio("level", "access_point", "A way in or out that isn't the site itself", start.level === "access_point", { help: HELP.access })}
  </div></fieldset>
  <label class="field"><span>${heading("Name", HELP.name)}</span>
    <input type="text" name="name" value="${esc(start.name)}" placeholder="The name divers use locally"></label>
  <details class="field"${Object.keys(start.names).length ? " open" : ""}><summary>Names in other languages</summary>
    <div id="name-rows">${names}</div>
    <button type="button" class="link" id="add-name">Add a name in another language</button></details>
  <div class="level-only" data-levels="yes access_point">
    <fieldset class="field"><legend>${heading("How do divers get in?", HELP.entry)}</legend><div class="choices">
      ${Object.entries(ENTRY_LABELS)
        .map(([value, label]) =>
          check("entry", value, label, start.entry.includes(value), {
            levels: value === "boat" ? "yes" : "",
            fixed: start.mappedEntry.includes(value),
          }),
        )
        .join("")}
    </div>${start.mappedEntry.length ? '<p class="hint">Greyed-out ones are already on the map as general tags, so they can only be removed in a full OpenStreetMap editor.</p>' : ""}</fieldset>
    <div class="field level-only" data-levels="yes"><label><input type="checkbox" name="offshore"${start.offshore ? " checked" : ""}> The pin is out in the water, and divers swim to it ${tip(HELP.offshore)}</label></div>
    <fieldset class="field"><legend>${heading("Which way?", HELP.exit)}</legend><div class="choices">
      ${radio("exit", "", "In and out", start.exit === "")}
      ${radio("exit", "no", "In only", start.exit === "no")}
      ${radio("exit", "only", "Out only", start.exit === "only", start.exit === "only" ? {} : { levels: "access_point" })}
    </div></fieldset>
  </div>
  <div class="level-only" data-levels="yes attraction">
    <label class="field"><span>${heading("What do you dive?", HELP.kind)}</span>
      <select name="kind">${options(Object.entries(KINDS), start.kind)}</select></label>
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
    <details class="field kind-only" data-kinds="wreck"${filled("wreckType", "wreckYear", "wiki") ? " open" : ""}><summary>About the wreck</summary>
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
      <label class="field"><span>${heading("Wikipedia or Wikidata", HELP.wiki)}</span>
        <input type="text" name="wiki" value="${esc(start.wiki)}" placeholder="en:SS Yongala, a Wikipedia URL, or Q123"></label>
    </details>
  </div>
  <label class="field level-only" data-levels="yes access_point"><span>${heading("What kind of water?", HELP.water)}</span>
    <select name="waterbody">${options(
      Object.entries({
        ...WATERBODIES,
        ...(insideWater ? { "": "Not recorded" } : {}),
      }),
      start.waterbody,
    )}</select></label>
  <div class="level-only" data-levels="yes attraction">
    <label class="field"><span>Maximum depth, metres</span>
      <input type="text" name="maxdepth" inputmode="decimal" value="${esc(start.maxdepth)}" placeholder="18 or 45.5"></label>
    <fieldset class="field"><legend>${heading("Bottom", HELP.bottom)}</legend>${
      start.chart === "seabed_area"
        ? charted("seabed area")
        : `<div class="choices">${bottomChoices}</div>`
    }</fieldset>
    <fieldset class="field"><legend>${heading("Growing on the bottom", HELP.growth)}</legend>${
      ["seagrass", "weed"].includes(start.chart)
        ? charted(
            start.chart === "weed" ? "weed or kelp patch" : "seagrass meadow",
          )
        : `<div class="choices">${growthChoices}</div>`
    }</fieldset>
  </div>
  <details class="field"${filled("access", "fee", "reservation", "website") ? " open" : ""}><summary>Access and bookings</summary>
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
  </details>
  <label class="field"><span>Description</span>
    <textarea name="description" placeholder="Factual: what's there and how to get in. Put access, fees, booking and websites in their own fields above. No adverts or reviews.">${esc(start.description)}</textarea></label>`;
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

export function collectAnswers(form, start) {
  const root = form.querySelector('[data-scope="point"]');
  const field = (name) => root.querySelector(`[name="${name}"]`);
  // A field hidden by the answers above keeps its starting value, so
  // switching a choice back and forth never removes a tag by accident.
  const visible = (element) =>
    element && !element.closest(".kind-only[hidden], .level-only[hidden]");
  const value = (name) =>
    visible(field(name)) ? field(name).value : start[name];
  const checked = (name) => {
    const inputs = [...root.querySelectorAll(`input[name="${name}"]`)];
    if (!inputs.some(visible)) return start[name];
    return inputs
      .filter((input) =>
        visible(input) ? input.checked : start[name].includes(input.value),
      )
      .map((input) => input.value);
  };
  const chosen = (name) => {
    const input = root.querySelector(`input[name="${name}"]:checked`);
    return visible(input) ? input.value : start[name];
  };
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
    offshore: visible(field("offshore"))
      ? field("offshore").checked
      : start.offshore,
    exit: chosen("exit"),
    waterbody: value("waterbody"),
    maxdepth: value("maxdepth"),
    bottom: checked("bottom"),
    growth: checked("growth"),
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

export const LEVEL_MISSING =
  "Say what the pin is: a dive site, something to see on a dive, or a way in or out.";

/** A new point needs a level, and a dive site needs a name; attractions and ways in may go without. */
export function validNewPoint(answers) {
  if (!answers.level) throw new Error(LEVEL_MISSING);
  if (answers.level === "yes" && !answers.name?.trim())
    throw new Error("A new dive site needs a name.");
  for (const lang of Object.keys(answers.names || {})) {
    if (!/^[a-z]{2,3}(-[A-Za-z]+)*$/.test(lang)) {
      throw new Error(
        `"${lang}" isn't a language code. Use two or three letters, such as de or fr.`,
      );
    }
  }
}
