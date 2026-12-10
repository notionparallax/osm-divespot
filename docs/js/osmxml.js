// SPDX-License-Identifier: GPL-2.0
// AI-generated (Claude)
// Builds the XML documents the OpenStreetMap API 0.6 needs for writing:
// a changeset and an osmChange upload.

/** Escape text for use inside a double-quoted XML attribute. */
export function escapeXml(text) {
  return String(text)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;")
    .replace(/\r?\n/g, "&#10;");
}

function tagLines(tags, indent) {
  return Object.keys(tags)
    .sort()
    .map((k) => `${indent}<tag k="${escapeXml(k)}" v="${escapeXml(tags[k])}"/>`)
    .join("\n");
}

/** The body for PUT /api/0.6/changeset/create. */
export function changesetXml(tags) {
  return `<osm>\n  <changeset>\n${tagLines(tags, "    ")}\n  </changeset>\n</osm>\n`;
}

function elementXml(e, changesetId, withVersion) {
  const version = withVersion ? ` version="${e.version}"` : "";
  const head = `id="${e.id}" changeset="${changesetId}"${version}`;
  const tags = tagLines(e.tags, "      ");
  if (e.type === "node") {
    return `    <node ${head} lat="${e.lat.toFixed(7)}" lon="${e.lon.toFixed(7)}">\n${tags}\n    </node>`;
  }
  if (e.type === "way") {
    const nds = e.nodes.map((ref) => `      <nd ref="${ref}"/>`).join("\n");
    return `    <way ${head}>\n${nds}\n${tags}\n    </way>`;
  }
  if (e.type === "relation") {
    const members = e.members
      .map(
        (m) =>
          `      <member type="${m.type}" ref="${m.ref}" role="${escapeXml(m.role)}"/>`,
      )
      .join("\n");
    return `    <relation ${head}>\n${members}\n${tags}\n    </relation>`;
  }
  throw new Error(`Unknown element type ${e.type}`);
}

/**
 * The body for POST /api/0.6/changeset/{id}/upload. `create` holds new nodes
 * with negative ids; `modify` holds existing elements exactly as fetched from
 * the API (version, nodes or members included), with their new tags.
 */
export function osmChangeXml(changesetId, { create = [], modify = [] }) {
  const parts = ['<osmChange version="0.6" generator="OSM-divespot">'];
  if (create.length) {
    parts.push(
      "  <create>",
      ...create.map((e) =>
        elementXml({ type: "node", ...e }, changesetId, false),
      ),
      "  </create>",
    );
  }
  if (modify.length) {
    parts.push(
      "  <modify>",
      ...modify.map((e) => elementXml(e, changesetId, true)),
      "  </modify>",
    );
  }
  parts.push("</osmChange>");
  return parts.join("\n") + "\n";
}
