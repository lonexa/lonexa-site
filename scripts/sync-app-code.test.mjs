/**
 * scripts/sync-app-code.mjs and its list, scripts/app-code.mjs.
 *
 *   node --test scripts/sync-app-code.test.mjs
 *
 * 1. The script itself, on a small made-up site with made-up app repositories.
 * 2. The list is complete: every app file a test compares is in it, every file
 *    in it is compared by a test, and every script that uses a copy is one of
 *    that app's generators.
 */
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative } from 'node:path';
import { after, before, beforeEach, describe, it } from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { APP_CODE } from './app-code.mjs';
import { importsOf } from './sync-app-code.mjs';

const ROOT = fileURLToPath(new URL('../', import.meta.url));
const SELF = 'sync-app-code.test.mjs';

describe('the script, on a made-up site', () => {
  let top, site, app;
  const git = (cwd, ...args) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.com', ...args], { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
  const put = (file, text) => { mkdirSync(dirname(file), { recursive: true }); writeFileSync(file, text); };
  const show = (file) => readFileSync(join(site, file), 'utf8');
  /** New app version on GitHub; the local copy of origin only hears of it when `fetched`. */
  const publish = (files, fetched = true) => {
    for (const [f, text] of Object.entries(files)) text === null ? rmSync(join(app, f)) : put(join(app, f), text);
    git(app, 'add', '-A'); git(app, 'commit', '-qm', 'x');
    const old = git(app, 'rev-parse', 'HEAD~1');
    git(app, 'push', '-q', 'origin', 'main');
    if (!fetched) git(app, 'update-ref', 'refs/remotes/origin/main', old);
  };
  const run = (...args) => {
    const r = spawnSync(process.execPath, [join(site, 'scripts/sync-app-code.mjs'), ...args], { encoding: 'utf8' });
    return { code: r.status, text: `${r.stdout}${r.stderr}`, json: args.includes('--json') ? JSON.parse(r.stdout) : null };
  };
  const files = () => readdirSync(site, { recursive: true }).map(String).filter((f) => /\.\w+$/.test(f)).sort().map((f) => [f, show(f)]);
  const list = (names) => `export const APP_CODE = [{ repo: 'app', branch: 'main', files: ${JSON.stringify(names.map((n) => [`src/${n}.ts`, `scripts/app/${n}.ts`]))}, generators: ['scripts/make.mjs'] }];\n`;
  const MAKE = `import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
const at = (p) => new URL('../' + p, import.meta.url);
for (const f of readdirSync(at('scripts/app'))) if (process.env.ONLY !== undefined ? f === process.env.ONLY : true)
  writeFileSync(at('assets/app/' + f.replace('.ts', '.js')), readFileSync(at('scripts/app/' + f), 'utf8').replaceAll(": number", '').replace(/^import type.*$/gm, '').replaceAll(".ts'", ".js'"));
`;

  beforeEach(() => {
    if (top) rmSync(top, { recursive: true, force: true });
    top = mkdtempSync(join(tmpdir(), 'sync-app-code-'));
    site = join(top, 'site'); app = join(top, 'app');
    execFileSync('git', ['init', '-q', '--bare', '-b', 'main', join(top, 'app.git')]);
    mkdirSync(app); git(app, 'init', '-q', '-b', 'main'); git(app, 'remote', 'add', 'origin', join(top, 'app.git'));
    git(app, 'commit', '-q', '--allow-empty', '-m', 'start');
    publish({ 'src/sum.ts': 'export const ONE: number = 1;\n' });
    put(join(site, 'scripts/app/sum.ts'), 'export const ONE: number = 1;\n');
    put(join(site, 'assets/app/sum.js'), 'export const ONE = 1;\n');
    put(join(site, 'scripts/app-code.mjs'), list(['sum']));
    put(join(site, 'scripts/make.mjs'), MAKE);
    copyFileSync(join(ROOT, 'scripts/sync-app-code.mjs'), join(site, 'scripts/sync-app-code.mjs'));
  });
  after(() => rmSync(top, { recursive: true, force: true }));

  it('up to date: exit 0, nothing changes', () => {
    const was = files();
    assert.equal(run('--check').code, 0);
    assert.equal(run().code, 0);
    assert.deepEqual(files(), was);
  });

  it('--check reports a changed file and changes nothing', () => {
    publish({ 'src/sum.ts': 'export const ONE: number = 2;\n' });
    const was = files(), r = run('--check', '--json');
    assert.equal(r.code, 1);
    assert.equal(r.json.status, 'drift');
    assert.deepEqual(r.json.drift, [{ repo: 'app', branch: 'main', from: 'src/sum.ts', to: 'scripts/app/sum.ts' }]);
    assert.equal(r.json.versions.app, git(app, 'rev-parse', 'HEAD'));
    assert.deepEqual(files(), was);
  });

  it('write mode copies the committed file byte for byte and runs the generator', () => {
    publish({ 'src/sum.ts': 'export const ONE: number = 2; // “two”\n' });
    put(join(app, 'src/sum.ts'), 'half-finished work, not committed');
    assert.equal(run().code, 0);
    assert.equal(show('scripts/app/sum.ts'), 'export const ONE: number = 2; // “two”\n');
    assert.equal(show('assets/app/sum.js'), 'export const ONE = 2; // “two”\n');
    assert.equal(run('--check').code, 0);
  });

  it('--fetch sees a version this computer hadn’t fetched yet', () => {
    publish({ 'src/sum.ts': 'export const ONE: number = 3;\n' }, false);
    assert.equal(run('--check').code, 0);
    assert.equal(run('--check', '--fetch').code, 1);
  });

  it('a new import that isn’t listed stops the run by name, with nothing written', () => {
    publish({ 'src/sum.ts': "import { TWO } from './units.ts';\nexport const ONE: number = TWO;\n", 'src/units.ts': 'export const TWO = 2;\n' });
    const was = files();
    for (const args of [['--check'], []]) {
      const r = run(...args);
      assert.equal(r.code, 2);
      assert.match(r.text, /app src\/sum\.ts now imports \.\/units\.ts, which is not in scripts\/app-code\.mjs/);
    }
    assert.deepEqual(files(), was);
    put(join(site, 'scripts/app-code.mjs'), list(['sum', 'units']));
    assert.equal(run().code, 0);
    assert.equal(show('scripts/app/units.ts'), 'export const TWO = 2;\n');
    assert.match(show('assets/app/sum.js'), /'\.\/units\.js'/);
  });

  it('a generator that doesn’t write a file the pages now need is reported', () => {
    publish({ 'src/sum.ts': "import { TWO } from './units.ts';\nexport const ONE: number = TWO;\n", 'src/units.ts': 'export const TWO = 2;\n' });
    put(join(site, 'scripts/app-code.mjs'), list(['sum', 'units']));
    put(join(site, 'scripts/make.mjs'), `process.env.ONLY = 'sum.ts';\n${MAKE}`);
    const r = run();
    assert.equal(r.code, 2);
    assert.match(r.text, /assets\/app\/sum\.js imports \.\/units\.js, which its generator didn't write/);
  });

  it('a type-only import is fine: it is gone in the browser', () => {
    publish({ 'src/sum.ts': "import type { Unit } from './units.ts';\nexport const ONE: number = 2;\n", 'src/units.ts': 'export type Unit = 1;\n' });
    assert.equal(run().code, 0);
  });

  it('a missing repository, a deleted file and a failing generator each say so', () => {
    publish({ 'src/sum.ts': 'export const ONE: number = 2;\n' });
    put(join(site, 'scripts/make.mjs'), "throw new Error('no such size');\n");
    let r = run();
    assert.equal(r.code, 3);
    assert.match(r.text, /scripts\/make\.mjs failed after the copy: Error: no such size/);
    publish({ 'src/sum.ts': null, 'src/other.ts': '' });
    r = run('--check');
    assert.equal(r.code, 3);
    assert.match(r.text, /app no longer has src\/sum\.ts on origin\/main/);
    rmSync(app, { recursive: true });
    r = run('--check', '--json');
    assert.equal(r.code, 3);
    assert.equal(r.json.message, "app isn't checked out beside this site");
    assert.ok(!r.text.includes(top), 'the message names a folder on this computer');
  });

  it('reads every way a file can import another', () => {
    const src = "import a from './a.ts';\nimport {\n  b,\n  type C,\n} from './b.ts';\nexport * from './c.ts';\nimport './d.ts';\nconst e = await import('./e.ts');\nimport type { F } from './f.ts';\nimport { readFileSync } from 'node:fs';\n// from './g.ts'\nconst s = \"it's from './h.ts'\";\n";
    assert.deepEqual(importsOf(src, 'x.ts').sort(), ['./a.ts', './b.ts', './c.ts', './d.ts', './e.ts']);
  });
});

describe('the list is complete', () => {
  const copies = APP_CODE.flatMap((a) => a.files.map(([from, to]) => ({ ...a, from, to })));
  const scripts = readdirSync(join(ROOT, 'scripts'));
  const APPS = APP_CODE.map((a) => a.repo);
  const absent = APPS.filter((r) => !existsSync(join(ROOT, '..', r)));

  it('every path and generator in it exists, and none is listed twice', () => {
    for (const a of APP_CODE) for (const f of [...a.files.map(([, to]) => to), ...a.generators, ...(a.builds ?? []).flatMap((b) => [b.to, b.by])]) assert.ok(existsSync(join(ROOT, f)), f);
    assert.equal(new Set(copies.map((c) => c.to)).size, copies.length);
    assert.equal(new Set(APPS).size, APPS.length);
  });

  it('every .ts file under scripts/ is in it', () => {
    const onDisk = readdirSync(join(ROOT, 'scripts'), { recursive: true }).map((f) => `scripts/${f}`).filter((f) => f.endsWith('.ts'));
    assert.deepEqual(onDisk.filter((f) => !copies.some((c) => c.to === f)), [], 'add these to scripts/app-code.mjs');
  });

  it('every script that reads a copy is one of that app’s generators', () => {
    // The spreadsheet needs a zip library and the Word file needs pandoc: see the notes in scripts/app-code.mjs.
    const byHand = /^(trainee-hours-excel(-check)?|tallyvend-contract)\.mjs$/;
    const missing = [];
    for (const f of scripts.filter((x) => x.endsWith('.mjs') && !x.endsWith('.test.mjs') && !byHand.test(x) && !/^(app-code|sync-app-code)\.mjs$/.test(x))) {
      const text = readFileSync(join(ROOT, 'scripts', f), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
      for (const a of APP_CODE) {
        const dirs = [...new Set(a.files.map(([, to]) => to).filter((t) => t.startsWith('scripts/')).map((t) => t.split('/')[1]))];
        const csv = a.files.map(([, to]) => to).filter((t) => !t.startsWith('scripts/'));
        const uses = dirs.some((d) => new RegExp(`(\\./|scripts/)${d}/`).test(text)) || csv.some((c) => text.includes(c));
        if (uses && !a.generators.includes(`scripts/${f}`)) missing.push(`${f} reads ${a.repo}'s code`);
      }
    }
    assert.deepEqual(missing, []);
  });

  describe('against what the tests really read', { skip: absent.length > 0 && `not next to this repo: ${absent.join(', ')}` }, () => {
    let reads, top;
    before(() => {
      // Run every test that looks beside this repository, noting each file it reads from an app and from here.
      top = mkdtempSync(join(tmpdir(), 'app-code-reads-'));
      const log = join(top, 'reads.txt');
      writeFileSync(log, '');
      writeFileSync(join(top, 'note.mjs'), `import cp from 'node:child_process'; import fs from 'node:fs'; import { syncBuiltinESMExports } from 'node:module'; import { resolve } from 'node:path'; import { fileURLToPath } from 'node:url';
const append = fs.appendFileSync, note = (x) => append(${JSON.stringify(log)}, JSON.stringify({ test: process.argv[1], ...x }) + '\\n');
for (const name of ['execFileSync', 'spawnSync', 'execFile', 'spawn']) { const was = cp[name]; cp[name] = function (cmd, args, ...rest) {
  const o = rest.find((x) => x && typeof x === 'object'); const list = Array.isArray(args) ? args : [], i = list.indexOf('show');
  if (cmd === 'git' && i >= 0) { const c = list.indexOf('-C'), cwd = o?.cwd instanceof URL ? fileURLToPath(o.cwd) : o?.cwd; note({ dir: resolve(cwd ?? '.', c >= 0 ? list[c + 1] : '.'), show: list[i + 1] }); }
  return was.call(this, cmd, args, ...rest); }; }
for (const name of ['execSync', 'exec']) { const was = cp[name]; cp[name] = function (cmd, ...rest) { if (/\\bgit\\b.*\\bshow\\b/.test(cmd)) note({ shell: cmd }); return was.call(this, cmd, ...rest); }; }
for (const name of ['readFileSync', 'readFile']) { const was = fs[name]; fs[name] = function (p, ...rest) { if (p instanceof URL || typeof p === 'string') note({ file: p instanceof URL ? fileURLToPath(p) : resolve(p) }); return was.call(this, p, ...rest); }; }
syncBuiltinESMExports();
`);
      const looksOutside = (f, seen = new Set()) => {
        if (seen.has(f) || !existsSync(join(ROOT, 'scripts', f))) return false;
        seen.add(f);
        const text = readFileSync(join(ROOT, 'scripts', f), 'utf8');
        return /origin\/|\.\.\/(lonexa-|exerciseapp|\$\{)/.test(text) || [...text.matchAll(/from '\.\/([\w-]+\.mjs)'/g)].some((m) => looksOutside(m[1], seen));
      };
      const { NODE_TEST_CONTEXT: _, ...env } = process.env;
      const outside = scripts.filter((x) => x.endsWith('.test.mjs') && x !== SELF && looksOutside(x)).map((f) => join(ROOT, 'scripts', f));
      // Whether they pass is their own business: this only watches what they read.
      spawnSync(process.execPath, ['--test', ...outside], { cwd: ROOT, env: { ...env, NODE_OPTIONS: `--import=${pathToFileURL(join(top, 'note.mjs')).href}` }, stdio: 'ignore' });
      reads = readFileSync(log, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
    });
    after(() => rmSync(top, { recursive: true, force: true }));

    /** What a test read out of an app: { repo, ref, path }. Some also load a module from the app's checked-out folder. */
    const FOLDER = 'the checked-out folder';
    const fromApps = () => reads.flatMap((r) => {
      if (r.show) { const [, ref, path] = r.show.match(/^([^:]+):(.+)$/) ?? [null, r.show, '']; const repo = relative(join(ROOT, '..'), r.dir); return r.dir.startsWith(ROOT.slice(0, -1)) ? [] : [{ repo, ref, path }]; }
      if (r.shell) return [{ repo: '?', ref: '?', path: r.shell }];
      const rel = relative(join(ROOT, '..'), r.file);
      const repo = APPS.find((a) => rel.startsWith(`${a}/`));
      return repo ? [{ repo, ref: FOLDER, path: rel.slice(repo.length + 1) }] : [];
    }).filter((r) => r.path !== 'store/listing.md'); // the store listing's wording, not code

    it('every app file a test compares is listed', () => {
      const all = fromApps();
      assert.ok(all.length > 30, `only ${all.length} reads were noticed`);
      const listed = new Set(APP_CODE.flatMap((a) => [...a.files.map(([from]) => from), ...(a.builds ?? []).map((b) => b.from)].flatMap((from) => [`origin/${a.branch}`, FOLDER].map((ref) => `${a.repo} ${ref}:${from}`))));
      // A `made` file is checked against what a generator writes, not copied.
      for (const a of APP_CODE) for (const [from] of a.made ?? []) listed.add(`${a.repo} ${FOLDER}:${from}`);
      assert.deepEqual([...new Set(all.map((r) => `${r.repo} ${r.ref}:${r.path}`))].filter((k) => !listed.has(k)), [], 'add these to scripts/app-code.mjs');
    });

    it('every listed file is compared by a test', () => {
      const all = fromApps(), by = (repo, ref, path) => all.some((r) => r.repo === repo && r.ref === ref && r.path === path);
      const here = new Set(reads.filter((r) => r.file).map((r) => relative(ROOT, r.file)));
      const wanted = [...copies, ...APP_CODE.flatMap((a) => (a.builds ?? []).map((b) => ({ ...a, from: b.from, to: b.to })))];
      assert.deepEqual(wanted.filter((c) => !by(c.repo, `origin/${c.branch}`, c.from) || !here.has(c.to)).map((c) => c.to), [], 'these have no byte-for-byte test');
    });
  });
});
