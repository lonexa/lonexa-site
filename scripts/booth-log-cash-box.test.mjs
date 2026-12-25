/**
 * /booth-log/how-much-change-for-a-craft-fair/: every amount on the page, the
 * two calculators' sums, the FAQ markup, and forms that send and store nothing.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { it } from 'node:test';

import { breakdown, changeToBring, checkBox, customersCovered, describe } from '../assets/booth-log/cash-box.js';
import { formatCents } from '../assets/booth-log/guides/domain/money.js';

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const html = read('booth-log/how-much-change-for-a-craft-fair/index.html');
const script = read('assets/booth-log/cash-box.js');
const plain = (s) => s.replace(/<[^>]+>/g, '').replace(/&rsquo;/g, '’').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();

it('a breakdown always adds up to the amount', () => {
  for (let c = 0; c <= 5000; c++) assert.equal(breakdown(c).reduce((t, [v, n]) => t + v * n, 0), c);
});

it('change to bring adds up, and bad input gives null', () => {
  for (const [price, bill, n] of [[1200, 2000, 10], [1590, 2000, 7], [500, 5000, 3], [2000, 2000, 4]]) {
    const r = changeToBring(price, bill, n);
    assert.equal(r.totalCents, (bill - price) * n);
    assert.equal(r.mix.reduce((t, [v, k]) => t + v * k, 0), r.totalCents);
  }
  for (const bad of [[2100, 2000, 1], [0, 2000, 1], [NaN, 2000, 1], [1200, 2000, 0], [1200, 2000, 1.5]]) assert.equal(changeToBring(...bad), null);
});

it('every amount on the page is right', () => {
  const maine = [[1000, 5], [500, 5], [100, 25]];
  assert.equal(maine.reduce((t, [v, n]) => t + v * n, 0), 10000, 'the quoted mix is $100');
  const want = {};
  for (const p of [500, 800, 1000, 1200, 1500, 1800]) {
    const r = changeToBring(p, 2000, 10);
    want[`bring.${p}.each`] = formatCents(r.eachCents);
    want[`bring.${p}.mix`] = describe(r.mix);
    want[`bring.${p}.total`] = formatCents(r.totalCents);
  }
  for (const p of [800, 1200, 1500]) want[`covers.${p}`] = String(customersCovered(maine, p, 2000));
  const fifty = changeToBring(1200, 5000, 1);
  want['fifty.each'] = formatCents(fifty.eachCents);
  want['fifty.mix'] = describe(fifty.mix);
  const box = checkBox({ startCents: 8000, cashSalesCents: 17 * 1200, takenOutCents: 1000, countedCents: 26200 });
  want['check.sales'] = formatCents(17 * 1200);
  want['check.expected'] = formatCents(box.expectedCents);
  want['check.short'] = formatCents(-box.gapCents);
  const seen = new Set();
  for (const [, key, shown] of html.matchAll(/data-calc="([^"]+)">([^<]+)</g)) {
    assert.ok(key in want, `${key} is not checked`);
    assert.equal(shown, want[key], key);
    seen.add(key);
  }
  assert.deepEqual([...seen].sort(), Object.keys(want).sort());
});

it('an empty count gives the expected amount and no verdict', () => {
  assert.deepEqual(checkBox({ startCents: 100, cashSalesCents: 50, takenOutCents: 0, countedCents: null }), { expectedCents: 150, gapCents: null });
});

it('the questions in the structured data are the ones on the page', () => {
  const faq = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
  const section = html.slice(html.indexOf('<h2 id="faq">'), html.indexOf('<h2>More guides</h2>'));
  const onPage = [...section.matchAll(/<h3>(.*?)<\/h3>\s*<p>(.*?)<\/p>/g)].map((m) => [plain(m[1]), plain(m[2])]);
  assert.ok(onPage.length >= 4);
  assert.deepEqual(faq.mainEntity.map((q) => [q.name, q.acceptedAnswer.text]), onPage);
});

it('sends and stores nothing, has one Play button, and is linked from the app page and the guides', () => {
  assert.doesNotMatch(html, /<form[^>]*\b(action|method)=|type="submit"/);
  assert.doesNotMatch(script + html, /fetch\(|XMLHttpRequest|sendBeacon|WebSocket|localStorage|sessionStorage|indexedDB|document\.cookie|new Image/);
  assert.equal(html.match(/play\.google\.com/g).length, 1);
  for (const p of ['booth-log/index.html', 'booth-log/guides/index.html']) assert.ok(read(p).includes('href="/booth-log/how-much-change-for-a-craft-fair/"'), p);
});
