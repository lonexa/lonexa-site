/**
 * Writes assets/steady-increment/engine/*.js: Steady Increment's own rep-max,
 * plate-loading, warm-up and next-session code as a browser loads it, with types and comments taken out
 * and nothing else changed.
 *
 *   node scripts/steady-increment-calculators.mjs
 *
 * It reads the app's repository, checked out beside this one. The pages
 * that use them, /steady-increment/{one-rep-max,plate,progressive-overload}-calculator/,
 * are hand-written.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, writeFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import { fileURLToPath } from 'node:url';

const ROOT = new URL('../', import.meta.url);
const APP = fileURLToPath(new URL('../exerciseapp/', ROOT));
export const FILES = [
  'types', 'rm', 'plates',
  // progression.ts, which picks the next weight and reps, and what it imports.
  'increments', 'machine', 'autoregulation', 'stall', 'startingWeight', 'progression',
  // warm-up sets, on the plate calculator page.
  'warmup',
];
export const appIsHere = existsSync(APP);

export function browserFile(name) {
  const ts = execFileSync('git', ['-C', APP, 'show', `origin/master:mobile/src/engine/${name}.ts`], { encoding: 'utf8' });
  const js = stripTypeScriptTypes(ts, { mode: 'strip' })
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/(^|\s)\/\/.*$/gm, '$1')
    .replace(/from '\.\/(\w+)'/g, "from './$1.js'")
    .replace(/[ \t]+$/gm, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
  return `// Steady Increment's own ${name} code, written by scripts/steady-increment-calculators.mjs. Do not edit.\n${js}\n`;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  for (const f of FILES) writeFileSync(new URL(`assets/steady-increment/engine/${f}.js`, ROOT), browserFile(f));
}
