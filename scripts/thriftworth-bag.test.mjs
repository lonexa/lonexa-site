/** /thriftworth/bag-of-clothes-donation-value/: every figure against data/thriftworth-values.json. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DISCLAIMER } from './thriftworth/sources.ts';

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const page = read('thriftworth/bag-of-clothes-donation-value/index.html');
const script = read('assets/thriftworth/bag.js');
const guide = new Map();
for (const item of JSON.parse(read('data/thriftworth-values.json')).items) {
  for (const [source, group, name, low, high] of item.rows) if (source === 'sa') guide.set(`${group}|${name}`, [low, high]);
}
const plain = (s) => s.replace(/&#x27;|&#39;/g, "'");

test('every calculator row carries the guide’s own low and high, and shows them', () => {
  const rows = [...page.matchAll(/<td>\$([\d.]+)<\/td><td>\$([\d.]+)<\/td><td><input [^>]*data-row="([^"]+)" data-low="([\d.]+)" data-high="([\d.]+)"/g)];
  assert.equal(rows.length, 20);
  assert.equal([...page.matchAll(/data-low=/g)].length, 20);
  for (const [, showLow, showHigh, key, low, high] of rows) {
    assert.deepEqual([Number(low), Number(high)], guide.get(plain(key)), key);
    assert.deepEqual([showLow, showHigh], [low, high], key);
  }
});

test('the example bags, their total and every sentence that quotes them add up', () => {
  const bags = [...page.matchAll(/<tr data-bag="([^"]+)"><td>[^<]*<\/td><td>([^<]*)<\/td><td>\$(\d+)<\/td><td>\$(\d+)<\/td>/g)];
  assert.equal(bags.length, 3);
  let pieces = 0, low = 0, high = 0;
  const lows = [], highs = [];
  for (const [, spec, words, l, h] of bags) {
    const parts = plain(spec).split(';').map((p) => { const [q, ...key] = p.split('|'); return [Number(q), guide.get(key.join('|'))]; });
    const count = parts.reduce((n, [q]) => n + q, 0);
    assert.deepEqual(words.match(/\d+/g).map(Number), parts.map(([q]) => q));
    assert.ok(count >= 10 && count <= 15, 'the page says 10 to 15 pieces');
    assert.equal(Number(l), parts.reduce((n, [q, r]) => n + q * r[0], 0), spec);
    assert.equal(Number(h), parts.reduce((n, [q, r]) => n + q * r[1], 0), spec);
    pieces += count; low += Number(l); high += Number(h); lows.push(Number(l)); highs.push(Number(h));
  }
  assert.match(page, new RegExp(`<tr data-total>.*${pieces} pieces.*\\$${low}<.*\\$${high}<`));
  assert.ok(page.includes(`$${Math.min(...lows)} to $${Math.max(...highs)} a bag`));
  assert.ok(page.includes(`hold ${pieces} pieces and come to $${low} at the low end`) && page.includes(`and $${high} at the high end`));
});

test('disclaimer, linked .gov sources, one tagged Play button, and nothing sent or stored', () => {
  assert.ok(page.includes(DISCLAIMER));
  const sources = page.slice(page.indexOf('id="sources"'));
  for (const url of new Set(page.match(/https:\/\/www\.irs\.gov\/[^"<]+/g))) assert.ok(sources.includes(url), url);
  assert.equal([...page.matchAll(/play\.google\.com[^"]*id=ai\.lonexa\.thriftworth[^"]*thriftworth-bag-of-clothes-donation-value"/g)].length, 1);
  assert.doesNotMatch(script, /fetch|XMLHttpRequest|sendBeacon|localStorage|sessionStorage|cookie/);
});

test('the FAQ markup says what the page says', () => {
  const faq = JSON.parse(page.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]).mainEntity;
  assert.equal(faq.length, 4);
  for (const q of faq) assert.ok(page.includes(`<h3>${q.name}</h3>\n    <p>${q.acceptedAnswer.text}</p>`), q.name);
});
