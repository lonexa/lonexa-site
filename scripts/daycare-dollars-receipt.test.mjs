/**
 * /daycare-dollars/fsa-receipt/: the app's disclaimer, official sources only,
 * the five receipt items in the template, and a form that sends nothing.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { it } from 'node:test';

import * as R from './daycare-dollars/rules.ts';

const html = readFileSync(new URL('../daycare-dollars/fsa-receipt/index.html', import.meta.url), 'utf8');
const body = html.slice(html.indexOf('<body'));
const text = body.replace(/<[^>]+>/g, ' ').replace(/&rsquo;/g, "'").replace(/\s+/g, ' ');

it('shows the DISCLAIMER word for word before the h1', () => {
  assert.ok(body.slice(0, body.indexOf('<h1')).includes(R.DISCLAIMER));
});

it('sources are .gov pages, three of them the app\'s own', () => {
  const section = html.slice(html.indexOf('<section id="sources">'));
  const urls = [...section.slice(0, section.indexOf('</section>')).matchAll(/href="([^"]+)"/g)].map((m) => m[1]);
  assert.equal(urls.length, 8);
  for (const u of urls) assert.match(u, /^https:\/\/www\.(irs|govinfo|fsafeds)\.gov\//);
  for (const k of ['pub503', 'form2441', 'cafeteriaRegs']) assert.ok(urls.includes(R.SOURCE_URLS[k]), k);
  // Every FSAFEDS page linked in the text is listed as a source.
  for (const [, u] of html.matchAll(/href="(https:\/\/www\.fsafeds\.gov[^"]*)"/g)) assert.ok(urls.includes(u), u);
});

it('the age limit is the app\'s, and the only price is Pro\'s', () => {
  assert.ok(text.includes(`child under ${R.CHILD_AGE_LIMIT}`));
  assert.deepEqual([...html.matchAll(/\$(\d[\d,.]*\d)/g)].map((m) => m[1]), ['5.99']);
  assert.match(text, /one US\$5\.99 payment, not a subscription/);
});

it('the template has every item, labelled, and sends and stores nothing', () => {
  const form = html.slice(html.indexOf('<form'), html.indexOf('</form>'));
  for (const id of ['provider', 'address', 'child', 'type', 'from', 'to', 'cost']) {
    assert.ok(form.includes(`for="r-${id}"`) && form.includes(`id="r-${id}"`), id);
  }
  assert.doesNotMatch(form, /\b(action|name)=|type="submit"/);
  assert.doesNotMatch(html, /fetch\(|localStorage|sendBeacon|<script src/);
});
