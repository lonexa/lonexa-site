/**
 * Keeps this site's copies of app code (scripts/app-code.mjs) the same as the apps.
 *
 *   node scripts/sync-app-code.mjs --check   say what is out of date, change nothing
 *   node scripts/sync-app-code.mjs           copy what is out of date, then run its generators
 *
 *   --fetch   get each app's newest version from origin first
 *   --json    print one JSON object instead of sentences
 *
 * Exit codes: 0 up to date (or brought up to date) · 1 out of date (--check)
 *             2 a file needs another local file that isn't listed
 *             3 an app couldn't be read, or a generator failed
 *
 * Every copied file's imports are checked before anything is written. A local
 * import that isn't in scripts/app-code.mjs stops the run: add it there by hand.
 * Run the site's tests afterwards; this script doesn't.
 */
import { execFile, execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import { posix } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { promisify } from 'node:util';

const ROOT = fileURLToPath(new URL('../', import.meta.url));
const MANIFEST = 'scripts/app-code.mjs';
const run = promisify(execFile);
const at = (path) => `${ROOT}${path}`;
const gitEnv = { ...process.env, GIT_TERMINAL_PROMPT: '0' };

/** A run that has to stop: `status` picks the exit code. */
class Stop extends Error {
  constructor(status, message, more = {}) { super(message); this.status = status; this.more = more; }
}
const EXIT = { 'in-sync': 0, synced: 0, drift: 1, 'missing-import': 2, unreadable: 3, 'generator-failed': 3 };

/** Modules a file loads when it runs (type-only imports are gone once types are stripped). */
export function importsOf(source, path) {
  let js = source;
  if (/\.[mc]?ts$/.test(path)) {
    try { js = stripTypeScriptTypes(source, { mode: 'strip' }); }
    catch { throw new Stop('unreadable', `${path} has TypeScript that can't be turned into a browser file by removing its types`); }
  }
  const found = [
    /(?:^|;)[ \t]*(?:import|export)\b[^;'"]*?\bfrom\s*['"]([^'"\n]+)['"]/gm,
    /(?:^|;)[ \t]*import\s*['"]([^'"\n]+)['"]/gm,
    /\b(?:import|require)\(\s*['"]([^'"\n]+)['"]/g,
  ].flatMap((re) => [...js.matchAll(re)].map((m) => m[1]));
  return [...new Set(found)].filter((s) => !s.startsWith('node:'));
}

/** Imports of one app file that wouldn't be found here, as written. */
export function unlisted(app, from, to, source) {
  if (!/\.[mc]?[tj]s$/.test(from)) return [];
  return importsOf(source, from).filter((spec) => {
    if (!spec.startsWith('.')) return true;
    const there = posix.join(posix.dirname(from), spec), here = posix.join(posix.dirname(to), spec);
    const pairs = [...app.files, ...(app.made ?? []), ...(app.builds ?? []).map((b) => [b.from, b.to.replace(/\.js$/, '.ts')])];
    return !pairs.some(([f, t]) => ['', '.ts', '/index.ts'].some((end) => f === there + end && t === here + end));
  });
}

const appDir = (app) => at(`../${app.repo}`);
const ref = (app) => `origin/${app.branch}`;

async function fetchApp(app) {
  try {
    await run('git', ['-C', appDir(app), 'fetch', '--quiet', '--no-tags', 'origin', `+refs/heads/${app.branch}:refs/remotes/origin/${app.branch}`], { env: gitEnv, timeout: 90_000 });
  } catch { throw new Stop('unreadable', `${app.repo} ${app.branch} couldn't be fetched from origin`); }
}
/** The app's file as committed on origin, as bytes. */
function theirs(app, commit, path) {
  try {
    return execFileSync('git', ['-C', appDir(app), 'show', `${commit}:${path}`], { stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 64 * 1024 * 1024 });
  } catch { throw new Stop('unreadable', `${app.repo} no longer has ${path} on ${ref(app)}; update ${MANIFEST}`); }
}

/** Browser files under assets/ that import a local file that isn't there. */
function brokenAssets() {
  if (!existsSync(at('assets'))) return [];
  return readdirSync(at('assets'), { recursive: true }).map(String).filter((f) => f.endsWith('.js')).sort().flatMap((f) => {
    const file = `assets/${f}`;
    return importsOf(readFileSync(at(file), 'utf8'), file)
      .filter((s) => /^[./]/.test(s) && !existsSync(at(s.startsWith('/') ? s.slice(1) : posix.join(posix.dirname(file), s))))
      .map((s) => ({ file, import: s }));
  });
}

async function main({ check, fetch }) {
  const { APP_CODE } = await import(pathToFileURL(at(MANIFEST)).href);
  for (const app of APP_CODE) if (!existsSync(appDir(app))) throw new Stop('unreadable', `${app.repo} isn't checked out beside this site`);
  if (fetch) await Promise.all(APP_CODE.map(fetchApp));

  const versions = {}, stale = [], missing = [];
  for (const app of APP_CODE) {
    let commit;
    try { commit = execFileSync('git', ['-C', appDir(app), 'rev-parse', '--verify', '--quiet', `${ref(app)}^{commit}`], { encoding: 'utf8' }).trim(); }
    catch { throw new Stop('unreadable', `${app.repo} has no ${ref(app)}`); }
    versions[app.repo] = commit;
    const files = [];
    for (const [from, to] of app.files) {
      const bytes = theirs(app, commit, from);
      for (const s of unlisted(app, from, to, bytes.toString('utf8'))) missing.push({ repo: app.repo, file: from, import: s });
      if (!existsSync(at(to)) || !readFileSync(at(to)).equals(bytes)) files.push({ from, to, bytes });
    }
    for (const b of app.builds ?? []) {
      for (const s of unlisted(app, b.from, b.to, theirs(app, commit, b.from).toString('utf8'))) missing.push({ repo: app.repo, file: b.from, import: s });
      const { browserFile } = await import(pathToFileURL(at(b.by)).href);
      if (!existsSync(at(b.to)) || readFileSync(at(b.to), 'utf8') !== browserFile(b.name)) files.push({ from: b.from, to: b.to });
    }
    if (files.length) stale.push({ app, files });
  }
  const drift = stale.flatMap(({ app, files }) => files.map((f) => ({ repo: app.repo, branch: app.branch, from: f.from, to: f.to })));
  if (missing.length) throw new Stop('missing-import', missing.map((m) => `${m.repo} ${m.file} now imports ${m.import}, which is not in ${MANIFEST}`).join('\n'), { drift, missing, versions });
  if (!drift.length) return { status: 'in-sync', message: 'Every copy matches its app.', drift, versions };
  if (check) return { status: 'drift', message: drift.map((d) => `${d.to} differs from ${d.repo} origin/${d.branch}:${d.from}`).join('\n'), drift, versions };

  for (const f of stale.flatMap((s) => s.files)) if (f.bytes) { mkdirSync(posix.dirname(at(f.to)), { recursive: true }); writeFileSync(at(f.to), f.bytes); }
  for (const g of new Set(stale.flatMap((s) => s.app.generators))) {
    try { execFileSync(process.execPath, [at(g)], { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], timeout: 180_000 }); }
    catch (e) {
      const why = `${e.stderr ?? ''}`.split('\n').find((l) => /^\w*Error\b/.test(l))?.trim().replaceAll(ROOT, '') ?? 'no details';
      throw new Stop('generator-failed', `${g} failed after the copy: ${why}`, { drift, versions });
    }
  }
  const broken = brokenAssets();
  if (broken.length) throw new Stop('missing-import', broken.map((b) => `${b.file} imports ${b.import}, which its generator didn't write`).join('\n'), { drift, versions, missing: broken });
  return { status: 'synced', message: `Copied:\n${drift.map((d) => `  ${d.to}`).join('\n')}\nNow run npm test.`, drift, versions };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const odd = args.find((a) => !['--check', '--fetch', '--json'].includes(a));
  if (odd) { console.error(`Unknown option ${odd}`); process.exit(3); }
  let r;
  try { r = await main({ check: args.includes('--check'), fetch: args.includes('--fetch') }); }
  catch (e) {
    r = e instanceof Stop ? { status: e.status, message: e.message, ...e.more } : { status: 'unreadable', message: `Stopped: ${String(e?.message ?? e).replaceAll(at('../'), '').replaceAll(posix.resolve(at('..')), '')}` };
  }
  if (args.includes('--json')) console.log(JSON.stringify(r));
  else (EXIT[r.status] > 1 ? console.error : console.log)(r.message);
  process.exitCode = EXIT[r.status];
}
