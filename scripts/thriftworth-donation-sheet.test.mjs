/**
 * /thriftworth/donation-record-sheet/: the totals, blank and odd lines, the
 * made-up example against data/thriftworth-values.json, the disclaimer, the IRS
 * sources, and a form that sends and stores nothing.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { addUp, amount, notes, parseAmount, parseCount, readLine } from '../assets/thriftworth/donation-sheet.js';
import { DISCLAIMER } from './thriftworth/sources.ts';

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const page = read('thriftworth/donation-record-sheet/index.html');
const script = read('assets/thriftworth/donation-sheet.js');
const form = page.slice(page.indexOf('<form'), page.indexOf('</form>'));
const plain = (s) => s.replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&#x27;/g, "'");
const IRS = ['https://www.irs.gov/publications/p526', 'https://www.irs.gov/publications/p561', 'https://www.irs.gov/instructions/i8283'];

test('reads amounts and counts the way people type them', () => {
  for (const [typed, cents] of [['12', 1200], ['$1,234.50', 123450], [' 3.5 ', 350], ['.5', 50], ['12.', 1200], ['0', 0], ['1.10', 110]]) assert.equal(parseAmount(typed), cents, typed);
  for (const typed of ['', '  ', '$', undefined, null]) assert.equal(parseAmount(typed), null);
  for (const typed of ['abc', '-5', '1.2.3', '12,5', '1e5', '1.234', '.', ',', 'Infinity', '9'.repeat(9)]) assert.ok(Number.isNaN(parseAmount(typed)), typed);
  assert.deepEqual(['24', ' 5 ', '1,200', '', '0'].map(parseCount), [24, 5, 1200, null, 0]);
  for (const typed of ['2.5', '-1', 'two', '1e3', '12345']) assert.ok(Number.isNaN(parseCount(typed)), typed);
});

test('the total is how many times value each, to the cent', () => {
  assert.equal(readLine({ item: 'Plates', count: '7', each: '0.10' }).total, 70);
  const { lines, items, value } = addUp([
    { item: 'Blouses', count: '5', each: '3' },
    { item: 'Plates', count: '3', each: '1.15' },
    { item: 'Sofa', count: '1', each: '$1,250.00' },
  ]);
  assert.deepEqual(lines.map((l) => l.total), [1500, 345, 125000]);
  assert.deepEqual([items, value], [9, 126845]);
  assert.equal(amount(value), '1,268.45');
  const all = addUp(Array.from({ length: 14 }, () => ({ item: 'x', count: '3', each: '0.10' })));
  assert.deepEqual([all.items, all.value], [42, 420]);
});

test('blank lines are skipped, wherever they are, and a blank sheet has no totals', () => {
  const blank = { item: '', count: '', each: '' };
  const none = addUp(Array.from({ length: 14 }, () => ({ ...blank })));
  assert.deepEqual([none.items, none.value], [null, null]);
  assert.deepEqual(notes(none.lines), []);
  assert.deepEqual(notes(addUp([{ item: '  ', count: ' ', each: ' ' }, {}]).lines), []);
  const gaps = addUp([blank, { item: 'Shirts', count: '8', each: '3' }, blank, {}, { item: 'Books', count: '10', each: '1' }]);
  assert.deepEqual([gaps.items, gaps.value], [18, 3400]);
  assert.deepEqual(notes(gaps.lines), []);
});

test('a line that can’t be added is left out and named', () => {
  const { lines, items, value } = addUp([
    { item: 'Shirts', count: '8', each: '3' },
    { item: 'Lamp', count: '1', each: '' },
    { item: 'Books', count: '', each: '1' },
    { item: 'Toys', count: '', each: '' },
    { item: 'Coat', count: 'two', each: 'ten' },
  ]);
  assert.deepEqual([items, value], [9, 2400]);
  const said = notes(lines);
  assert.deepEqual(said.map((s) => s.slice(0, 6)), ['Line 2', 'Line 3', 'Line 4', 'Line 5', 'Line 5']);
  assert.match(said[0], /value each/);
  assert.match(said[1], /how many/);
});

test('15 lines, each with every column and a label on every box', () => {
  const rows = form.slice(form.indexOf('<tbody>'), form.indexOf('</tbody>')).match(/<tr>.*<\/tr>/g);
  assert.equal(rows.length, 15);
  rows.forEach((tr, i) => {
    for (const key of ['date', 'charity', 'item', 'condition', 'count', 'each', 'how', 'receipt-yes', 'receipt-no']) assert.ok(tr.includes(`data-col="${key}"`), `line ${i + 1}: ${key}`);
    assert.equal(tr.match(/<(input|textarea)/g).length, tr.match(new RegExp(`aria-label="Line ${i + 1}, `, 'g')).length);
    assert.ok(tr.includes('data-line-total'));
  });
  assert.match(form, /data-total="items"/);
  assert.match(form, /data-total="value"/);
});

test('sends and stores nothing', () => {
  assert.doesNotMatch(form, /\b(action|method|name)=|type="submit"|\svalue="/);
  assert.doesNotMatch(script + page, /fetch\(|XMLHttpRequest|sendBeacon|WebSocket|localStorage|sessionStorage|indexedDB|document\.cookie|new Image/);
});

test('the example is marked as made up and uses the site’s Salvation Army figures', () => {
  const guide = new Map();
  for (const item of JSON.parse(read('data/thriftworth-values.json')).items) {
    for (const [source, group, name, low, high] of item.rows) if (source === 'sa') guide.set(`${group}|${name}`, [low, high]);
  }
  const example = page.slice(page.indexOf('id="example"'), page.indexOf('id="records"'));
  assert.match(example, /This example is made up/);
  const rows = [...example.matchAll(/<tr data-guide="([^"]+)">(.*?)<\/tr>/g)];
  assert.equal(rows.length, 5);
  const typed = rows.map(([, key, tr]) => {
    const [, , item, condition, count, each, total, how] = [...tr.matchAll(/<td[^>]*>(.*?)<\/td>/g)].map((m) => m[1]);
    const [low, high] = guide.get(plain(key));
    assert.ok(['Good', 'Like new'].includes(condition));
    assert.equal(parseAmount(each), 100 * (condition === 'Good' ? low : high), key);
    assert.equal(how, `Salvation Army guide, $${low} to $${high}`);
    assert.equal(parseAmount(total), readLine({ item, count, each }).total, key);
    return { item, count, each };
  });
  const { items, value } = addUp(typed);
  assert.match(example, new RegExp(`<strong>${items}</strong>.*<strong>\\$${amount(value).replace('.', '\\.')}</strong>`));
});

test('the disclaimer is word for word, before the sheet', () => {
  assert.equal(page.split(DISCLAIMER).length, 2);
  assert.ok(page.indexOf(DISCLAIMER) < page.indexOf('<form'));
});

test('every IRS link is one of the three pages read, shown in full, and listed with its edition', () => {
  const links = [...page.matchAll(/<a href="(https:\/\/www\.irs\.gov\/[^"]*)">(.*?)<\/a>/g)];
  assert.deepEqual([...new Set(links.map((m) => m[1]))].sort(), [...IRS].sort());
  for (const [, href, text] of links) assert.equal(text, href);
  const sources = page.slice(page.indexOf('id="sources"'));
  assert.match(sources, /2025 edition, for 2025 returns\): <a href="https:\/\/www\.irs\.gov\/publications\/p526"/);
  assert.match(sources, /revised December 2025\): <a href="https:\/\/www\.irs\.gov\/publications\/p561"/);
  assert.match(sources, /revised December 2025\): <a href="https:\/\/www\.irs\.gov\/instructions\/i8283"/);
  // Every point under the amounts table carries its own source.
  const records = page.slice(page.indexOf('<h3>How the $250'), page.indexOf('id="app"'));
  for (const li of records.match(/<li>.*?<\/li>/g)) assert.match(li, /https:\/\/www\.irs\.gov\//);
  assert.match(records, /the year you actually make it.*irs\.gov\/publications\/p526/);
});

test('one tagged Play button, FAQ markup that matches, and links both ways', () => {
  assert.equal([...page.matchAll(/play\.google\.com/g)].length, 1);
  assert.ok(page.includes('utm_campaign%3Dthriftworth-donation-record-sheet"'));
  const faq = JSON.parse(page.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]).mainEntity;
  const section = page.slice(page.indexOf('<section id="faq">'), page.indexOf('id="sources"'));
  assert.deepEqual(faq.map((q) => [q.name, q.acceptedAnswer.text]), [...section.matchAll(/<h3>(.*?)<\/h3>\s*<p>(.*?)<\/p>/g)].map((m) => [plain(m[1]), plain(m[2])]));
  for (const from of ['thriftworth/', 'thriftworth/itsdeductible-alternative/']) {
    assert.ok(read(`${from}index.html`).includes('href="/thriftworth/donation-record-sheet/"'), from);
    assert.ok(page.includes(`href="/${from}"`), from);
  }
  assert.ok(read('sitemap.xml').includes('<loc>https://lonexa.ai/thriftworth/donation-record-sheet/</loc>'));
});

test('the blank PDF is one US Letter page, landscape', () => {
  const pdf = readFileSync(new URL('../thriftworth/donation-record-sheet/donation-record-sheet.pdf', import.meta.url), 'latin1');
  assert.equal(pdf.match(/\/Type\s*\/Page\b(?!s)/g).length, 1);
  assert.match(pdf, /\/MediaBox\s*\[\s*0 0 792 612\s*\]/);
});
