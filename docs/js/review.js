// SPDX-License-Identifier: GPL-2.0

import { HASHTAG, SERVERS } from "./config.js";
import { diffTags, isEditable } from "./tags.js";
import { formatCoords } from "./coords.js";
import { osmChangeXml } from "./osmxml.js";
import { byId as $, escapeHtml as esc, show } from "./ui.js";
import * as osm from "./osm.js";

/** Copy a new point's id, e.g. "node/123", and say so on the button. */
async function copyRef(button) {
  const ref = button.dataset.ref;
  try {
    await navigator.clipboard.writeText(ref);
    button.textContent = `Copied ${ref}`;
  } catch {
    // No clipboard access (e.g. not https): leave the id selected to copy by hand.
    button.textContent = ref;
    const range = document.createRange();
    range.selectNodeContents(button);
    getSelection().removeAllRanges();
    getSelection().addRange(range);
  }
}

export function createReviewController(state) {
  let saving = false;

  function diffTable(before, after) {
    const rows = diffTags(before, after)
      .map(
        (row) =>
          `<tr class="${row.change}${isEditable(row.key, state.allowlist) ? "" : " locked"}">
    <td>${esc(row.key)}</td><td>${esc(row.before ?? "")}</td><td>${esc(row.after ?? "")}</td></tr>`,
      )
      .join("");
    return `<table class="tags"><thead><tr><th>Tag</th><th>Before</th><th>After</th></tr></thead><tbody>${rows}</tbody></table>`;
  }

  function syncSave() {
    $("save").disabled = saving || !$("seen-it").checked;
    $("save").title = $("seen-it").checked
      ? ""
      : "Tick the box to say you've dived here, or leave a note instead";
  }

  function render() {
    const { create, modify, comment, warnings } = state.plan;
    const parts = warnings.map(
      (warning) => `<p class="warning">${esc(warning)}</p>`,
    );
    for (const element of modify) {
      const where =
        element.type === "node" &&
        (element.lat !== state.target?.lat ||
          element.lon !== state.target?.lon) &&
        state.mode === "existing"
          ? ` (moved to ${formatCoords(element.lat, element.lon)})`
          : "";
      parts.push(
        `<h3>Change ${esc(`${element.type}/${element.id}`)}${esc(where)}</h3>${diffTable(element.before, element.tags)}`,
      );
    }
    for (const element of create)
      parts.push(
        `<h3>New point at ${esc(formatCoords(element.lat, element.lon))}</h3>${diffTable({}, element.tags)}`,
      );
    $("review-tables").innerHTML =
      (state.server === "live"
        ? "<p><strong>This saves to the live OpenStreetMap.</strong> Everyone will see the change.</p>"
        : "<p>This saves to the development server, as a test. The real map won't change.</p>") +
      parts.join("");
    $("cs-comment").value = comment;
    $("review-error").textContent = "";
    $("review-status").textContent = "";
    $("save").textContent = osm.savedToken(state.server)
      ? "Save"
      : "Log in and save";
    const attested = state.mode === "existing" && $("confirmed").checked;
    $("seen-it-field").hidden = attested;
    $("seen-it").checked = attested;
    syncSave();
    show("step-review");
  }

  $("seen-it").onchange = syncSave;
  $("save").onclick = async () => {
    if (saving || !$("seen-it").checked) return;
    const button = $("save");
    $("review-error").textContent = "";
    let token = osm.savedToken(state.server);
    if (!token) {
      $("review-status").textContent =
        "Log in to OpenStreetMap in the popup window. If you closed it, click the button again.";
      try {
        token = await osm.login(state.server);
      } catch (err) {
        if (err.superseded) return;
        $("review-status").textContent = "";
        $("review-error").textContent = err.message;
        return;
      }
      $("review-status").textContent = "";
    }
    saving = true;
    button.disabled = true;
    try {
      try {
        $("who").textContent =
          `Logged in as ${await osm.whoAmI(state.server, token)}`;
      } catch (err) {
        if (err.status === 401) {
          osm.logout(state.server);
          throw new Error(
            "Your login has expired. Click the button again to log in.",
          );
        }
        throw err;
      }
      button.textContent = "Saving…";
      const { create, modify } = state.plan;
      const result = await osm.saveChangeset(
        state.server,
        token,
        {
          comment: $("cs-comment").value.trim() || "Dive site edit",
          source: "survey",
          hashtags: HASHTAG,
        },
        (id) => osmChangeXml(id, { create, modify }),
      );
      const web = SERVERS[state.server].web;
      // Each new point gets a button that copies its id, for a dive log
      // such as Subsurface to link its own site to it.
      const links = result.created
        .map(
          (created) =>
            `<li><a href="${esc(`${web}/node/${created.id}`)}" target="_blank" rel="noopener">New point node/${esc(created.id)}</a>
            <button type="button" class="copy-ref" data-ref="node/${esc(created.id)}">Copy node/${esc(created.id)}</button></li>`,
        )
        .join("");
      const linkHint = links
        ? '<p class="muted">Logging your dives in Subsurface? Copy the id and paste it into the site\'s Community site field, and your log links to this site straight away.</p>'
        : "";
      const closeWarning = result.closeError
        ? `<p class="warning">The edit was uploaded, but OpenStreetMap could not close the changeset: ${esc(result.closeError.message)}. Do not save it again; close changeset ${esc(result.id)} from OpenStreetMap if it remains open.</p>`
        : "";
      $("done-message").innerHTML =
        `<p>Saved in <a href="${esc(`${web}/changeset/${result.id}`)}" target="_blank" rel="noopener">changeset ${esc(result.id)}</a> on the ${esc(SERVERS[state.server].label)}.</p>
        ${links ? `<ul>${links}</ul>` : ""}
        ${linkHint}
        ${closeWarning}
        ${state.server === "live" ? '<p class="muted">It will appear in the daily extract, and so in Subsurface, within a day.</p>' : '<p class="muted">This was a test edit. Nothing changed in the real map.</p>'}`;
      for (const button of $("done-message").querySelectorAll(".copy-ref"))
        button.addEventListener("click", () => copyRef(button));
      show("step-done");
      state.onSaved?.();
    } catch (err) {
      $("review-error").textContent = err.message;
    } finally {
      saving = false;
      syncSave();
      if (!$("step-review").hidden)
        button.textContent = osm.savedToken(state.server)
          ? "Save"
          : "Log in and save";
    }
  };

  function summaryLines() {
    const lines = [];
    for (const element of [...state.plan.modify, ...state.plan.create]) {
      const changed = diffTags(element.before, element.tags).filter(
        (row) => row.change !== "same",
      );
      lines.push(
        element.id < 0
          ? "New dive site at this spot:"
          : `Changes to ${element.type}/${element.id}:`,
      );
      for (const row of changed)
        lines.push(`  ${row.key}=${row.after ?? "(remove)"}`);
    }
    return lines;
  }

  return { render, summaryLines };
}
