// SPDX-License-Identifier: GPL-2.0

import { readableName } from "./names.js";
import { misplacedName } from "./sitestyle.js";

export const byId = (id) => document.getElementById(id);

export const escapeHtml = (text) =>
  String(text ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );

export function show(stepId) {
  for (const section of document.querySelectorAll("#panel > section")) {
    section.hidden = section.id !== stepId;
  }
  byId("panel").scrollTop = 0;
}

// AI-generated (Claude): a (?) that explains an option. It opens on hover,
// and on a click or tap (see setupTips), since touch screens have no hover.
export const tip = (text) =>
  `<span class="tip"><button type="button" class="tip-button" aria-label="What does this mean?" aria-expanded="false">?</button><span class="tip-text" role="tooltip">${escapeHtml(text)}</span></span>`;

/** Open and close tips on click or tap; one open at a time, closed by a click elsewhere or Escape. */
export function setupTips(root = document) {
  const closeAll = (except) => {
    for (const open of root.querySelectorAll(".tip.open")) {
      if (open === except) continue;
      open.classList.remove("open");
      open.querySelector(".tip-button").setAttribute("aria-expanded", "false");
    }
  };
  root.addEventListener("click", (e) => {
    const button = e.target.closest?.(".tip-button");
    if (!button) return closeAll();
    // Inside a label, the click mustn't also tick the option.
    e.preventDefault();
    const tipElement = button.closest(".tip");
    closeAll(tipElement);
    const open = tipElement.classList.toggle("open");
    button.setAttribute("aria-expanded", String(open));
  });
  root.addEventListener("keydown", (e) => {
    if (e.key === "Escape") closeAll();
  });
}

let toastTimer;
export function toast(message) {
  const element = byId("toast");
  element.textContent = message;
  element.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    element.hidden = true;
  }, 4000);
}

// AI-generated (Claude): falls back to a trail marker's number, then to a
// name left in scuba_diving:divespot by an old edit.
export const displayName = (tags) =>
  tags.name ||
  tags["name:en"] ||
  tags.ref ||
  misplacedName(tags) ||
  "(no name)";

// AI-generated (Claude): the name to show in lists, tooltips and popups,
// with a name the diver can read after it when it's in another script.
export const shownName = (tags, fallback = displayName(tags)) =>
  readableName(fallback, tags);
