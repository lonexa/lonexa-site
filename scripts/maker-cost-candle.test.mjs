/**
 * /maker-cost/candle-pricing-calculator/: the calculator matches sums done by
 * hand, every amount on the page is what it returns, and nothing is sent.
 * (scripts/maker-cost-crochet.test.mjs checks that the app's cost code is current.)
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';

import { FIELDS, priceCandle } from '../assets/maker-cost/candle.js';

const read = (f) => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const page = read('maker-cost/candle-pricing-calculator/index.html');
const EXAMPLES = JSON.parse(read('data/maker-cost-candle-examples.json'));
const run = (change = {}) => priceCandle({ ...EXAMPLES.base, ...change });
const usd = (c) => '$' + (Math.round(c) / 100).toFixed(2);
const text = (h) => h.replace(/<[^>]+>/g, '').replace(/&rsquo;/g, "'").replace(/&amp;/g, '&').trim();

describe('candle pricing calculator', () => {
  it('matches the example worked out by hand', () => {
    // Wax 2499 / 160 x 6.5 = 101.52; oil 6.5 x 6% = 0.39 oz x 1800 / 16 = 43.875; 225 + 15 + 85; 2 h x 1500 / 12 = 250.
    const r = run();
    assert.equal(r.oilOunces.toFixed(2), '0.39');
    assert.equal(r.wax.toFixed(2), '101.52');
    assert.equal(r.oil.toFixed(3), '43.875');
    assert.equal(r.supplies.toFixed(1), '470.4');
    assert.equal(r.time, 250);
    assert.equal(r.cost, 720);
    assert.equal(r.price, 1800);
    assert.equal(r.profit, 1280);
    assert.equal(Math.round(r.perHour), 9178); // (2000 - 470.4) x 12 / 2
    assert.deepEqual([r.wholesale, r.wholesaleProfit], [1000, 280]);
  });

  const marks = [...page.matchAll(/<(\w+)[^>]*\bdata-calc="(\w+)\.(\w+)"[^>]*>(.*?)<\/\1>/g)];
  it('marks every example amount', () => assert.ok(marks.length >= 25, marks.length + ' marks'));
  for (const [, , ex, key, inner] of marks) {
    it(ex + '.' + key + ' = ' + inner, () => assert.equal(inner, usd(run(EXAMPLES[ex])[key])));
  }

  it('every other dollar amount on the page is known', () => {
    const r = run();
    const known = [r.supplies, r.time, r.cost, r.price, r.wax].map(usd).concat(['$24.99', '$3.75', '$6.99']);
    const rest = page.slice(page.indexOf('<body')).replace(/<(\w+)[^>]*\bdata-calc=[^>]*>.*?<\/\1>/g, '');
    for (const [amount] of rest.matchAll(/\$\d[\d,.]*\d/g)) assert.ok(known.includes(amount), amount);
    assert.equal((2499 / 160).toFixed(1), '15.6');
  });

  it('the form starts on the example', () => {
    for (const [name] of FIELDS) assert.ok(page.includes('name="' + name + '" type="text" inputmode="decimal" value="' + EXAMPLES.base[name] + '"'), name);
  });

  it('refuses bad boxes and names them; empty costs are zero', () => {
    for (const [name, label] of FIELDS) for (const bad of ['x', '-1', '1e5']) assert.ok(run({ [name]: bad }).error?.startsWith(label), name + ' ' + bad);
    for (const makes of ['', '0', '2.5']) assert.match(run({ makes }).error, /whole number/);
    assert.match(run({ waxPack: '' }).error, /Ounces of wax/);
    assert.match(run({ oilPack: '0' }).error, /Ounces in the bottle/);
    assert.match(run({ load: '101' }).error, /Fragrance load/);
    assert.equal(run({ load: '', oilPack: '' }).oil, 0);
    assert.equal(run({ hours: '' }).perHour, null);
    assert.equal(run({ market: '' }).profit, null);
    assert.ok(run({ market: '3' }).perHour < 0);
    assert.ok(run({ market: '10' }).wholesaleProfit < 0);
  });

  it('sends and stores nothing', () => {
    assert.doesNotMatch(page + read('assets/maker-cost/candle.js'), /fetch\(|XMLHttp|WebSocket|sendBeacon|localStorage|sessionStorage|indexedDB|document\.cookie|\saction=/);
  });

  it('FAQ structured data matches the visible questions', () => {
    const ld = JSON.parse(page.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
    const shown = [...page.split('<section id="faq">')[1].matchAll(/<h3>(.*?)<\/h3>\s*<p>(.*?)<\/p>/gs)].map(([, q, a]) => [text(q), text(a)]);
    assert.equal(shown.length, 5);
    assert.deepEqual(ld.mainEntity.map((e) => [e.name, e.acceptedAnswer.text]), shown);
  });

  it('is in the sitemap and linked from /maker-cost/', () => {
    assert.ok(read('sitemap.xml').includes('<loc>https://lonexa.ai/maker-cost/candle-pricing-calculator/</loc>'));
    assert.ok(read('maker-cost/index.html').includes('href="/maker-cost/candle-pricing-calculator/"'));
  });
});
