/**
 * Writes assets/tallyvend/domain/*.js: the app's own ledger and money code as a
 * browser loads it, with the type annotations stripped and nothing else changed.
 *
 *   node scripts/tallyvend-profit-calculator.mjs
 *
 * The page itself, /tallyvend/vending-machine-profit-calculator/, is hand-written.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import { fileURLToPath } from 'node:url';

const ROOT = new URL('../', import.meta.url);
export const FILES = ['money', 'ledger'];

export function browserFile(name) {
  const ts = readFileSync(new URL(`scripts/tallyvend/${name}.ts`, ROOT), 'utf8');
  const js = stripTypeScriptTypes(ts, { mode: 'strip' }).replace(/from '\.\/(\w+)\.ts'/g, "from './$1.js'");
  return `// The app's src/domain/${name}.ts with type annotations stripped by\n// scripts/tallyvend-profit-calculator.mjs. Do not edit.\n${js}`;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  for (const f of FILES) writeFileSync(new URL(`assets/tallyvend/domain/${f}.js`, ROOT), browserFile(f));
}
