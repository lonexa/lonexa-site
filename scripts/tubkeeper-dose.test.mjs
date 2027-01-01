/**
 * The Tubkeeper dose guides must say exactly what the app says.
 *
 *   node --test scripts/tubkeeper-dose.test.mjs
 *
 * 1. scripts/tubkeeper/chemistry.ts and ranges.ts are byte-for-byte the app's
 *    (lonexa-tubkeeper, origin/main), when that repository is next to this one.
 * 2. The calculator's assets/tubkeeper/chemistry.js is that file with only the
 *    types stripped, and the calculator gives the app's dose for any size.
 * 3. Every number on every page, for every tub size, is re-computed with the
 *    app's own chemistry.ts and must match what the page prints.
 * 4. The pages on disk are what the generator writes now (nothing stale or
 *    hand-edited), each has FAQPage data matching its visible questions, and a
 *    Play link tagged utm_campaign=tubkeeper-dose-<slug>.
 */

import { EMBED_BOX } from './site-footer.mjs';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

import { allPages, browserChemistry } from './tubkeeper-dose.mjs';
import { JOBS as CALC_JOBS, compute } from '../assets/tubkeeper/dose-calc.js';
import * as vendored from './tubkeeper/chemistry.ts';

const ROOT = new URL('../', import.meta.url);
const APP_DIR = fileURLToPath(new URL('../lonexa-tubkeeper/', ROOT));
const HAVE_APP = existsSync(`${APP_DIR}src/domain/chemistry.ts`);
const DATA = JSON.parse(readFileSync(new URL('data/tubkeeper-dose.json', ROOT), 'utf8'));

/** The app's own module when it is checked out next door; otherwise the verified copy. */
const app = HAVE_APP ? await import(`${APP_DIR}src/domain/chemistry.ts`) : vendored;

const LB = 453.59237;
const near = (actual, expected, tol, what) =>
  assert.ok(Math.abs(actual - expected) <= tol, `${what}: ${actual} is not within ${tol} of ${expected}`);
const unescape = (s) =>
  s.replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
const text = (html) => unescape(html.replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ')).replace(/\s+/g, ' ').trim();

const pages = allPages().map((p) => ({ ...p, disk: readFileSync(new URL(`${p.dir}index.html`, ROOT), 'utf8') }));

describe('the copies are the app’s code', () => {
  for (const file of ['chemistry.ts', 'units.ts', 'ranges.ts']) {
    it(`${file} matches lonexa-tubkeeper origin/main byte for byte`, { skip: !HAVE_APP && 'app repo not checked out' }, () => {
      const theirs = execFileSync('git', ['-C', APP_DIR, 'show', `origin/main:src/domain/${file}`], { encoding: 'utf8' });
      const ours = readFileSync(new URL(`scripts/tubkeeper/${file}`, ROOT), 'utf8');
      assert.equal(ours, theirs, `scripts/tubkeeper/${file} has drifted from the app; copy it over and re-run the generator`);
    });
  }

  it('the calculator’s chemistry.js is chemistry.ts with only the types stripped', () => {
    assert.equal(readFileSync(new URL('assets/tubkeeper/chemistry.js', ROOT), 'utf8'), browserChemistry());
    assert.equal(readFileSync(new URL('assets/tubkeeper/units.js', ROOT), 'utf8'), browserChemistry('units'));
  });

  it('the copy still agrees with the rules of thumb in the app’s chemistry.test.ts', () => {
    const bicarb = vendored.alkalinityUpDose({ gallons: 10_000, current: 80, target: 90, strength: 1 });
    near(bicarb.grams / LB, 1.4, 0.05, 'bicarbonate lb per 10,000 gal per 10 ppm');
    const acid = vendored.alkalinityDownDose({ gallons: 10_000, current: 100, target: 90, strength: 0.932 });
    near(acid.grams / LB, 2.15, 0.1, 'dry acid lb per 10,000 gal per 10 ppm');
    const dichlor = vendored.sanitiserDose({ gallons: 10_000, sanitiser: 'chlorine', current: 0, target: 1, strength: 0.56 });
    near(dichlor.ounces, 2.4, 0.05, 'dichlor oz per 10,000 gal per 1 ppm');
    const cacl = vendored.hardnessUpDose({ gallons: 10_000, current: 150, target: 160, strength: 0.77 });
    near(cacl.grams / LB, 1.2, 0.08, 'calcium chloride lb per 10,000 gal per 10 ppm');
    const tub = vendored.sanitiserDose({ gallons: 400, sanitiser: 'chlorine', current: 1, target: 4, strength: 0.56 });
    near(tub.grams, 8.1, 0.1, '400 gal, 1 to 4 ppm');
  });
});

describe('the calculator gives the app’s dose', () => {
  const call = {
    chlorine: (g, v) => app.sanitiserDose({ gallons: g, sanitiser: 'chlorine', current: v.current, target: v.target, strength: v.strength }),
    bromine: (g, v) => app.sanitiserDose({ gallons: g, sanitiser: 'bromine', current: v.current, target: v.target, strength: v.strength }),
    alkalinity: (g, v) => app.alkalinityUpDose({ gallons: g, current: v.current, target: v.target, strength: v.strength }),
    'ph-down': (g, v) => app.phDownDose({ gallons: g, ph: v.ph, ta: v.ta, cya: v.cya, tempF: v.tempF, target: v.target, strength: v.strength }),
    'ph-up': (g, v) => app.phUpDose({ gallons: g, ph: v.ph, ta: v.ta, cya: v.cya, tempF: v.tempF, target: v.target, strength: v.strength }),
    calcium: (g, v) => app.hardnessUpDose({ gallons: g, current: v.current, target: v.target, strength: v.strength }),
  };
  for (const [job, meta] of Object.entries(CALC_JOBS)) {
    it(`${job}, every 25 gallons from 50 to 1500, two label strengths`, () => {
      const v = Object.fromEntries(meta.fields.map(([name, , value]) => [name, value]));
      for (let g = 50; g <= 1500; g += 25) {
        for (const strength of [app.PRODUCTS[meta.product].defaultStrength, 0.5]) {
          const input = { ...v, gallons: g, strength };
          assert.deepEqual(compute(job, input), call[job](g, input), `${job} ${g} gal at ${strength}`);
        }
      }
    });
  }
});

describe('every number on every page is the app’s', () => {
  const MARK = /<(span|ol)\b[^>]*?data-fn="([^"]+)" data-args="([^"]+)" data-field="([^"]+)"[^>]*>([\s\S]*?)<\/\1>/g;
  let total = 0;
  for (const p of pages) {
    it(p.dir, () => {
      const marks = [...p.disk.matchAll(MARK)];
      assert.ok(marks.length >= 6, `${p.dir}: only ${marks.length} marked numbers`);
      for (const [, , fn, rawArgs, field, inner] of marks) {
        const args = JSON.parse(unescape(rawArgs));
        const d = app[fn](args);
        assert.ok(d, `${fn}(${rawArgs}) gave no dose in the app`);
        const shown = text(inner);
        const want = {
          amount: `${app.formatGrams(d.grams)} (${d.ounces.toFixed(2)} oz)`,
          grams: app.formatGrams(d.grams),
          ounces: d.ounces.toFixed(2),
          to: String(d.to),
          side0: d.sideEffects[0],
        }[field];
        if (field === 'working') {
          const lines = [...inner.matchAll(/<li>([\s\S]*?)<\/li>/g)].map((m) => text(m[1]));
          assert.deepEqual(lines, d.working, `${p.dir}: working for ${fn}`);
        } else {
          assert.ok(want !== undefined, `${p.dir}: unknown field ${field}`);
          assert.equal(shown, want, `${p.dir}: ${fn}(${JSON.stringify(args)}) ${field}`);
        }
        total++;
      }
    });
  }

  it('each size page gives its own size’s three steps; hub and job charts cover every size', () => {
    const MARKS = (html) => [...html.matchAll(/data-fn="([^"]+)" data-args="([^"]+)"/g)].map((m) => ({ fn: m[1], args: JSON.parse(unescape(m[2])) }));
    const sizePages = pages.filter((p) => /-gallon-hot-tub\/$/.test(p.dir));
    assert.equal(sizePages.length, Object.values(DATA.sizes).flat().length);
    for (const p of sizePages) {
      const g = Number(p.dir.match(/-(\d+)-gallon/)[1]);
      const own = MARKS(p.disk).filter((m) => m.args.gallons === g);
      assert.ok(own.length >= 8, `${p.dir}: ${own.length} numbers for ${g} gallons`);
      assert.match(p.disk, new RegExp(`<h1>[^<]*${g} gallon`));
    }
    const hub = pages.find((p) => p.dir === 'tubkeeper/dose/');
    for (const g of [200, 250, 300, 350, 400, 450, 500, 600, 700]) {
      const fns = new Set(MARKS(hub.disk).filter((m) => m.args.gallons === g).map((m) => m.fn));
      assert.equal(fns.size, 5, `hub chart row for ${g} gallons`);
    }
  });

  it('at least one number was checked per page', () => assert.ok(total > pages.length));
});

describe('the pages', () => {
  it('on disk are exactly what the generator writes', () => {
    for (const p of pages) assert.equal(p.disk.replace(EMBED_BOX, ''), p.html, `${p.dir} is stale or was edited by hand; re-run scripts/tubkeeper-dose.mjs`);
  });

  it('there are 25 to 45 of them, and every size page has a real query behind it', () => {
    assert.ok(pages.length >= 25 && pages.length <= 45, `${pages.length} pages`);
    for (const [job, sizes] of Object.entries(DATA.sizes))
      for (const g of sizes) assert.ok(DATA.queries.some((q) => q.job === job && q.size === g), `${job} ${g}: no query`);
  });

  for (const p of pages) {
    it(`${p.dir}: FAQPage data matches the visible questions; Play link tagged`, () => {
      const ld = JSON.parse(p.disk.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
      assert.equal(ld['@type'], 'FAQPage');
      const faq = p.disk.split('<h2>Questions</h2>')[1].split('<h2>')[0];
      const qs = [...faq.matchAll(/<h3>([\s\S]*?)<\/h3>\s*<p>([\s\S]*?)<\/p>/g)].map((m) => [text(m[1]).replace(/&rsquo;/g, '’'), text(m[2]).replace(/&rsquo;/g, '’').replace(/&ndash;/g, '–').replace(/&deg;/g, '°')]);
      assert.ok(qs.length >= 3);
      assert.deepEqual(ld.mainEntity.map((e) => [e.name.replace(/'/g, '’'), e.acceptedAnswer.text]), qs);
      const slug = p.dir.replace(/\/$/, '').split('/').join('-');
      assert.ok(p.disk.includes(`utm_campaign%3D${slug}"`), `${p.dir}: Play link not tagged ${slug}`);
      assert.ok(/Not affiliated with/.test(p.disk));
      assert.ok(p.disk.includes('Add it, run the jets 15 minutes, test again.'));
      assert.ok(p.disk.includes('<form class="calc"'));
      assert.ok(!/adsbygoogle|googletagmanager|gtag\(|analytics|amzn|amazon\.com|tag=/.test(p.disk), `${p.dir}: tracking or affiliate code`);
    });
  }
});
