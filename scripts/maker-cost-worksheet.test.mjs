/**
 * /maker-cost/pricing-worksheet/: the sums are the app's, the example and the
 * rates on the page are what that code returns, odd input, the sheet's layout,
 * and a form that sends and stores nothing.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

import { PRESETS, amount, cents, number, percent, workOut } from '../assets/maker-cost/worksheet.js';
import { costOf, suggestedPrice } from './maker-cost/cost.ts';
import { CHANNELS, DEFAULT_FEE_SETTINGS, netProfit } from './maker-cost/fees.ts';

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const page = read('maker-cost/pricing-worksheet/index.html');
const script = read('assets/maker-cost/worksheet.js');
const form = page.slice(page.indexOf('<form'), page.indexOf('</form>'));
const ENTITIES = { rsquo: '’', divide: '÷', times: '×', amp: '&' };
const plain = (s) => s.replace(/<[^>]+>/g, '').replace(/&(\w+);/g, (m, e) => ENTITIES[e] ?? m).trim();

const TUMBLER = {
  materials: [
    { pack: '14.99', units: '12', used: '0.5' }, { pack: '59.99', units: '6', used: '1' },
    { pack: '12.99', units: '50', used: '1' }, { pack: '18.99', units: '25', used: '1' },
  ],
  minutes: '20', pay: '18', machineMinutes: '8', machinePay: '2', makes: '1', markup: '100',
  price: '32', shipCharged: '6.95', shipCost: '5.40', fees: PRESETS.etsy,
};

test('every amount in the example is what the sheet works out, and the inputs are the ones shown', () => {
  const r = workOut(TUMBLER);
  const want = { share: percent(r.share) };
  r.lines.forEach((c, i) => { want[`m${i}`] = `$${amount(c)}`; });
  r.feeLines.forEach((c, i) => { want[`f${i}`] = `$${amount(c)}`; });
  for (const k of 'ABCFGHIJKLM') want[k] = `$${amount(r[k])}`;
  const marks = [...page.matchAll(/data-calc="(\w+)">([^<]*)</g)];
  assert.deepEqual([...new Set(marks.map((m) => m[1]))].sort(), Object.keys(want).sort());
  for (const [, key, shown] of marks) assert.equal(shown, want[key], key);
  const example = plain(page.slice(page.indexOf('id="example"'), page.indexOf('id="fees"')));
  for (const m of TUMBLER.materials) assert.match(example, new RegExp(`\\$${m.pack} ÷ ${m.units} \\w+ × ${m.used}`));
  assert.match(example, /20 minutes at \$18 an hour/);
  assert.match(example, /8 minutes at \$2 an hour/);
  // The same product is on the app's own screenshots.
  assert.deepEqual([r.F, r.G, r.M], [1791, 3582, 1149]);
});

test('matches the app for each channel, price and batch size', () => {
  const parts = TUMBLER.materials.map((m) => ({ packPriceCents: cents(m.pack), packQty: Number(m.units), qty: Number(m.used) }));
  for (const [preset, channel] of [['etsy', 'etsy'], ['square', 'square'], ['squareOnline', 'square-online']]) {
    assert.ok(CHANNELS.some((c) => c.id === channel));
    for (const makes of [1, 3, 10]) for (const price of ['', '7.77', '32', '1,250']) {
      const cost = costOf({ parts, labourMinutes: 20, machineMinutes: 8, otherCents: 125, makes }, { labourPerHourCents: 1800, machinePerHourCents: 200 });
      const priceCents = price ? cents(price) : suggestedPrice(cost.perItem, 45);
      const app = netProfit(channel, { priceCents, shippingChargedCents: 695, shippingCostCents: 540, itemCostCents: cost.perItem }, DEFAULT_FEE_SETTINGS);
      const r = workOut({ ...TUMBLER, other: '1.25', makes: String(makes), markup: '45', price, fees: PRESETS[preset] });
      assert.deepEqual([r.E, r.F, r.J, r.K, r.M, r.share], [cost.perRun, cost.perItem, app.orderCents, app.feesCents, app.netCents, app.netPctOfOrder], `${preset} ${makes} ${price}`);
    }
  }
  const booth = workOut({ ...TUMBLER, shipCharged: '', shipCost: '', fees: PRESETS.square, booth: '60', boothSales: '30' });
  const app = netProfit('booth', { priceCents: 3200, shippingChargedCents: 0, shippingCostCents: 0, itemCostCents: 1791 }, { ...DEFAULT_FEE_SETTINGS, boothFeeCents: 6000, boothExpectedSales: 30 });
  assert.deepEqual([booth.boothFee, booth.K, booth.M], [200, app.feesCents, app.netCents]);
});

test('the rates in the table are the ones the buttons fill in', () => {
  const rows = [...page.matchAll(/<tr data-fee="(\w+)\.(\d)"><td>(.*?)<\/td><td class="num">(.*?)<\/td><td class="num">(.*?)<\/td>/g)];
  assert.equal(rows.length, Object.values(PRESETS).flat().length);
  for (const [, k, i, name, pct, fixed] of rows) assert.deepEqual({ name, pct, fixed }, PRESETS[k][i]);
  const etsy = JSON.parse(read('data/maker-cost-etsy-fees.json')).us;
  assert.deepEqual(PRESETS.etsy.map((f) => [Number(f.pct), cents(f.fixed)]), [[0, etsy.listingCents], [etsy.transactionPct, 0], [etsy.processingPct, etsy.processingFixedCents]]);
  for (const k of Object.keys(PRESETS)) assert.ok(page.includes(`data-fees="${k}"`), k);
});

test('reads numbers the way people type them', () => {
  assert.deepEqual(['1,250', '$1,250.50', '12.5', '', ' .5 '].map(cents), [125000, 125050, 1250, null, 50]);
  assert.deepEqual(['6.5%', '1,000', '', '0.5'].map(number), [6.5, 1000, null, 0.5]);
  for (const t of ['two', '-3', '1.2.3', '1e5']) assert.ok(Number.isNaN(cents(t)) && Number.isNaN(number(t)), t);
});

test('empty, half-filled and impossible boxes', () => {
  const blank = workOut({ materials: Array(8).fill({ name: '', pack: '', units: '', used: '' }), fees: Array(4).fill({ name: '', pct: '', fixed: '' }) });
  assert.deepEqual([blank.bad, blank.notes], [[], []]);
  for (const k of 'ABCDEFGHIJKLM') assert.equal(blank[k], null, k);
  const odd = workOut({ ...TUMBLER, materials: [...TUMBLER.materials, { pack: '5', units: '0', used: '1' }, { pack: 'x', units: '1', used: '1' }], makes: '0', pay: 'ten', booth: '60' });
  assert.deepEqual(odd.bad.sort(), ['makes', 'materials.5.pack', 'pay']);
  assert.deepEqual([odd.lines[4], odd.lines[5], odd.B, odd.boothFee], [null, null, null, null]);
  assert.match(odd.notes.join('\n'), /Material 5: add how many are in the pack[\s\S]*Booth fee: add how many/);
  const loss = workOut({ ...TUMBLER, price: '12' });
  assert.ok(loss.M < 0);
  assert.ok(loss.notes.includes(`At this price you lose $${amount(-loss.M)} on each one.`));
});

test('the sheet has every box the script reads, each labelled, and sends and stores nothing', () => {
  const keys = [...form.matchAll(/data-key="([^"]+)"/g)].map((m) => m[1]);
  const want = [
    ...Array.from({ length: 8 }, (_, i) => ['name', 'pack', 'units', 'used'].map((k) => `materials.${i}.${k}`)).flat(),
    ...Array.from({ length: 4 }, (_, i) => ['name', 'pct', 'fixed'].map((k) => `fees.${i}.${k}`)).flat(),
    'minutes', 'pay', 'machineMinutes', 'machinePay', 'other', 'makes', 'markup', 'price', 'shipCharged', 'shipCost', 'booth', 'boothSales',
  ];
  assert.deepEqual([...keys].sort(), want.sort());
  assert.equal([...form.matchAll(/data-key="[^"]+" aria-label="[^"]+"/g)].length, keys.length);
  for (const k of ['A', 'B', 'C', 'E', 'F', 'G', 'J', 'K', 'M', 'share', 'booth']) assert.ok(form.includes(`data-out="${k}"`), k);
  assert.doesNotMatch(form, /\b(action|method|name)=|type="submit"|\svalue="/);
  assert.doesNotMatch(script + page, /fetch\(|XMLHttpRequest|sendBeacon|WebSocket|localStorage|sessionStorage|indexedDB|document\.cookie|new Image/);
});

test('questions match their markup and their sums are right', () => {
  const faq = JSON.parse(page.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]).mainEntity;
  const section = page.slice(page.indexOf('<section id="faq">'));
  assert.deepEqual(faq.map((q) => [q.name, q.acceptedAnswer.text]), [...section.matchAll(/<h3>(.*?)<\/h3>\s*<p>(.*?)<\/p>/g)].map((m) => [plain(m[1]), plain(m[2])]));
  const r = workOut({ ...TUMBLER, booth: '60', boothSales: '30' });
  for (const c of [r.F, r.G, r.lines[0], r.boothFee]) assert.ok(plain(section).includes(`$${amount(c)}`), amount(c));
});

test('one tagged Play button, links both ways, in the sitemap', () => {
  assert.equal([...page.matchAll(/play\.google\.com/g)].length, 1);
  assert.ok(page.includes('id=ai.lonexa.makercost&amp;referrer=utm_source%3Dlonexa.ai%26utm_medium%3Dweb%26utm_campaign%3Dmaker-cost-pricing-worksheet"'));
  for (const from of ['maker-cost/', 'maker-cost/crochet-pricing-calculator/', 'maker-cost/best-craft-pricing-app/']) assert.ok(read(`${from}index.html`).includes('href="/maker-cost/pricing-worksheet/"'), from);
  assert.ok(read('sitemap.xml').includes('<loc>https://lonexa.ai/maker-cost/pricing-worksheet/</loc>'));
});

test('the blank PDF is one US Letter page, portrait', () => {
  const pdf = readFileSync(new URL('../maker-cost/pricing-worksheet/handmade-pricing-worksheet.pdf', import.meta.url), 'latin1');
  assert.equal(pdf.match(/\/Type\s*\/Page\b(?!s)/g).length, 1);
  assert.match(pdf, /\/MediaBox\s*\[\s*0 0 612 792\s*\]/);
});
