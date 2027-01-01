/**
 * Writes assets/work-months/domain/{rules,engine}.js: the app's own rules and
 * month-by-month code as a browser loads them, with the type annotations
 * stripped and nothing else changed.
 *
 *   node scripts/work-months-counter.mjs
 *
 * The page, /work-months/trial-work-month-counter/, is made by scripts/tool-pages.mjs.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import { fileURLToPath } from 'node:url';

const ROOT = new URL('../', import.meta.url);
export const FILES = ['rules', 'engine'];

export function browserFile(name) {
  const ts = readFileSync(new URL(`scripts/work-months/${name}.ts`, ROOT), 'utf8');
  const js = stripTypeScriptTypes(ts, { mode: 'strip' }).replace(/from '\.\/(\w+)\.ts'/g, "from './$1.js'");
  return `// The app's src/domain/${name}.ts with type annotations stripped by\n// scripts/work-months-counter.mjs. Do not edit.\n${js}`;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  for (const f of FILES) writeFileSync(new URL(`assets/work-months/domain/${f}.js`, ROOT), browserFile(f));
}
