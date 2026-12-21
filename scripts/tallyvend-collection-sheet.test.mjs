/**
 * /tallyvend/collection-sheet/: the sums, odd input, the worked example, the
 * sheet's layout, and a form that sends and stores nothing.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { it } from 'node:test';

import { COLUMNS, addUp, amount, parseAmount, parseCount, readRow } from '../assets/tallyvend/collection-sheet.js';

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const html = read('tallyvend/collection-sheet/index.html');
const script = read('assets/tallyvend/collection-sheet.js');
const form = html.slice(html.indexOf('<form'), html.indexOf('</form>'));
const plain = (s) => s.replace(/<[^>]+>/g, '').replace(/&rsquo;/g, "'").replace(/\s+/g, ' ').trim();

it('reads amounts and counts the way people type them', () => {
  for (const [typed, cents] of [['12', 1200], ['$1,234.50', 123450], [' 4512.25 ', 451225], ['.5', 50], ['12.', 1200], ['0', 0], ['12,345', 1234500]]) {
    assert.equal(parseAmount(typed), cents, typed);
  }
  for (const typed of ['', '  ', '$', undefined, null]) assert.equal(parseAmount(typed), null);
  for (const typed of ['abc', '-5', '1.2.3', '12,5', '1e5', '1.234', '.', ',', 'NaN', 'Infinity', '9'.repeat(13)]) {
    assert.ok(Number.isNaN(parseAmount(typed)), typed);
  }
  assert.equal(parseCount('24'), 24);
  assert.equal(parseCount(''), null);
  for (const typed of ['2.5', '-1', 'two', '1e3']) assert.ok(Number.isNaN(parseCount(typed)), typed);
});

it('bad and empty boxes never break a total', () => {
  const { rows, totals } = addUp([
    { before: '100', now: '150.10', cash: '50.10', card: 'x', loaded: '10', removed: '' },
    { before: '', now: '20', cash: '0.20', card: '', loaded: 'ten', removed: '1' },
    {},
  ]);
  assert.deepEqual(totals, { change: 5010, cash: 5030, card: null, loaded: 10, removed: 1, sales: 5030 });
  assert.deepEqual(rows.map((r) => r.bad), [['card'], ['loaded'], []]);
  assert.deepEqual(Object.values(addUp([{}, {}]).totals), [null, null, null, null, null, null]);
});

it('a meter that went down gives no difference and is flagged', () => {
  const r = readRow({ before: '500', now: '20', cash: '30' });
  assert.deepEqual([r.change, r.gap, r.meterDown], [null, null, true]);
});

it('every amount in the worked example is right', () => {
  const shown = (key) => {
    const all = [...html.matchAll(new RegExp(`data-calc="${key.replace('.', '\\.')}">([^<]+)<`, 'g'))].map((m) => m[1]);
    assert.ok(all.length, key);
    assert.equal(new Set(all).size, 1, `${key} differs between places`);
    return all[0];
  };
  const row = (m) => Object.fromEntries(['before', 'now', 'cash', 'card'].map((k) => [k, shown(`${m}.${k}`)]));
  const { rows: [snack, drink], totals } = addUp([row('snack'), row('drink')]);
  assert.equal(drink.gap, 0, 'the drink machine matches its meter');
  const fee = Math.round(totals.card * 0.06);
  const want = {
    'snack.change': snack.change, 'drink.change': drink.change, 'snack.short': -snack.gap,
    'total.change': totals.change, 'total.cash': totals.cash, 'total.card': totals.card, 'total.sales': totals.sales,
    'gross.commission': Math.round(totals.sales * 0.15),
    'net.fee': fee, 'net.sales': totals.sales - fee, 'net.commission': Math.round((totals.sales - fee) * 0.15),
  };
  for (const [key, cents] of Object.entries(want)) assert.equal(shown(key), amount(cents), key);
  const checked = new Set([...Object.keys(want), ...['snack', 'drink'].flatMap((m) => ['before', 'now', 'cash', 'card'].map((k) => `${m}.${k}`))]);
  for (const [, key] of html.matchAll(/data-calc="([^"]+)"/g)) assert.ok(checked.has(key), `${key} is not checked`);
});

it('has at least 12 rows with every column, a totals row and signature lines', () => {
  const rows = form.slice(form.indexOf('<tbody>'), form.indexOf('</tbody>')).match(/<tr>.*<\/tr>/g);
  assert.ok(rows.length >= 12);
  rows.forEach((tr, i) => {
    for (const key of ['machine', ...Object.keys(COLUMNS), 'notes']) assert.ok(tr.includes(`data-col="${key}"`), `row ${i + 1}: ${key}`);
    assert.equal((tr.match(/<input/g) ?? []).length, (tr.match(new RegExp(`aria-label="Row ${i + 1}, `, 'g')) ?? []).length);
  });
  for (const key of ['change', 'cash', 'card', 'loaded', 'removed', 'sales']) assert.ok(form.includes(`data-total="${key}"`), key);
  assert.match(form, /\(signature\)/);
});

it('sends and stores nothing', () => {
  assert.doesNotMatch(form, /\b(action|method|name)=|type="submit"/);
  assert.doesNotMatch(script + html, /fetch\(|XMLHttpRequest|sendBeacon|WebSocket|localStorage|sessionStorage|indexedDB|document\.cookie|new Image/);
});

it('the questions in the structured data are the ones on the page, and the only price is Pro\'s', () => {
  const faq = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
  const section = html.slice(html.indexOf('<section id="faq">'));
  const onPage = [...section.matchAll(/<h3>(.*?)<\/h3>\s*<p>(.*?)<\/p>/g)].map((m) => [plain(m[1]), plain(m[2])]);
  assert.deepEqual(faq.mainEntity.map((q) => [q.name, q.acceptedAnswer.text]), onPage);
  assert.deepEqual([...new Set([...html.matchAll(/US\$([\d.]+)/g)].map((m) => m[1]))], ['9.99']);
  assert.ok(read('tallyvend/index.html').includes('href="/tallyvend/collection-sheet/"'));
});
