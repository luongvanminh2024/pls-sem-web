// Checks that vi.json and en.json have exactly the same keys, no empty values,
// and the same {placeholders} for each key (CLAUDE.md rule 1).
// Usage: node packages/i18n/scripts/check-keys.mjs   (exit code 1 on any problem)
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const dir = join(dirname(fileURLToPath(import.meta.url)), "..");
const LANGS = ["vi", "en"];

/** Load one language file; report a JSON syntax error clearly. */
function load(lang) {
  const file = join(dir, `${lang}.json`);
  try {
    return JSON.parse(readFileSync(file, "utf8"));
  } catch (err) {
    console.error(`[i18n] ${lang}.json is not valid JSON: ${err.message}`);
    process.exit(1);
  }
}

/** Sorted, de-duplicated placeholder names such as ["n", "name"]. */
const placeholders = (s) =>
  [...new Set([...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]))].sort();

const files = Object.fromEntries(LANGS.map((l) => [l, load(l)]));
const problems = [];

for (const lang of LANGS) {
  for (const other of LANGS.filter((l) => l !== lang)) {
    for (const key of Object.keys(files[lang])) {
      if (!(key in files[other]))
        problems.push(`missing in ${other}.json: "${key}"`);
    }
  }
  for (const [key, value] of Object.entries(files[lang])) {
    if (typeof value !== "string" || value.trim() === "") {
      problems.push(`empty or non-text value in ${lang}.json: "${key}"`);
    }
  }
}

for (const key of Object.keys(files.vi)) {
  const en = files.en[key];
  if (typeof en !== "string" || typeof files.vi[key] !== "string") continue;
  const a = placeholders(files.vi[key]).join(",");
  const b = placeholders(en).join(",");
  if (a !== b)
    problems.push(`placeholders differ for "${key}": vi {${a}} vs en {${b}}`);
}

if (problems.length > 0) {
  console.error(`[i18n] ${problems.length} problem(s):`);
  for (const p of problems) console.error(`  - ${p}`);
  process.exit(1);
}
console.log(
  `[i18n] OK: ${Object.keys(files.vi).length} keys in ${LANGS.join(", ")}`,
);
