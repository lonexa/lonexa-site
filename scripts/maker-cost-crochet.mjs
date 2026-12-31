/**
 * Writes assets/maker-cost/domain/{money,cost,fees}.js and assets/maker-cost/i18n/{index,pt}.js
 * (the words money and fees import): the app's own code as a browser loads it, with the type
 * annotations stripped and only the .ts in import paths changed. The pages are English, so
 * each page script calls setLocale('en-US') whatever the visitor's browser speaks.
 *
 *   node scripts/maker-cost-crochet.mjs
 *
 * The pages that load them, /maker-cost/crochet-pricing-calculator/ and
 * /maker-cost/pricing-worksheet/, are hand-written.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import { fileURLToPath } from 'node:url';

const ROOT = new URL('../', import.meta.url);
export const FILES = ['money', 'cost', 'fees', 'index', 'pt'];

const folder = (name) => (name === 'index' || name === 'pt' ? 'i18n' : 'domain');
export const target = (name) => `assets/maker-cost/${folder(name)}/${name}.js`;

export function browserFile(name) {
  const from = folder(name) === 'i18n' ? 'scripts/i18n' : 'scripts/maker-cost';
  const ts = readFileSync(new URL(`${from}/${name}.ts`, ROOT), 'utf8');
  const js = stripTypeScriptTypes(ts, { mode: 'strip' }).replace(/from '(\.\/|\.\.\/i18n\/)(\w+)\.ts'/g, "from '$1$2.js'");
  return `// The app's src/${folder(name)}/${name}.ts with type annotations stripped by\n// scripts/maker-cost-crochet.mjs. Do not edit.\n${js}`;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  mkdirSync(new URL('assets/maker-cost/i18n/', ROOT), { recursive: true });
  for (const f of FILES) writeFileSync(new URL(target(f), ROOT), browserFile(f));
}
