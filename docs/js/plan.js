// SPDX-License-Identifier: GPL-2.0

import { isDiveSite } from "./discover.js";
import {
  answersFromTags,
  buildPointTags,
  checkChange,
  migrateTags,
  touchedAnswers,
} from "./tags.js";
import { displayName } from "./ui.js";

export function buildChangePlan({
  mode,
  pin,
  target,
  start,
  around,
  pointAnswers,
  confirmed = false,
  date,
  moved = false,
  allowlist,
}) {
  const create = [];
  const modify = [];
  const aroundTags = around || [];
  let comment;

  if (mode === "new") {
    const answers = touchedAnswers(answersFromTags({}), pointAnswers);
    create.push({
      id: -1,
      lat: pin.lat,
      lon: pin.lon,
      before: {},
      tags: buildPointTags({}, answers, {
        isNew: true,
        around: aroundTags,
        confirmed: true,
        date,
      }),
    });
    const name = pointAnswers.name.trim();
    const what =
      pointAnswers.level === "attraction"
        ? "dive attraction"
        : pointAnswers.level === "access_point"
          ? "dive access point"
          : "dive site";
    comment = name ? `Add ${what} ${name}` : `Add ${what}`;
  } else if (mode === "existing") {
    const answers = touchedAnswers(start.point, pointAnswers);
    const becoming = !isDiveSite(target.tags);
    const nodeMoved = moved && target.type === "node";
    if (becoming) {
      answers.kind = pointAnswers.kind;
      answers.level = pointAnswers.level;
    }
    const tags = buildPointTags(target.tags, answers, {
      confirmed,
      date: confirmed ? date : undefined,
      addSport: becoming,
      around: aroundTags,
      isNode: target.type === "node",
    });
    // Bringing old tags up to date doesn't count as a change on its own.
    if (
      !nodeMoved &&
      JSON.stringify(tags) === JSON.stringify(migrateTags(target.tags))
    ) {
      throw new Error(
        "Nothing has changed. Tick the box to confirm the site, or correct a field.",
      );
    }
    modify.push({
      ...target,
      lat: nodeMoved ? pin.lat : target.lat,
      lon: nodeMoved ? pin.lon : target.lon,
      before: target.tags,
      tags,
    });
    comment = becoming
      ? `Add dive details to ${displayName(tags)}`
      : `${confirmed && !Object.keys(answers).length ? "Confirm" : "Update"} dive site ${displayName(tags)}`;
  } else {
    throw new Error(`Unknown change mode "${mode}"`);
  }

  for (const element of [...create, ...modify]) {
    checkChange(element.before, element.tags, allowlist);
  }
  const warnings = [];
  const addsNatural = (element) =>
    element.tags.natural !== undefined &&
    element.tags.natural !== element.before.natural;
  if (around === null && [...create, ...modify].some(addsNatural)) {
    warnings.push(
      "The full search didn't run, so the page couldn't check for a mapped lake or sinkhole around the pin. " +
        "If one is there, it already maps this feature: review the map before adding a separate physical feature.",
    );
  }
  return { create, modify, comment, warnings };
}
