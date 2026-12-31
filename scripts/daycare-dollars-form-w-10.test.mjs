/**
 * /daycare-dollars/form-w-10/: the disclaimer first, irs.gov as the only outside source with
 * every address written out, the links both ways, and a note that sends and stores nothing.
 */
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { it } from 'node:test';

import { longDate, noteText } from '../assets/daycare-dollars/form-w-10.js';
import * as R from './daycare-dollars/rules.ts';

const url = (p) => new URL(`../${p}`, import.meta.url);
const read = (p) => readFileSync(url(p), 'utf8');
const html = read('daycare-dollars/form-w-10/index.html');
const js = read('assets/daycare-dollars/form-w-10.js');
const body = html.slice(html.indexOf('<body'));
const form = html.slice(html.indexOf('<form'), html.indexOf('</form>'));
const plain = (s) => s.replace(/<[^>]+>/g, ' ').replace(/&rsquo;/g, "'").replace(/&[lr]dquo;/g, '"').replace(/\s+/g, ' ');
const text = plain(body);

const PDF = 'https://www.irs.gov/pub/irs-pdf/fw10.pdf';
const SOURCES = [
  'https://www.irs.gov/forms-pubs/about-form-w-10',
  PDF,
  'https://www.irs.gov/instructions/i2441',
  'https://www.irs.gov/forms-pubs/about-form-2441',
  'https://www.irs.gov/publications/p503',
];

it('leads with the disclaimer', () => {
  const top = body.slice(0, body.indexOf('<h1'));
  assert.ok(top.includes(R.DISCLAIMER));
  assert.match(top, /not a government site, is not affiliated with the IRS and is not tax advice/);
});

it('lists every irs.gov source as a full URL, and links nowhere else but Google Play', () => {
  const start = html.indexOf('<section id="sources">');
  const section = html.slice(start, html.indexOf('</section>', start));
  const listed = [...section.matchAll(/<a href="([^"]+)">([^<]+)<\/a>/g)];
  assert.deepEqual(listed.map((m) => m[1]).sort(), [...SOURCES].sort());
  for (const [, href, label] of listed) assert.equal(label, href);
  const outside = [...body.matchAll(/href="(https?:[^"]+)"/g)].map((m) => m[1]).filter((u) => !u.startsWith('https://play.google.com/'));
  for (const u of outside) assert.ok(SOURCES.includes(u), u);
});

it('answers first in two sentences: what it is for, who fills in what, who keeps it', () => {
  const answer = plain(body.match(/<p class="lede" data-answer>(.*?)<\/p>/s)[1]).trim();
  assert.equal(answer.split(/(?<=\.) /).length, 2);
  for (const re of [/name, address and taxpayer ID/, /provider fills in and signs Part I/, /you fill in Part II only if/, /you keep the finished form/]) assert.match(answer, re);
  assert.match(text, /Rev\. October 2020/);
});

it('links the official PDF and hosts no copy', () => {
  assert.ok(body.includes(`<a class="cta" href="${PDF}">`));
  assert.deepEqual(readdirSync(url('daycare-dollars/form-w-10/')), ['index.html']);
  assert.ok(!existsSync(url('assets/daycare-dollars/fw10.pdf')));
});

it('the note has four labelled boxes, none for a tax ID', () => {
  const ids = [...form.matchAll(/<(?:input|textarea|select)\b[^>]*\bid="([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(ids, ['q-provider', 'q-child', 'q-year', 'q-date']);
  for (const id of ids) assert.ok(form.includes(`<label for="${id}">`), id);
  assert.doesNotMatch([...form.matchAll(/<label[^>]*>(.*?)<\/label>/g)].map((m) => m[1]).join(), /tax|SSN|social/i);
  const note = plain(form.slice(form.indexOf('id="note"')));
  for (const re of [/Your name or business name/, /Your address/, /Your taxpayer ID/, /don't send a Social Security number by text or email/, /not from the IRS and is not an IRS form/]) assert.match(note, re);
  assert.ok(note.includes(PDF));
  assert.match(text, /Never send a Social Security number by plain text or email/);
});

it('sends and stores nothing', () => {
  assert.doesNotMatch(form, /\b(action|name)=|type="submit"/);
  assert.doesNotMatch(html + js, /fetch\(|XMLHttpRequest|WebSocket|localStorage|sessionStorage|indexedDB|document\.cookie|sendBeacon|gtag|analytics|location\.|history\./);
  assert.deepEqual([...html.matchAll(/<script\b[^>]*\bsrc="([^"]+)"/g)].map((m) => m[1]), ['/assets/daycare-dollars/form-w-10.js']);
});

it('covers a refusal, other proof and tax-exempt providers', () => {
  for (const re of [/"See Attached Statement"/, /printed letterhead or printed invoice/, /Social Security card/, /Form W-4/, /"Tax-Exempt" on line 1c/, /doesn't have to give you its number/]) assert.match(text, re);
});

it('mentions the app once near the end, with its own campaign and the only price', () => {
  const play = [...body.matchAll(/href="(https:\/\/play\.google\.com[^"]+)"/g)];
  assert.equal(play.length, 1);
  assert.ok(play[0][1].endsWith('utm_campaign%3Ddaycare-dollars-form-w-10'));
  assert.ok(play[0].index > body.indexOf('id="tax-exempt"'));
  assert.deepEqual([...html.matchAll(/\$(\d[\d,.]*\d)/g)].map((m) => m[1]), ['5.99']);
});

it('links to and from the related pages', () => {
  for (const p of ['provider-statement/', 'fsa-receipt/', 'daycare-expenses-turbotax/', '']) {
    assert.ok(body.includes(`href="/daycare-dollars/${p}"`), `to ${p}`);
    assert.ok(read(`daycare-dollars/${p}index.html`).includes('href="/daycare-dollars/form-w-10/"'), `from ${p}`);
  }
  assert.ok(read('guides/index.html').includes('href="/daycare-dollars/form-w-10/"'));
});

it('writes the date and the copied note', () => {
  assert.equal(longDate('2027-01-05'), 'January 5, 2027');
  assert.equal(longDate('2027-12-31'), 'December 31, 2027');
  assert.equal(longDate(''), '');
  assert.equal(noteText([{ kind: 'p', text: ' To:\n  A ' }, { kind: 'li', text: 'x' }, { kind: 'li', text: 'y' }, { kind: 'p', text: 'z' }]), 'To: A\n\n1. x\n2. y\n\nz');
});
