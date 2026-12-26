/**
 * Writes assets/maker-cost/domain/{money,cost,fees}.js: the app's own cost code as a
 * browser loads it, with the type annotations stripped and nothing else changed.
 *
 *   node scripts/maker-cost-crochet.mjs
 *
 * The pages that load them, /maker-cost/crochet-pricing-calculator/ and
 * /maker-cost/pricing-worksheet/, are hand-written.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import { fileURLToPath } from 'node:url';

const ROOT = new URL('../', import.meta.url);
export const FILES = ['money', 'cost', 'fees'];

export function browserFile(name) {
  const ts = readFileSync(new URL(`scripts/maker-cost/${name}.ts`, ROOT), 'utf8');
  const js = stripTypeScriptTypes(ts, { mode: 'strip' }).replace(/from '\.\/(\w+)\.ts'/g, "from './$1.js'");
  return `// The app's src/domain/${name}.ts with type annotations stripped by\n// scripts/maker-cost-crochet.mjs. Do not edit.\n${js}`;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  for (const f of FILES) writeFileSync(new URL(`assets/maker-cost/domain/${f}.js`, ROOT), browserFile(f));
}
