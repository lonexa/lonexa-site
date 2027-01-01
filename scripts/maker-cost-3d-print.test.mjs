/**
 * /maker-cost/3d-print-pricing-calculator/: the calculator matches sums done by
 * hand, every amount on the page is what it returns, and nothing is sent.
 * (scripts/maker-cost-crochet.test.mjs checks that the app's code is current.)
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';

import { FIELDS, pricePrint } from '../assets/maker-cost/3d-print.js';

const DIR = 'maker-cost/3d-print-pricing-calculator/';
const read = (f) => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const page = read(DIR + 'index.html');
const EXAMPLES = JSON.parse(read('data/maker-cost-3d-print-examples.json'));
const ETSY = JSON.parse(read('data/maker-cost-etsy-fees.json')).us;
const run = (change = {}) => pricePrint({ ...EXAMPLES.base, ...change });
const usd = (c) => '$' + (Math.round(c) / 100).toFixed(2);
const text = (h) => h.replace(/<[^>]+>/g, '').replace(/&rsquo;/g, '’').replace(/&amp;/g, '&').trim();
const near = (a, b) => assert.ok(Math.abs(a - b) < 0.001, `${a} is not ${b}`);
const etsyFees = (p) => ETSY.listingCents + Math.round((p * ETSY.transactionPct) / 100) + Math.round((p * ETSY.processingPct) / 100 + ETSY.processingFixedCents);

describe('3D print pricing calculator', () => {
  it('matches the example worked out by hand', () => {
    const r = run();
    near(r.filamentOnly, 160); // 2000 / 1000 x 80
    near(r.filament, 160 / 0.9);
    near(r.power, (0.1 * 19 * 5) / 0.9); // 0.1 kW x 19 cents x 5 hours
    near(r.wear, (10 * 5) / 0.9); // $400 / 4000 h = 10 cents an hour
    near(r.printer, r.power + r.wear);
    near(r.time, 250); // 10 minutes at $15
    near(r.extras, 75);
    assert.equal(r.cost, 569); // 177.78 + 66.11 + 250 + 75
    assert.equal(r.price, 1138);
    assert.equal(r.profit, 931);
    assert.equal(r.etsyFees, 20 + 98 + 70);
    assert.equal(r.etsyProfit, 1500 - 188 - 569);
  });

  it('the Etsy price is the lowest that keeps the same profit after the fees on file', () => {
    for (const ex of Object.values(EXAMPLES)) {
      const r = run(ex);
      const keeps = (p) => p - etsyFees(p) - r.cost;
      assert.ok(keeps(r.etsyPrice) >= r.price - r.cost);
      assert.ok(keeps(r.etsyPrice - 1) < r.price - r.cost);
    }
  });

  it('shares a full plate between its pieces, and counts minutes as part of the hours', () => {
    const r = run(EXAMPLES.plate);
    near(r.filament, (320 * 2) / 0.9 / 4);
    near(r.time, (20 / 60) * 1500 / 4);
    near(r.printer, (11.9 * 18) / 0.9 / 4);
    near(r.extras, 75);
    near(run({ hours: '4', minutes: '60' }).printer, run().printer);
    near(run({ hours: '', minutes: '90' }).printer, run({ hours: '1.5' }).printer);
  });

  const marks = [...page.matchAll(/<(\w+)[^>]*\bdata-calc="(\w+)\.(\w+)"[^>]*>(.*?)<\/\1>/g)];
  it('marks every example amount', () => assert.ok(marks.length >= 28, marks.length + ' marks'));
  for (const [, , ex, key, inner] of marks) {
    it(ex + '.' + key + ' = ' + inner, () => assert.equal(inner, usd(run(EXAMPLES[ex])[key])));
  }

  it('every other dollar amount on the page is known', () => {
    const r = run();
    const known = [r.cost, r.price, r.filamentOnly, r.threeTimes, r.printer * 0.9 / 5].map(usd).concat(['$400', '$6.99']);
    const rest = page.slice(page.indexOf('<body')).replace(/<(\w+)[^>]*\bdata-calc=[^>]*>.*?<\/\1>/g, '');
    for (const [amount] of rest.matchAll(/\$\d[\d,.]*\d/g)) assert.ok(known.includes(amount), amount);
    assert.ok(r.threeTimes < r.cost, 'three times the filament is less than the cost');
    assert.ok(r.time > r.filament, 'your time costs more than the filament');
    assert.equal(Math.round(80 / 0.9), 89);
    const costs = Object.keys(EXAMPLES).map((k) => run(EXAMPLES[k]).cost);
    assert.equal(Math.min(...costs), run(EXAMPLES.plate).cost, 'filling the plate is cheapest');
  });

  it('the form starts on the example', () => {
    for (const [name] of FIELDS) assert.ok(page.includes('name="' + name + '" type="text" inputmode="decimal" value="' + EXAMPLES.base[name] + '"'), name);
  });

  it('refuses bad boxes and names them; empty costs are zero', () => {
    for (const [name, label] of FIELDS) for (const bad of ['x', '-1', '1e5']) assert.ok(run({ [name]: bad }).error?.startsWith(label), name + ' ' + bad);
    for (const pieces of ['', '0', '2.5']) assert.match(run({ pieces }).error, /whole number/);
    for (const failed of ['100', '150']) assert.match(run({ failed }).error, /below 100/);
    assert.match(run({ spoolGrams: '' }).error, /Grams on the spool/);
    assert.match(run({ life: '0' }).error, /Hours you expect/);
    assert.equal(run({ printer: '', life: '' }).wear, 0);
    assert.equal(run({ market: '' }).profit, null);
    assert.equal(run({ market: '' }).etsyProfit, null);
    assert.ok(run({ market: '5' }).profit < 0);
    const empty = pricePrint({ pieces: '1' });
    assert.equal(empty.cost, 0);
    for (const n of Object.values(empty)) assert.ok(n === null || Number.isFinite(n));
  });

  it('sends and stores nothing', () => {
    assert.doesNotMatch(page + read('assets/maker-cost/3d-print.js'), /fetch\(|XMLHttp|WebSocket|sendBeacon|localStorage|sessionStorage|indexedDB|document\.cookie|\saction=/);
  });

  it('FAQ structured data matches the visible questions', () => {
    const ld = JSON.parse(page.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
    const shown = [...page.split('<section id="faq">')[1].split('</section>')[0].matchAll(/<h3>(.*?)<\/h3>\s*<p>(.*?)<\/p>/gs)].map(([, q, a]) => [text(q), text(a)]);
    assert.equal(shown.length, 6);
    assert.deepEqual(ld.mainEntity.map((e) => [e.name, e.acceptedAnswer.text]), shown);
  });

  it('every outside link is a listed source, and there is one tagged Play button', () => {
    const [words, sources] = page.slice(page.indexOf('<body')).split('<section id="sources">');
    const out = [...words.matchAll(/<a [^>]*href="(https:[^"]+)"/g)].map((m) => m[1]);
    const play = out.filter((u) => u.includes('play.google.com'));
    assert.equal(play.length, 1);
    assert.ok(play[0].endsWith('utm_campaign%3Dmaker-cost-3d-print-pricing-calculator'));
    for (const u of out.filter((x) => !play.includes(x))) assert.ok(sources.includes('href="' + u + '"'), u);
  });

  it('fits a search result, is in the sitemap and is linked', () => {
    assert.ok(page.match(/<title>(.*?) \| Lonexa<\/title>/)[1].length <= 65);
    assert.ok(page.match(/name="description" content="(.*?)"/)[1].length <= 170);
    assert.ok(read('sitemap.xml').includes('<loc>https://lonexa.ai/' + DIR + '</loc>'));
    for (const f of ['maker-cost/index.html', 'maker-cost/etsy-fees-2027/index.html', 'guides/index.html']) assert.ok(read(f).includes('href="/' + DIR + '"'), f);
  });
});
