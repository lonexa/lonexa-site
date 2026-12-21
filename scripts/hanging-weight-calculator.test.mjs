/**
 * /hanging-weight/half-beef-cost/: the calculator runs the app's code, every
 * example is what that code returns, every USDA price is the one in the data
 * file, and the page stays out of search until the app is on Google Play.
 */
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

import { lb, money, parseMoney } from '../assets/hanging-weight/domain/numbers.js';
import { SPECIES } from '../assets/hanging-weight/domain/species.js';
import { priceShare } from '../assets/hanging-weight/half-beef.js';
import { FILES, browserFile } from './hanging-weight-calculator.mjs';

const ROOT = new URL('../', import.meta.url);
const read = (f) => readFileSync(new URL(f, ROOT), 'utf8');
const DIR = 'hanging-weight/half-beef-cost/';
const page = read(`${DIR}index.html`);
const usda = JSON.parse(read('data/hanging-weight-prices.json'));
const APP = fileURLToPath(new URL('../lonexa-hanging-weight/', ROOT));
const text = (h) => h.replace(/<[^>]+>/g, '').replace(/&rsquo;/g, "'").replace(/&amp;/g, '&').trim();
const dollars = (n) => `$${n.toFixed(2)}`;

const base = { weight: '720', weightIs: 'hanging', killFee: String(usda.slaughter[2]), cutWrap: String(usda.processing[2]), processing: 'buyer', takeHomePct: '62' };
const EXAMPLES = {
  quarter: { ...base, units: '12', price: String(usda.hanging.quarter[2]) },
  half: { ...base, units: '24', price: String(usda.hanging.half[2]) },
  whole: { ...base, units: '48', price: String(usda.hanging.whole[2]) },
  halfIncluded: { ...base, units: '24', price: String(usda.included.half[2]), processing: 'included' },
  halfBoneIn: { ...base, units: '24', price: String(usda.hanging.half[2]), takeHomePct: '75' },
  live: { ...base, units: '48', price: String(usda.hanging.whole[2]), weight: '1200', weightIs: 'live' },
};
const line = (r, label) => money(r.lines.find((l) => l.label === label).cents);
const SHOWN = {
  share: (r) => lb(r.shareLb),
  hanging: (r) => lb(r.shareLb),
  weight: (_r, ex) => lb(Number(ex.weight) * 100),
  takeHome: (r) => lb(r.takeHomeLb),
  meat: (r) => line(r, 'Meat'),
  kill: (r) => line(r, 'Kill fee'),
  cut: (r) => line(r, 'Cut and wrap'),
  total: (r) => money(r.total),
  perLb: (r) => money(r.perLb),
};

describe('hanging weight calculator', () => {
  for (const f of FILES) {
    it(`${f}.ts is the app's file byte for byte`, { skip: !existsSync(APP) && 'app repo not checked out' }, () => {
      assert.equal(read(`scripts/hanging-weight/${f}.ts`), execFileSync('git', ['show', `origin/main:src/domain/${f}.ts`], { cwd: APP, encoding: 'utf8' }));
    });
    it(`the browser's ${f}.js is current`, () => assert.equal(read(`assets/hanging-weight/domain/${f}.js`), browserFile(f)));
  }

  it("gives the app's own example: half of 742 lb at $4.75 is $1,762.25", () => {
    const r = priceShare({ units: '24', price: '4.75', weight: '742', takeHomePct: '62' });
    assert.deepEqual([r.total, r.shareLb, r.takeHomeLb], [176225, 37100, 23002]);
  });

  const marks = [...page.matchAll(/<(\w+)[^>]*\bdata-calc="(\w+)\.(\w+)"[^>]*>(.*?)<\/\1>/g)];
  it('reads every marked example', () => assert.equal(marks.length, page.match(/data-calc=/g).length));
  for (const [, , ex, key, inner] of marks) {
    it(`${ex}.${key} = ${inner}`, () => assert.equal(inner, SHOWN[key](priceShare(EXAMPLES[ex]), EXAMPLES[ex])));
  }

  const prices = [...page.matchAll(/data-usda="(\w+)\.(\w+)">(.*?)</g)];
  it('every USDA price is the one in the data file', () => {
    assert.ok(prices.length >= 8, `${prices.length} prices`);
    for (const [, kind, size, inner] of prices) assert.equal(inner, dollars(usda[kind][size][2]), `${kind}.${size}`);
    assert.ok(page.includes(`href="${usda.url}"`));
    assert.ok(page.includes(`Kill fee $${usda.slaughter[2]} a head and cut and wrap at ${dollars(usda.processing[2])}`));
  });

  it('no dollar figure is typed without a source', () => {
    const known = new Set([...prices.map((m) => m[3]), ...marks.map((m) => m[4]), `$${usda.slaughter[2]}`, dollars(usda.processing[2])]);
    for (const [d] of page.matchAll(/\$\d[\d,]*(?:\.\d\d)?/g)) assert.ok(known.has(d), d);
  });

  it('the pounds in the questions are right', () => {
    const at = (ex, pct) => Math.round(priceShare({ ...EXAMPLES[ex], takeHomePct: pct }).takeHomeLb / 100);
    assert.deepEqual([at('half', '62'), at('quarter', '62'), at('quarter', '75')], [223, 112, 135]);
    assert.equal(Math.round((470 / 756) * 100), 62);
  });

  it("the form starts on the half example and the app's take-home percentage", () => {
    const value = (n) => page.match(new RegExp(`name="${n}"[^>]*value="([^"]*)"`))[1];
    const chosen = (n) => page.match(new RegExp(`name="${n}">.*?<option value="([^"]*)" selected`))[1];
    for (const n of ['price', 'killFee', 'cutWrap']) assert.equal(parseMoney(value(n)), parseMoney(EXAMPLES.half[n]), n);
    assert.deepEqual([value('weight'), chosen('units'), chosen('weightIs'), chosen('processing')], ['720', '24', 'hanging', 'buyer']);
    assert.equal(value('takeHomePct'), String(SPECIES.beef.takeHomePct));
  });

  it('who bills the fees changes who is paid, not the total', () => {
    const buyer = priceShare(EXAMPLES.half);
    const farm = priceShare({ ...EXAMPLES.half, processing: 'farm' });
    assert.equal(buyer.toFarm + buyer.toButcher, buyer.total);
    assert.deepEqual([farm.total, farm.toFarm, farm.toButcher], [buyer.total, buyer.total, 0]);
    assert.equal(priceShare({ ...EXAMPLES.half, processing: 'included' }).total, buyer.toFarm);
  });

  it('a live weight gives an estimate, and says so', () => {
    const r = priceShare(EXAMPLES.live);
    assert.equal(r.guess, true);
    assert.equal(r.total, priceShare(EXAMPLES.whole).total);
    assert.equal(priceShare(EXAMPLES.half).guess, false);
  });

  it('refuses empty, bad and impossible input', () => {
    assert.ok(priceShare({}).error);
    const bad = [{ units: '7' }, { weight: '' }, { weight: '0' }, { weight: 'heavy' }, { weight: '-5' }, { price: '' }, { price: '5.855' }, { killFee: 'x' }, { takeHomePct: '' }, { takeHomePct: '0' }, { takeHomePct: '101' }];
    for (const b of bad) assert.ok(priceShare({ ...EXAMPLES.half, ...b }).error, JSON.stringify(b));
    const noFees = priceShare({ ...EXAMPLES.half, killFee: '', cutWrap: '' });
    assert.deepEqual([noFees.total, noFees.toButcher], [210600, 0]);
    assert.equal(priceShare({ ...EXAMPLES.half, weight: '0.01' }).error, undefined);
  });

  it('FAQ structured data matches the visible questions', () => {
    const ld = JSON.parse(page.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
    const seen = [...page.split('<section id="faq">')[1].split('</section>')[0].matchAll(/<h3>(.*?)<\/h3>\s*<p>(.*?)<\/p>/gs)].map(([, q, a]) => [text(q), text(a)]);
    assert.deepEqual(ld.mainEntity.map((e) => [e.name, e.acceptedAnswer.text]), seen);
  });

  it('is out of search, unlinked and without a Play button until the app is live', () => {
    const live = /slug: 'hanging-weight',\s*play: 'live'/.test(read('build.mjs'));
    assert.equal(/<meta name="robots" content="noindex">/.test(page), !live, 'noindex');
    assert.equal(read('sitemap.xml').includes(`<loc>https://lonexa.ai/${DIR}</loc>`), live, 'sitemap');
    if (live) return;
    assert.ok(!page.includes('play.google.com'), 'has a Play link');
    for (const f of ['index.html', 'legal/index.html', 'hanging-weight/privacy/index.html', 'hanging-weight/terms/index.html']) {
      assert.ok(!read(f).includes(`/${DIR}`), `${f} links to the page`);
    }
  });
});
