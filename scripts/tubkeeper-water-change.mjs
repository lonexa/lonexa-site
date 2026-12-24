/**
 * Writes assets/tubkeeper/schedule.js: the app's own drain-date code as a
 * browser loads it, with the type annotations stripped and nothing else changed.
 *
 *   node scripts/tubkeeper-water-change.mjs
 *
 * The page itself, /tubkeeper/how-often-to-change-hot-tub-water/, is hand-written.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import { fileURLToPath } from 'node:url';

const ROOT = new URL('../', import.meta.url);

export function browserSchedule() {
  const ts = readFileSync(new URL('scripts/tubkeeper/schedule.ts', ROOT), 'utf8');
  return `// The app's src/domain/schedule.ts with type annotations stripped by\n// scripts/tubkeeper-water-change.mjs. Do not edit.\n${stripTypeScriptTypes(ts, { mode: 'strip' })}`;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  writeFileSync(new URL('assets/tubkeeper/schedule.js', ROOT), browserSchedule());
}
