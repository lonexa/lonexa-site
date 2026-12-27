/** /daycare-dollars/daycare-expenses-turbotax/: the example against Form 2441 worked line by line and the calculator's code, the disclaimer, the sources and the questions. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { it } from 'node:test';

import { outcome } from '../assets/daycare-dollars/fsa-vs-credit.js';
import * as R from './daycare-dollars/rules.ts';

const DIR = 'daycare-dollars/daycare-expenses-turbotax/';
const read = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const page = read(`${DIR}index.html`);
const text = (h) => h.replace(/<[^>]+>/g, '').replace(/&rsquo;/g, '’').replace(/&ldquo;/g, '“').replace(/&rdquo;/g, '”').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
const usd = (cents) => `$${(cents / 100).toLocaleString('en-US')}`;

/** The 2026 form for a joint return, two children, both parents well paid. The rate is 35% from $43,000 to $150,000. */
function form2441(box10, care) {
  const l25 = Math.min(box10, care, R.FSA_LIMIT_CENTS);
  const l31 = Math.min(Math.max(0, R.CREDIT_CAP_TWO_CENTS - l25), Math.max(0, care - l25));
  return { 12: box10, 16: care, 25: l25, 26: box10 - l25, 31: l31, 11: (l31 * R.RATE.middle) / 100 };
}

it('every example amount is Form 2441 worked line by line', () => {
  const cases = { done: form2441(500_000, 1_400_000), skipped: form2441(500_000, 0) };
  const marks = [...page.matchAll(/data-calc="(\w+)\.(\d+)">([^<]*)</g)];
  assert.equal(marks.length, 12);
  for (const [, which, line, shown] of marks) assert.equal(shown, usd(cases[which][line]), `${which} line ${line}`);
});

it('the calculator page gives the same answer for that family, and no credit with one child', () => {
  const family = { year: 2026, filing: 'mfj', kids: 2, income: 12_000_000, care: 1_400_000, pay: 7_000_000, other: 5_000_000, rate: null };
  const r = outcome(family, 500_000);
  assert.deepEqual([r.excluded, r.taxed, r.creditable, Math.round(r.credit)], [500_000, 0, 100_000, 35_000]);
  assert.equal(family.income - r.excluded, 11_500_000); // "about $115,000"
  assert.equal(outcome({ ...family, kids: 1 }, R.CREDIT_CAP_ONE_CENTS).credit, 0);
});

it('states no dollar figure that is not a rule, the example or the Pro price', () => {
  const known = [R.CREDIT_CAP_ONE_CENTS, R.CREDIT_CAP_TWO_CENTS, 500_000, 1_400_000, 11_500_000, 100_000, 35_000, 0].map(usd).concat('$5.99');
  for (const [d] of page.slice(page.indexOf('<body')).matchAll(/\$\d[\d,]*(?:\.\d+)?/g)) assert.ok(known.includes(d), d);
});

it('opens with the app’s disclaimer, and every IRS link is written out and listed under Sources', () => {
  assert.ok(page.slice(page.indexOf('<body'), page.indexOf('<h1')).includes(R.DISCLAIMER));
  const sources = page.slice(page.indexOf('<section id="sources">'));
  const links = [...page.matchAll(/<a href="(https:\/\/www\.irs\.gov\/[^"]+)">([^<]*)<\/a>/g)];
  assert.ok(links.length >= 4);
  for (const [, href, shown] of links) {
    assert.equal(shown, href);
    assert.ok(sources.includes(`<a href="${href}">`), href);
  }
  for (const [, href] of page.matchAll(/href="(https:\/\/(?:ttlc|community|support)\.[^"]+)"/g)) assert.ok(sources.includes(`href="${href}"`), href);
});

it('questions match their markup; the page is in the sitemap and linked from its sister pages', () => {
  const ld = JSON.parse(page.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
  const shown = [...page.split('<section id="faq">')[1].split('</section>')[0].matchAll(/<h3>(.*?)<\/h3>\s*<p>(.*?)<\/p>/gs)].map(([, q, a]) => [text(q), text(a)]);
  assert.deepEqual(ld.mainEntity.map((e) => [e.name, e.acceptedAnswer.text]), shown);
  assert.ok(read('sitemap.xml').includes(`<loc>https://lonexa.ai/${DIR}</loc>`));
  for (const f of ['', 'provider-statement/', 'fsa-vs-child-care-credit/']) assert.ok(read(`daycare-dollars/${f}index.html`).includes(`href="/${DIR}"`), f);
});
