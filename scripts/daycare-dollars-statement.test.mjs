/**
 * /daycare-dollars/provider-statement/: the disclaimer and the not-the-IRS lines, irs.gov
 * Form 2441 and Form W-10 pages as the only sources, the sums, and a form that sends nothing.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { it } from 'node:test';

import { addUp, amount, parseAmount } from '../assets/daycare-dollars/provider-statement.js';
import * as R from './daycare-dollars/rules.ts';

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const html = read('daycare-dollars/provider-statement/index.html');
const js = read('assets/daycare-dollars/provider-statement.js');
const body = html.slice(html.indexOf('<body'));
const form = html.slice(html.indexOf('<form'), html.indexOf('</form>'));
const text = body.replace(/<[^>]+>/g, ' ').replace(/&rsquo;/g, "'").replace(/&[lr]dquo;/g, '"').replace(/\s+/g, ' ');

it('says it is not the IRS before the h1 and on the printed statement', () => {
  const top = body.slice(0, body.indexOf('<h1'));
  assert.ok(top.includes(R.DISCLAIMER));
  assert.match(top, /not from the IRS, and the statement on it is not an IRS form/);
  assert.match(form, /Not an IRS form\.<\/strong>.*not made or approved by the IRS.*does not replace Form W-10/);
});

it('every government link is one of the five Form 2441 and W-10 pages, all listed and written out', () => {
  const allowed = [
    'https://www.irs.gov/pub/irs-pdf/f2441.pdf',
    'https://www.irs.gov/instructions/i2441',
    'https://www.irs.gov/forms-pubs/about-form-2441',
    'https://www.irs.gov/pub/irs-pdf/fw10.pdf',
    'https://www.irs.gov/forms-pubs/about-form-w-10',
  ];
  const start = html.indexOf('<section id="sources">');
  const section = html.slice(start, html.indexOf('</section>', start));
  const listed = [...section.matchAll(/<a href="([^"]+)">([^<]+)<\/a>/g)];
  assert.deepEqual(listed.map((m) => m[1]).sort(), [...allowed].sort());
  for (const [, url, label] of listed) assert.equal(`https://${label}`, url);
  const outside = [...body.matchAll(/href="(https:[^"]+)"/g)].map((m) => m[1]).filter((u) => !u.startsWith('https://play.google.com/'));
  for (const u of outside) assert.ok(allowed.includes(u), u);
});

it('the only dollar figure is the Pro price', () => {
  assert.deepEqual([...html.matchAll(/\$(\d[\d,.]*\d)/g)].map((m) => m[1]), ['5.99']);
  assert.match(text, /one US\$5\.99 payment, not a subscription/);
});

it('every box is labelled, and no box asks for a child\'s SSN', () => {
  const ids = [...form.matchAll(/<input id="([^"]+)" type="text"/g)].map((m) => m[1]);
  assert.equal(ids.length, 6 + 3 * 5);
  for (const id of ids) assert.ok(form.includes(`<label for="${id}">`), id);
  assert.doesNotMatch(form.slice(form.indexOf('class="child"')), /SSN|social security/i);
});

it('sends and stores nothing', () => {
  assert.doesNotMatch(form, /\baction=|type="submit"/);
  assert.doesNotMatch(html + js, /fetch\(|XMLHttpRequest|localStorage|sessionStorage|document\.cookie|sendBeacon/);
});

it('reads amounts', () => {
  assert.equal(parseAmount('$1,234.50'), 123450);
  assert.equal(parseAmount(' 12 '), 1200);
  assert.equal(parseAmount(''), null);
  for (const bad of ['12,34', '-5', '1.234', 'abc', '.']) assert.ok(Number.isNaN(parseAmount(bad)), bad);
  assert.equal(amount(123450), '$1,234.50');
});

it('adds up, and gives no total when a box is wrong', () => {
  assert.deepEqual(addUp([{ paid: '4,200.10', other: '350' }, { paid: '1800.20', other: '' }, { paid: '', other: '' }]),
    { paid: 600030, other: 35000, problem: '' });
  assert.deepEqual(addUp([{ paid: '', other: '' }]), { paid: null, other: null, problem: '' });
  const typo = addUp([{ paid: '100', other: '' }, { paid: '12x', other: '' }]);
  assert.equal(typo.paid, null);
  assert.match(typo.problem, /^Child 2:/);
  assert.match(addUp([{ paid: '100', other: '101' }]).problem, /can't be more/);
});

it('the app page and the receipt page link here', () => {
  for (const p of ['daycare-dollars/index.html', 'daycare-dollars/fsa-receipt/index.html']) {
    assert.ok(read(p).includes('href="/daycare-dollars/provider-statement/"'), p);
  }
});
