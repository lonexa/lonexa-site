/** /llms.txt and /llms-full.txt list what is live, link only pages that exist, and repeat the pages' own words. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';

import { TOPICS } from '../data/guides.mjs';
import { plain, renderLlms } from './llms.mjs';

const file = (p) => new URL(`../${p}`, import.meta.url);
const read = (path) => (existsSync(file(`${path.slice(1)}index.html`)) ? readFileSync(file(`${path.slice(1)}index.html`), 'utf8') : null);
const short = readFileSync(file('llms.txt'), 'utf8');
const full = readFileSync(file('llms-full.txt'), 'utf8');

test('every lonexa.ai link has a page behind it that search may show', () => {
  for (const [, path] of `${short}\n${full}`.matchAll(/https:\/\/lonexa\.ai(\/[^\s)]*)/g)) {
    if (path.endsWith('.txt')) { assert.ok(existsSync(file(path.slice(1))), path); continue; }
    const html = read(path);
    assert.ok(html, path);
    assert.doesNotMatch(html, /name="robots"\s+content="[^"]*noindex/i, path);
  }
});

test('apps that are not on Google Play are left out', () => {
  const app = TOPICS[0].app;
  assert.ok(short.includes(`https://lonexa.ai/${app}/`));
  const out = renderLlms({ hidden: new Set([app]), read });
  assert.ok(!`${out.short}${out.full}`.includes(`https://lonexa.ai/${app}/`));
  assert.ok(!short.includes('/nanny-payday/'));
});

test('no HTML or unread entities are left in the text', () => {
  assert.doesNotMatch(short + full, /<\/?[a-z][^>]*>|&[a-z]+\d*;|&#\d+;/i);
  assert.equal(plain('A&nbsp;&amp;&#39;s <b>x</b>'), "A &'s x");
});

test('apps about government rules keep their disclaimer', () => {
  for (const app of ['Daycare Dollars', 'Work Months', 'Repair Count']) assert.match(full, new RegExp(`Disclaimer: ${app} is not a government app`));
});
