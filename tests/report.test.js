// SPDX-License-Identifier: GPL-2.0
// AI-generated (Claude)
import { test } from "node:test";
import assert from "node:assert/strict";
import { REPORT_FORM, reportUrl } from "../docs/js/report.js";

test("the report link fills in the site's id, name and position", () => {
  const url = new URL(
    reportUrl({
      id: "dive-sites.net/2175942",
      name: "El Mina & co",
      lat: 27.2267,
      lon: 33.85,
    }),
  );
  assert.equal(`${url.origin}${url.pathname}`, REPORT_FORM);
  assert.equal(url.searchParams.get("usp"), "pp_url");
  assert.equal(
    url.searchParams.get("entry.1056191823"),
    "dive-sites.net/2175942",
  );
  assert.equal(url.searchParams.get("entry.1430394180"), "El Mina & co");
  assert.equal(
    url.searchParams.get("entry.1171840466"),
    "27.226700, 33.850000",
  );
});

test("a site with no name leaves the name blank", () => {
  const url = new URL(reportUrl({ id: "node/1", name: "", lat: 0, lon: 0 }));
  assert.equal(url.searchParams.has("entry.1430394180"), false);
});
