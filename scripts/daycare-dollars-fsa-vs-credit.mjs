/**
 * Writes assets/daycare-dollars/domain/*.js: the app's own credit code as a
 * browser loads it, with the type annotations stripped and nothing else changed.
 *
 *   node scripts/daycare-dollars-fsa-vs-credit.mjs
 *
 * The page itself, /daycare-dollars/fsa-vs-child-care-credit/, is hand-written.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import { fileURLToPath } from 'node:url';

const ROOT = new URL('../', import.meta.url);
/** What the calculator loads. dates.ts comes along because engine.ts imports it. */
export const FILES = ['rules', 'money', 'dates', 'engine'];

export function browserFile(name) {
  const ts = readFileSync(new URL(`scripts/daycare-dollars/${name}.ts`, ROOT), 'utf8');
  const js = stripTypeScriptTypes(ts, { mode: 'strip' }).replace(/from '\.\/(\w+)\.ts'/g, "from './$1.js'").replace(/[ \t]+$/gm, '');
  return `// The app's src/domain/${name}.ts with type annotations stripped by\n// scripts/daycare-dollars-fsa-vs-credit.mjs. Do not edit.\n${js}`;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  mkdirSync(new URL('assets/daycare-dollars/domain/', ROOT), { recursive: true });
  for (const f of FILES) writeFileSync(new URL(`assets/daycare-dollars/domain/${f}.js`, ROOT), browserFile(f));
}
