/** Every page that gives a donation value links the ItsDeductible comparison once, and the count it gives is right. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PAGES } from '../data/app-comparisons.mjs';

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const TO = '/thriftworth/itsdeductible-alternative/';
const items = JSON.parse(read('data/thriftworth-values.json')).items;

test('each item page and the bag page link the comparison once, saying six', () => {
  for (const p of [...items.map((i) => `thriftworth/value/${i.slug}/`), 'thriftworth/bag-of-clothes-donation-value/']) {
    const html = read(`${p}index.html`);
    assert.equal(html.split(`href="${TO}"`).length, 2, p);
    assert.match(html, /Compare\s+six ItsDeductible alternatives<\/a>, ours included/, p);
  }
});

test('the value guide links it too', () => assert.ok(read('thriftworth/value/index.html').includes(`href="${TO}"`)));

test('the comparison has six rows', () => {
  assert.equal(PAGES.find((p) => p.topic === 'itsdeductible-alternative').rows.length, 6);
});
