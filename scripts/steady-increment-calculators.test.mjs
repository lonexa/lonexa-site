/**
 * /steady-increment/one-rep-max-calculator/ and /steady-increment/plate-calculator/:
 * the sums, agreement with the app, odd input, and what the pages say.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';

import { bestE1rm, e1rm } from '../assets/steady-increment/engine/rm.js';
import { calculatePlates, defaultInventory, formatPlateLoad, inventoryFrom } from '../assets/steady-increment/engine/plates.js';
import * as orm from '../assets/steady-increment/one-rep-max.js';
import * as pl from '../assets/steady-increment/plate-calculator.js';
import { convert, parseNumber, weightBox } from '../assets/steady-increment/units.js';
import { FILES, appIsHere, browserFile } from './steady-increment-calculators.mjs';

const read = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const near = (a, b, d = 0.05) => assert.ok(Math.abs(a - b) <= d, `${a} is not ${b}`);
const max = (weight, reps, left = '0', unit = 'lb') => orm.oneRepMax({ weight, reps, left, unit });
const load = (target, more = {}) => pl.plateLoad({ target, bar: '45', plates: pl.USUAL.lb, unit: 'lb', ...more });

describe('the app’s code', () => {
  for (const f of FILES) {
    it(`engine/${f}.js is current`, { skip: !appIsHere && 'app repo not checked out' }, () => {
      assert.equal(read(`assets/steady-increment/engine/${f}.js`), browserFile(f));
    });
  }
});

describe('one rep max', () => {
  it('gives the hand-worked answers for 225 x 5', () => {
    const r = max('225', '5');
    near(r.formulas.Epley, 225 * (1 + 5 / 30), 1e-9);
    near(r.formulas.Epley, 262.5);
    near(r.formulas.Brzycki, 253.1);
    near(r.formulas.Lombardi, 264.3);
    assert.equal(r.max, r.formulas.Epley);
    assert.deepEqual([r.low, r.high], [r.formulas.Brzycki, r.formulas.Lombardi]);
  });

  it('agrees with what the app stores for the same logged set', () => {
    for (const [w, reps, rir] of [[225, 5, 0], [190, 9, 2], [135, 12, 1], [102.5, 3, 0], [60, 20, 0]]) {
      const app = bestE1rm([{ weight: w, reps, rir, isWarmup: false, completedAt: 0 }]);
      assert.equal(max(String(w), String(reps), String(rir)).max, app, `${w} x ${reps} with ${rir} left`);
    }
  });

  it('a single is the max itself; the Epley row still shows what the app shows', () => {
    const r = max('225', '1');
    assert.equal(r.max, 225);
    assert.equal(r.formulas.Epley, e1rm(225, 1));
    near(r.formulas.Epley, 232.5, 1e-9);
    assert.equal(r.formulas.Brzycki, 225);
    assert.equal(r.formulas.Lombardi, 225);
    assert.ok(!max('225', '1', '2').lifted, 'a single with reps left is still an estimate');
  });

  it('warns past 10 reps, and stops past 30', () => {
    assert.doesNotMatch(orm.answerHtml(max('100', '10')), /Rough guess/);
    assert.match(orm.answerHtml(max('100', '11')), /Rough guess/);
    assert.match(orm.answerHtml(max('100', '9', '3')), /12 reps is past 10/);
    assert.ok(max('100', '30').max > 0);
    for (const reps of ['31', '37', '500']) assert.match(max('100', reps).problem, /Past 30 reps/);
    assert.match(max('100', '28', '4').problem, /Past 30 reps/);
  });

  it('says what to fix for empty, zero and bad input', () => {
    for (const w of ['', '0', '-5', 'abc', undefined, '5000']) assert.ok(max(w, '5').problem, `weight ${w}`);
    for (const r of ['', '0', '-1', '5.5', 'x', undefined]) assert.ok(max('225', r).problem, `reps ${r}`);
    assert.doesNotMatch(orm.answerHtml(max('', '')), /NaN|undefined/);
  });

  it('every working weight is loadable and never above the percentage', () => {
    const r = max('225', '5');
    assert.deepEqual(r.rows.map((x) => x.pct), [95, 90, 85, 80, 75, 70, 65, 60, 55, 50]);
    for (const row of r.rows) {
      near(row.exact, (262.5 * row.pct) / 100, 1e-9);
      assert.equal(row.load.achieved, Math.floor(row.exact / 5) * 5);
    }
    for (const row of max('100', '5', '0', 'kg').rows) assert.equal(row.load.achieved, Math.floor(row.exact / 2.5) * 2.5);
    assert.equal(max('60', '5').rows.at(-1).load, null);
    assert.match(orm.rowsHtml(max('60', '5')), /Lighter than the bar/);
  });
});

describe('plates', () => {
  it('loads exact weights the way the app does', () => {
    const app = defaultInventory('lb');
    for (let t = 45; t <= 700; t += 5) {
      const r = load(String(t));
      assert.ok(r.exact, `${t}`);
      assert.deepEqual(r.below, calculatePlates(t, app));
    }
    assert.equal(formatPlateLoad(load('225').below), '45 / 45');
    const kg = pl.plateLoad({ target: '100', bar: '20', plates: pl.USUAL.kg, unit: 'kg' });
    assert.equal(formatPlateLoad(kg.below), '25 / 15');
  });

  it('gives the loads on both sides of a weight it cannot make', () => {
    const r = load('200', { plates: [45, 25] });
    assert.equal(r.exact, false);
    assert.deepEqual([r.below.achieved, formatPlateLoad(r.below)], [195, '25 / 25 / 25']);
    assert.deepEqual([r.above.achieved, formatPlateLoad(r.above)], [225, '45 / 45']);
    const odd = load('227');
    assert.deepEqual([odd.below.achieved, odd.above.achieved], [225, 230]);
    assert.match(pl.answerHtml(odd), /can&rsquo;t make exactly 227 lb/);
  });

  it('below and above match a brute-force list of every load', () => {
    const plates = [45, 25, 10, 2.5];
    const pairs = { 45: '2', 25: '1', 10: '2', 2.5: '1' };
    const all = new Set();
    for (let a = 0; a <= 2; a++) for (let b = 0; b <= 1; b++) for (let c = 0; c <= 2; c++) for (let d = 0; d <= 1; d++) all.add(45 + 2 * (45 * a + 25 * b + 10 * c + 2.5 * d));
    const loads = [...all].sort((x, y) => x - y);
    for (let t = 45; t <= 330; t += 0.5) {
      const r = load(String(t), { plates, pairs });
      const below = loads.filter((x) => x <= t).at(-1);
      const above = loads.find((x) => x > t) ?? null;
      assert.equal(r.below.achieved, below, `${t} below`);
      assert.equal(r.exact, below === t, `${t} exact`);
      if (!r.exact) assert.equal(r.above?.achieved ?? null, above, `${t} above`);
    }
  });

  it('handles the bar alone, less than the bar, no plates and too much weight', () => {
    assert.match(pl.answerHtml(load('45')), /Just the bar/);
    const light = load('30');
    assert.equal(light.below, null);
    assert.equal(light.above.achieved, 45);
    assert.match(pl.answerHtml(light), /lighter than the empty bar/);
    const none = load('135', { plates: [] });
    assert.deepEqual([none.below.achieved, none.above], [45, null]);
    const most = load('500', { plates: [45], pairs: { 45: '2' } });
    assert.deepEqual([most.below.achieved, most.above], [225, null]);
    assert.match(pl.answerHtml(most), /the most they make/);
    assert.equal(load('135', { plates: [45], pairs: { 45: '0' } }).below.achieved, 45);
  });

  it('says what to fix for empty, zero and bad input', () => {
    for (const t of ['', '0', '-5', 'abc', undefined, '99999']) assert.ok(load(t).problem, `target ${t}`);
    for (const bar of ['', '0', 'x']) assert.ok(load('225', { bar }).problem, `bar ${bar}`);
    for (const n of ['x', '1.5', '999', '-1']) assert.ok(load('225', { pairs: { 45: n } }).problem, `pairs ${n}`);
  });
});

describe('units', () => {
  it('reads what people type', () => {
    assert.deepEqual(['225', ' 102,5 ', '1,000', '2.5', '.5'].map(parseNumber), [225, 102.5, 1000, 2.5, 0.5]);
    for (const bad of ['', '1.2.3', '-4', '1e3', 'ten', null]) assert.ok(Number.isNaN(parseNumber(bad)), String(bad));
  });

  it('converts, and switching back restores what was typed', () => {
    near(convert(100, 'kg', 'lb'), 220.462, 0.001);
    near(convert(225, 'lb', 'kg'), 102.058, 0.001);
    const box = weightBox({ lb: '225', kg: '100' });
    assert.deepEqual([box.text('lb'), box.text('kg')], ['225', '100']);
    box.type('315', 'lb');
    assert.deepEqual([box.text('kg'), box.text('lb'), box.text('kg'), box.text('lb')], ['142.9', '315', '142.9', '315']);
    box.type('', 'kg');
    assert.equal(box.text('lb'), '');
  });

  it('the same lift gives the same max in either unit', () => {
    const lb = max('220.462262', '6').max;
    near(convert(lb, 'lb', 'kg'), max('100', '6', '0', 'kg').max, 0.001);
  });
});

describe('the pages', () => {
  const pages = {
    'one-rep-max-calculator': read('steady-increment/one-rep-max-calculator/index.html'),
    'plate-calculator': read('steady-increment/plate-calculator/index.html'),
  };
  const plain = (h) => h.replace(/<[^>]+>/g, '').replace(/&rsquo;/g, '’').replace(/&times;/g, '×').replace(/&minus;/g, '−').replace(/&divide;/g, '÷');

  it('start on the answers the code gives', () => {
    const r = max('225', '5');
    for (const part of [orm.answerHtml(r), orm.rowsHtml(r), orm.formulaHtml(r)]) assert.ok(pages['one-rep-max-calculator'].includes(part));
    for (const part of [pl.answerHtml(load('225')), pl.plateBoxes('lb'), pl.pairBoxes('lb')]) assert.ok(pages['plate-calculator'].includes(part));
    const common = [...pages['plate-calculator'].matchAll(/data-load="(\d+)"><td>(\d+) lb<\/td><td>(.*?)<\/td>/g)];
    assert.equal(common.length, 10);
    for (const [, t, shown, plates] of common) assert.deepEqual([shown, plates], [t, formatPlateLoad(calculatePlates(Number(t), inventoryFrom(45, pl.USUAL.lb)))]);
  });

  for (const [slug, page] of Object.entries(pages)) {
    it(`${slug}: one tagged Play button, free, linked, nothing sent or stored`, () => {
      const links = page.match(/href="https:\/\/play\.google\.com[^"]*"/g);
      assert.equal(links.length, 1);
      assert.ok(links[0].endsWith(`steady-increment-${slug}"`));
      assert.match(page, /Every feature is free/);
      const other = Object.keys(pages).find((s) => s !== slug);
      for (const to of [`${other}/`, '', 'progressive-overload-app/', 'switch/', 'vs-hevy/', 'vs-alpha-progression/']) assert.ok(page.includes(`href="/steady-increment/${to}"`), to);
      assert.doesNotMatch(page, /\bAI\b|[Cc]oach|[Ll]anguage model/);
      assert.ok(read('sitemap.xml').includes(`<loc>https://lonexa.ai/steady-increment/${slug}/</loc>`));
      assert.ok(read('steady-increment/index.html').includes(`href="/steady-increment/${slug}/"`));
    });
    it(`${slug}: the FAQ markup matches the questions shown`, () => {
      const ld = JSON.parse(page.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
      const seen = [...page.split('<section id="faq"')[1].split('</section>')[0].matchAll(/<h3>(.*?)<\/h3>\s*<p>(.*?)<\/p>/gs)].map(([, q, a]) => [plain(q), plain(a)]);
      assert.equal(seen.length, 3);
      assert.deepEqual(ld.mainEntity.map((e) => [e.name, e.acceptedAnswer.text]), seen);
    });
  }

  it('the scripts send and store nothing', () => {
    for (const f of ['one-rep-max', 'plate-calculator', 'units']) assert.doesNotMatch(read(`assets/steady-increment/${f}.js`), /fetch|XMLHttpRequest|sendBeacon|localStorage|sessionStorage|cookie/);
  });
});
