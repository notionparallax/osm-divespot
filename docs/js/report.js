// SPDX-License-Identifier: GPL-2.0
// AI-generated (Claude)
// A link to the Google Form for reporting a dive site that's wrong, with the
// site's id, name and position filled in. Reports go to a spreadsheet that
// the project checks, rather than straight to OpenStreetMap's mappers.

export const REPORT_FORM =
  "https://docs.google.com/forms/d/e/1FAIpQLSfY7TC6aJJsQDy-hxGBe0KkbUb8m36svjp1L8l83uFj4MZbzQ/viewform";

// The form's question ids, from its pre-filled link.
const FIELDS = {
  id: "entry.1056191823",
  name: "entry.1430394180",
  position: "entry.1171840466",
};

// Return the form's address with this site filled in.
export function reportUrl({ id, name, lat, lon }) {
  const params = new URLSearchParams({ usp: "pp_url" });
  params.set(FIELDS.id, id);
  if (name) params.set(FIELDS.name, name);
  params.set(FIELDS.position, `${lat.toFixed(6)}, ${lon.toFixed(6)}`);
  return `${REPORT_FORM}?${params}`;
}
