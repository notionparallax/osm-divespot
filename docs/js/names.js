// SPDX-License-Identifier: GPL-2.0
// AI-generated (Claude)
// A site's name in a form the diver can read. When `name` is in a script
// the diver doesn't use, such as Japanese for an English or Spanish reader,
// the page shows a second name after it: first one in the diver's own
// language, then any other name in the diver's script. Only for showing;
// the form still edits `name` itself.

// Scripts that ISO 15924 lists as mixtures, as the Unicode scripts in them.
const MIXED = {
  Jpan: ["Hani", "Hira", "Kana"],
  Kore: ["Hang", "Hani"],
  Hans: ["Hani"],
  Hant: ["Hani"],
  Hanb: ["Hani", "Bopo"],
};

const patterns = new Map();
function scriptPattern(script) {
  if (!patterns.has(script)) {
    let pattern = null;
    try {
      pattern = new RegExp(`\\p{Script=${script}}`, "u");
    } catch {
      /* a script this browser doesn't know */
    }
    patterns.set(script, pattern);
  }
  return patterns.get(script);
}

/** The Unicode scripts a language is written in, such as ["Latn"] for "es". */
export function scriptsOf(language) {
  let script;
  try {
    script = new Intl.Locale(language).maximize().script;
  } catch {
    return [];
  }
  return script ? MIXED[script] || [script] : [];
}

/** Whether most of the letters in text are in one of these scripts. */
export function inScripts(text, scripts) {
  const letters = String(text).match(/\p{L}/gu) || [];
  if (!letters.length) return true;
  const known = scripts.map(scriptPattern).filter(Boolean);
  if (!known.length) return true;
  const matching = letters.filter((c) => known.some((p) => p.test(c)));
  return matching.length * 2 > letters.length;
}

// A name in a language, such as name:en, name:pt-BR or name:ja-Latn, but
// not name:etymology or name:pronunciation.
const LANGUAGE_NAME = /^name:[a-z]{2,3}(-[A-Za-z0-9]+)*$/;

function browserLanguages() {
  const nav = globalThis.navigator;
  return nav?.languages?.length ? nav.languages : [nav?.language || "en"];
}

/**
 * The name to show after `name`, or "" when `name` is already in the
 * diver's script or nothing better is mapped.
 */
export function translatedName(tags, languages = browserLanguages()) {
  const name = tags.name;
  if (!name) return "";
  const scripts = [...new Set(languages.flatMap(scriptsOf))];
  if (inScripts(name, scripts)) return "";
  const usable = (value) => value && value.trim() && value !== name;

  // A name in one of the diver's languages, the most preferred first.
  for (const language of languages) {
    const base = language.split("-")[0];
    for (const key of [`name:${language}`, `name:${base}`]) {
      if (usable(tags[key])) return tags[key];
    }
  }

  // Otherwise any name in the diver's script. A spelling of the local name
  // in that script, such as name:ja-Latn, comes first, then int_name, then
  // the rest in order of their keys. No language is preferred over another.
  const keys = Object.keys(tags)
    .filter((k) => LANGUAGE_NAME.test(k))
    .sort();
  const spelling = keys.filter((k) => scripts.some((s) => k.endsWith(`-${s}`)));
  const ordered = [
    ...spelling,
    "int_name",
    ...keys.filter((k) => !spelling.includes(k)),
  ];
  for (const key of ordered) {
    if (usable(tags[key]) && inScripts(tags[key], scripts)) return tags[key];
  }
  return "";
}

/** `name`, followed by a name the diver can read when it's in another script. */
export function readableName(name, tags, languages) {
  const other = translatedName(tags, languages);
  return other && name === tags.name ? `${name} (${other})` : name;
}
