// SPDX-License-Identifier: GPL-2.0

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
