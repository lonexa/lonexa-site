/**
 * Writes assets/vest-ledger/domain/{dates,units,engine}.js: the app's own code
 * as a browser loads it, with the type annotations stripped and nothing else changed.
 *
 *   node scripts/vest-ledger-basis.mjs
 *
 * The page itself, /vest-ledger/espp-rsu-cost-basis-calculator/, is hand-written.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import { fileURLToPath } from 'node:url';

const ROOT = new URL('../', import.meta.url);
export const FILES = ['dates', 'units', 'engine'];

export function browserFile(name) {
  const ts = readFileSync(new URL(`scripts/vest-ledger/${name}.ts`, ROOT), 'utf8');
  const js = stripTypeScriptTypes(ts, { mode: 'strip' }).replace(/from '\.\/(\w+)\.ts'/g, "from './$1.js'");
  return `// The app's src/domain/${name}.ts with type annotations stripped by\n// scripts/vest-ledger-basis.mjs. Do not edit.\n${js}`;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  for (const f of FILES) writeFileSync(new URL(`assets/vest-ledger/domain/${f}.js`, ROOT), browserFile(f));
}
