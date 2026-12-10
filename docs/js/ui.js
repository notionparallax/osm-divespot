// SPDX-License-Identifier: GPL-2.0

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

export const displayName = (tags) =>
  tags.name || tags["name:en"] || "(no name)";
