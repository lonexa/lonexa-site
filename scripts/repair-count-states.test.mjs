/** /repair-count/lemon-law-by-state/: every number is the app's or the law's, the page is current, and the picker compares without concluding. */
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { it } from 'node:test';
import { fileURLToPath } from 'node:url';

import { compare, readCount } from '../assets/repair-count/lemon-law.js';
import { ADDED, CHANGES } from '../data/lemon-law-statutes.mjs';
import { FACTS, PAGE, STATES, build, daysText, picks, safetyText, visitsText, withinText } from './repair-count-states.mjs';
import { STATES as APP_STATES, UNREAD } from './repair-count/states.ts';

const ROOT = new URL('../', import.meta.url);
const read = (f) => readFileSync(new URL(f, ROOT), 'utf8');
const page = read(PAGE);
const APP = fileURLToPath(new URL('../lonexa-repair-count', ROOT));
const rule = (code) => STATES.find((s) => s.code === code);
const pick = (code) => picks().find((s) => s.code === code);

for (const f of ['states', 'engine', 'dates', 'numbers']) {
  it(`${f}.ts is the app's file byte for byte`, { skip: !existsSync(APP) && 'app repo not checked out' }, () => {
    assert.equal(read(`scripts/repair-count/${f}.ts`), execFileSync('git', ['show', `origin/main:src/domain/${f}.ts`], { cwd: APP, encoding: 'utf8' }));
  });
}

it('the page is what the generator makes', () => assert.equal(page, build(page)));

it('all 50 states and D.C. have one row each, linked to the law', () => {
  const rows = [...page.matchAll(/<tr id="([\w-]+)"><td>([^<]+)(?: <a href="#unofficial"[^>]*>&dagger;<\/a>)?<\/td>.*?data-label="Law"><a href="([^"]+)">/g)];
  assert.equal(rows.length, 51);
  assert.deepEqual(rows.map(([, , name, url]) => [name, url.replace(/&amp;/g, '&')]), STATES.map((s) => [s.name, s.url]));
  assert.deepEqual(ADDED.map((s) => s.name), UNREAD.map((s) => s.name));
  const sources = page.slice(page.indexOf('<section id="sources">')).replace(/&amp;/g, '&');
  for (const s of STATES) assert.ok(sources.includes(`<a href="${s.url}">${s.url}</a>`), s.url);
});

it('only the rows without an official text are marked', () => {
  const marked = [...page.matchAll(/<td>([^<]+) <a href="#unofficial"/g)].map(([, n]) => n);
  assert.deepEqual(marked, ['New Mexico', 'Tennessee']);
  assert.ok(page.includes('<p id="unofficial">'));
  const OFFICIAL = /\.gov$|\.us$|^(alison\.legislature\.state\.al\.us|www\.oscn\.net|www\.mainelegislature\.org)$/;
  for (const s of STATES) assert.equal(OFFICIAL.test(new URL(s.url).hostname), !s.unofficial, s.url);
});

it('a change to an app row touches only what it says', () => {
  for (const s of APP_STATES) {
    const now = STATES.find((x) => x.code === s.code);
    const numbers = ({ attempts, total, days, dayKind }) => ({ attempts, total, days, dayKind });
    assert.deepEqual(numbers(now), numbers(s), s.name);
    assert.deepEqual(Object.keys(s).filter((k) => now[k] !== s[k]), Object.keys(s).filter((k) => k in (CHANGES[s.code] ?? {})), s.name);
  }
});

// Typed from the laws, apart from the data: attempts, attempts if dangerous (b = brakes or steering), days (b = business).
const LAW = `AL 3 - 30|AK 3 - 30b|AZ 4 - 30|AR 3 1 30|CA 4 2 31|CO 3 2 24b|CT 4 2 30|DE 4 - 31|DC 4 1 30|FL 3 - 30|GA 3 1 30|HI 3 1 30b|ID 4 1b 30b|IL 4 - 30b|IN 4 - 30b|IA 3 1 30|KS 4 - 30|KY 4 - 30|LA 4 - 45|ME 3 1b 15b|MD 4 1b 30|MA 3 - 15b|MI 4 - 30|MN 4 1b 30b|MS 3 - 15b|MO 4 - 30b|MT 4 - 30b|NE 4 - 40|NV 4 - 30|NH 3 - 30b|NJ 3 1 20|NM 4 - 30b|NY 4 - 30|NC 4 - 20b|ND 4 - 30b|OH 3 1 30|OK 4 - 30b|OR 3 1 30|PA 3 - 30|RI 4 - 30|SC 3 - 30|SD 4 - 30|TN 3 - 30|TX 4 2 30|UT 4 - 30b|VT 3 - 30|VA 3 1 30|WA 4 2 30|WV 3 1 30|WI 4 - 30|WY 4 - 30b`;
it('the numbers are the ones read in each law', () => {
  const ours = STATES.map((r) => `${r.code} ${r.attempts} ${r.safety ? `${r.safety.attempts}${r.safety.what === 'brakes' ? 'b' : ''}` : '-'} ${r.days}${r.dayKind === 'calendar' ? '' : 'b'}`);
  assert.deepEqual(ours.sort(), LAW.split('|').sort());
});

it('the odd rows read as the law does', () => {
  assert.deepEqual(['CA', 'KY', 'NC', 'MA', 'NJ', 'AK'].map((c) => daysText(rule(c))), ['More than 30', '30, same defect', '20 business days, in any 12 months', '15 business days', '20', '30 business days']);
  assert.deepEqual(['OH', 'ME', 'NY'].map((c) => visitsText(rule(c))), ['3, or 8 for all defects together', '3', '4']);
  assert.deepEqual(['OH', 'ME', 'NY', 'CT'].map((c) => safetyText(rule(c))), ['1', '1, brakes or steering only', 'No lower number', '2, within 12 months, or the warranty if shorter']);
  assert.equal(withinText(rule('AR')), '24 months or 24,000 miles, whichever is later');
  assert.deepEqual(STATES.filter((s) => s.plusFinal).map((s) => `${s.name} ${s.plusFinal}`), ['Alabama all', 'Arkansas all', 'Florida all', 'Iowa all', 'Oregon danger', 'South Dakota all']);
  assert.ok(STATES.every((s) => !s.plusFinal || s.finalTry));
  assert.deepEqual([visitsText(rule('FL')), visitsText(rule('OR')), safetyText(rule('OR'))], ['3 plus a final try', '3', '1 plus a final try']);
  assert.equal(withinText(rule('NC')), 'Defect appears within 24 months or 24,000 miles; days within the factory warranty');
  assert.ok(pick('NC').lines.some((l) => l.startsWith('The defect must appear within 24 months')));
  assert.equal(daysText(rule('WA')), '30, at least 15 of them during the warranty');
  assert.equal(withinText(rule('TX')), '24 months or 24,000 miles, or the warranty if shorter');
  assert.equal(withinText(rule('TN')), '12 months, or the warranty if shorter');
  assert.equal(withinText(rule('AL')), '24 months or 24,000 miles; first visit within 12 months or 12,000 miles');
  assert.ok(!page.includes('31 days'));
  assert.deepEqual(STATES.filter((s) => s.pickupDayFree).map((s) => s.name), ['New Hampshire', 'Vermont']);
  assert.equal(FACTS.sameDefect(), 'Kentucky, Mississippi and Missouri');
  assert.equal(FACTS.three() + FACTS.fourStates() + 1, 51);
  // Typed in the page's text.
  assert.deepEqual(STATES.filter((s) => ![15, 20, 30, 31].includes(s.days)).map((s) => `${s.name} ${s.days}`), ['Colorado 24', 'Louisiana 45', 'Nebraska 40']);
  assert.deepEqual(STATES.filter((s) => s.total).map((s) => `${s.name} ${s.total}`), ['Arkansas 5', 'Kansas 10', 'Ohio 8']);
});

it('the title and heading ask the question, and the answer comes straight after', () => {
  const q = 'How many repair attempts for lemon law by state';
  assert.ok(page.includes(`<title>${q} (2027)</title>`) && page.includes(`<h1>${q}</h1>\n    <p class="lede"><strong>3 or 4 repair attempts`));
  assert.doesNotMatch(page, /noindex/);
  assert.ok(page.includes('<link rel="canonical" href="https://lonexa.ai/repair-count/lemon-law-by-state/">'));
});

it('the picker sets two counts beside the law and draws no conclusion', () => {
  assert.deepEqual([readCount(''), readCount(' 3 '), readCount('0')], [null, 3, 0]);
  for (const bad of ['-1', '2.5', 'two', '1000']) assert.ok(Number.isNaN(readCount(bad)), bad);
  assert.deepEqual(compare(pick('KY'), null, null), []);
  assert.deepEqual(compare(pick('KY'), 3, 30), ['Repairs for the same defect: you have 3, and the law says 4. That is 1 short.', 'Days in the shop for the same defect: you have 30, and the law says 30. That number is reached.']);
  assert.deepEqual(compare(pick('CA'), null, 30), ['Days in the shop: you have 30, and the law says more than 30. That is 1 short.']);
  assert.deepEqual(compare(pick('CA'), null, 31), ['Days in the shop: you have 31, and the law says more than 30. That number is reached.']);
  assert.match(compare(pick('IL'), null, 5)[0], /^Business days in the shop: /);
  assert.doesNotMatch(read('assets/repair-count/lemon-law.js'), /fetch\(|localStorage|sessionStorage|sendBeacon|innerHTML/);
});

it('opens with the disclaimer, has the one price, and is linked and in the sitemap', () => {
  const note = (h) => h.match(/<strong>Disclaimer:<\/strong> ([\s\S]*?not legal advice\.)/)[1];
  assert.equal(note(page), note(read('repair-count/index.html')));
  assert.ok(page.indexOf('gov-disclaimer') < page.indexOf('<h1'));
  for (const [, p] of page.matchAll(/US\$(\d+\.\d\d)/g)) assert.equal(p, '6.99');
  assert.ok(read('sitemap.xml').includes('<loc>https://lonexa.ai/repair-count/lemon-law-by-state/</loc>'));
  assert.ok(read('repair-count/index.html').includes('href="/repair-count/lemon-law-by-state/"'));
});
