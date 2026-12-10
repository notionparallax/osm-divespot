// SPDX-License-Identifier: GPL-2.0

import { featureKind, isDiveSite } from "./discover.js";
import { FEATURE_LABELS } from "./forms.js";
import {
  answersFromTags,
  buildAreaTags,
  buildPointTags,
  checkChange,
  touchedAnswers,
} from "./tags.js";
import { displayName } from "./ui.js";

export function buildChangePlan({
  mode,
  pin,
  target,
  area,
  start,
  around,
  pointAnswers,
  areaAnswers,
  confirmed = false,
  date,
  moved = false,
  addEntry = false,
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
    comment = `Add dive site ${pointAnswers.name.trim()}`;
  } else if (mode === "existing") {
    const answers = touchedAnswers(start.point, pointAnswers);
    const becoming = !isDiveSite(target.tags);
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
    if (!moved && JSON.stringify(tags) === JSON.stringify(target.tags)) {
      throw new Error(
        "Nothing has changed. Tick the box to confirm the site, or correct a field.",
      );
    }
    modify.push({
      ...target,
      lat: moved ? pin.lat : target.lat,
      lon: moved ? pin.lon : target.lon,
      before: target.tags,
      tags,
    });
    comment = becoming
      ? `Add dive details to ${displayName(tags)}`
      : `${confirmed && !Object.keys(answers).length ? "Confirm" : "Update"} dive site ${displayName(tags)}`;
  } else {
    const answers = touchedAnswers(start.area, areaAnswers);
    modify.push({
      ...area,
      before: area.tags,
      tags: buildAreaTags(area.tags, answers),
    });
    const label = FEATURE_LABELS[featureKind(area.tags)] || "area";
    comment = `Mark ${area.tags.name || `${label.toLowerCase()} ${area.type}/${area.id}`} as a dive area`;
    if (addEntry) {
      const entryAnswers = touchedAnswers(start.point, pointAnswers);
      create.push({
        id: -1,
        lat: pin.lat,
        lon: pin.lon,
        before: {},
        tags: buildPointTags({}, entryAnswers, {
          isNew: true,
          around: [...aroundTags, area.tags],
          confirmed: true,
          date,
        }),
      });
      comment += ` and add entry point ${pointAnswers.name.trim()}`;
    }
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
        "If one is there, it already maps this feature: go back and mark that area as a dive area instead.",
    );
  }
  return { create, modify, comment, warnings };
}
