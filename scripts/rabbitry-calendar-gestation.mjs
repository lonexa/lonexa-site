/**
 * Writes assets/rabbitry-calendar/domain/{dates,rules,schedule}.js: the app's
 * own date code as a browser loads it, with the type annotations stripped and
 * nothing else changed.
 *
 *   node scripts/rabbitry-calendar-gestation.mjs
 *
 * The page itself, /rabbitry-calendar/rabbit-gestation-calculator/, is hand-written.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import { fileURLToPath } from 'node:url';

const ROOT = new URL('../', import.meta.url);
export const FILES = ['dates', 'rules', 'schedule'];

export function browserFile(name) {
  const ts = readFileSync(new URL(`scripts/rabbitry-calendar/${name}.ts`, ROOT), 'utf8');
  const js = stripTypeScriptTypes(ts, { mode: 'strip' }).replace(/from '\.\/(\w+)\.ts'/g, "from './$1.js'");
  return `// The app's src/domain/${name}.ts with type annotations stripped by\n// scripts/rabbitry-calendar-gestation.mjs. Do not edit.\n${js}`;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  for (const f of FILES) writeFileSync(new URL(`assets/rabbitry-calendar/domain/${f}.js`, ROOT), browserFile(f));
}
