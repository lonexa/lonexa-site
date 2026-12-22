/**
 * Writes assets/trainee-hours/domain/{rules,engine}.js: the app's own rules and
 * sums as a browser loads them, with the type annotations stripped and nothing
 * else changed.
 *
 *   node scripts/trainee-hours-fieldwork-log.mjs
 *
 * The page itself, /trainee-hours/fieldwork-log/, is hand-written.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import { fileURLToPath } from 'node:url';

const ROOT = new URL('../', import.meta.url);
export const FILES = ['rules', 'engine'];

export function browserFile(name) {
  const ts = readFileSync(new URL(`scripts/trainee-hours/${name}.ts`, ROOT), 'utf8');
  const js = stripTypeScriptTypes(ts, { mode: 'strip' }).replace(/from '\.\/(\w+)\.ts'/g, "from './$1.js'");
  return `// The app's src/domain/${name}.ts with type annotations stripped by\n// scripts/trainee-hours-fieldwork-log.mjs. Do not edit.\n${js}`;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  for (const f of FILES) writeFileSync(new URL(`assets/trainee-hours/domain/${f}.js`, ROOT), browserFile(f));
}
