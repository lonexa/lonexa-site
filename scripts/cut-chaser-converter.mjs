/**
 * Writes assets/cut-chaser/domain/time.js: the app's own time reading and
 * printing, as a browser loads it, with the type annotations stripped.
 *
 *   node scripts/cut-chaser-converter.mjs
 *
 * The page itself, /cut-chaser/swim-time-converter/, is hand-written. The app
 * never converts times; the formula is in assets/cut-chaser/converter.js.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import { fileURLToPath } from 'node:url';

const ROOT = new URL('../', import.meta.url);

export function browserFile() {
  const ts = readFileSync(new URL('scripts/cut-chaser/time.ts', ROOT), 'utf8');
  return `// The app's src/domain/time.ts with type annotations stripped by\n// scripts/cut-chaser-converter.mjs. Do not edit.\n${stripTypeScriptTypes(ts, { mode: 'strip' })}`;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) writeFileSync(new URL('assets/cut-chaser/domain/time.js', ROOT), browserFile());
