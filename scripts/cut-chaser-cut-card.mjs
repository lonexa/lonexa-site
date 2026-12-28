/**
 * Writes what /cut-chaser/swim-cut-card/ loads from assets/cut-chaser/domain/:
 *
 *   age.js, events.js, cuts.js, standards.js   the app's own src/domain files, types stripped
 *   standards.data.js                          the 482 rows of data/cut-chaser/standards-citations.csv,
 *                                              in the shape of the app's standards.data.ts
 *
 *   node scripts/cut-chaser-cut-card.mjs
 *
 * time.js is written by scripts/cut-chaser-converter.mjs. The page is
 * hand-written; its code is assets/cut-chaser/swim-cut-card.js.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import { fileURLToPath } from 'node:url';

import { CSV_TEXT, LEVELS, parseCsv } from './cut-chaser-times.mjs';
import { parseTime } from './cut-chaser/time.ts';

const ROOT = new URL('../', import.meta.url);
export const FILES = ['age', 'events', 'cuts', 'standards'];

export function browserFile(name) {
  const ts = readFileSync(new URL(`scripts/cut-chaser/${name}.ts`, ROOT), 'utf8');
  const js = stripTypeScriptTypes(ts, { mode: 'strip' }).replace(/from '\.\/([\w.]+)\.ts'/g, "from './$1.js'").replace(/[ \t]+$/gm, '');
  return `// The app's src/domain/${name}.ts with type annotations stripped by\n// scripts/cut-chaser-cut-card.mjs. Do not edit.\n${js}`;
}

export function dataFile() {
  const data = {};
  for (const r of parseCsv(CSV_TEXT).values()) {
    (((data[r.course] ??= {})[r.age_group] ??= {})[r.gender] ??= {})[r.event] = LEVELS.map((l) => parseTime(r[l]));
  }
  return `// [B, BB, A, AA, AAA, AAAA] in hundredths of a second, from data/cut-chaser/standards-citations.csv.\n// Written by scripts/cut-chaser-cut-card.mjs. Do not edit.\nexport const STANDARDS_DATA = ${JSON.stringify(data)};\n`;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  for (const f of FILES) writeFileSync(new URL(`assets/cut-chaser/domain/${f}.js`, ROOT), browserFile(f));
  writeFileSync(new URL('assets/cut-chaser/domain/standards.data.js', ROOT), dataFile());
}
