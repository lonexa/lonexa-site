/**
 * Writes assets/nanny-payday/domain/*.js: the app's own pay and tax code as a
 * browser loads it, with the type annotations stripped and nothing else changed.
 *
 *   node scripts/nanny-payday-calculator.mjs
 *
 * The page itself, /nanny-payday/nanny-tax-calculator/, is hand-written.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import { fileURLToPath } from 'node:url';

const ROOT = new URL('../', import.meta.url);
/** What the calculator loads. tax.ts comes along because estimate.ts uses its rounding. */
export const FILES = ['rules', 'numbers', 'pay', 'tax', 'estimate'];

export function browserFile(name) {
  const ts = readFileSync(new URL(`scripts/nanny-payday/${name}.ts`, ROOT), 'utf8');
  const js = stripTypeScriptTypes(ts, { mode: 'strip' }).replace(/from '\.\/(\w+)\.ts'/g, "from './$1.js'").replace(/[ \t]+$/gm, '');
  return `// The app's src/domain/${name}.ts with type annotations stripped by\n// scripts/nanny-payday-calculator.mjs. Do not edit.\n${js}`;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  mkdirSync(new URL('assets/nanny-payday/domain/', ROOT), { recursive: true });
  for (const f of FILES) writeFileSync(new URL(`assets/nanny-payday/domain/${f}.js`, ROOT), browserFile(f));
}
