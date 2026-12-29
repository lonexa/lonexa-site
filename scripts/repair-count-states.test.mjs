/** /repair-count/lemon-law-by-state/: every number is the app's, the page is current, and the picker compares without concluding. */
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { it } from 'node:test';
import { fileURLToPath } from 'node:url';

import { compare, readCount } from '../assets/repair-count/lemon-law.js';
import { FACTS, PAGE, build, daysText, picks, visitsText, withinText } from './repair-count-states.mjs';
import { STATES, UNREAD } from './repair-count/states.ts';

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

it('every state has a row linked to its official page, and the unread ones have none', () => {
  const rows = [...page.matchAll(/<tr id="([\w-]+)"><td><a href="([^"]+)">([^<]+)<\/a>/g)];
  assert.deepEqual(rows.map(([, , url, name]) => [name, url.replace(/&amp;/g, '&')]), STATES.map((s) => [s.name, s.url]));
  for (const u of UNREAD) assert.ok(!rows.some(([, , , name]) => name === u.name) && page.includes(u.name), u.name);
  const sources = page.slice(page.indexOf('<section id="sources">'));
  for (const s of STATES) assert.ok(sources.replace(/&amp;/g, '&').includes(`<a href="${s.url}">${s.url}</a>`), s.url);
});

it('the odd rows read as the law does', () => {
  assert.deepEqual([daysText(rule('CA')), daysText(rule('KY')), daysText(rule('NC')), daysText(rule('MA'))], ['More than 30', '30, same defect', '20 business days, in any 12 months', '15 business days']);
  assert.deepEqual([visitsText(rule('OH')), visitsText(rule('ME')), visitsText(rule('NY'))], ['3; 1 if dangerous; 8 for all defects together', '3; 1 for brakes or steering', '4']);
  assert.equal(visitsText(rule('CT')), '4; 2 if dangerous (within 12 months or 24,000 miles)');
  assert.equal(withinText(rule('AR')), '24 months or 24,000 miles, whichever is later');
  assert.equal(withinText(rule('TN')), 'Not stated on the page we read');
  assert.ok(!page.includes('31 days'));
  assert.deepEqual(STATES.filter((s) => s.pickupDayFree).map((s) => s.name), ['New Hampshire', 'Vermont']);
  assert.deepEqual(STATES.filter((s) => s.daysPerDefect).map((s) => s.name), ['Kentucky', 'Mississippi', 'Missouri']);
  assert.equal(FACTS.three() + FACTS.four(), STATES.length);
});

it('the picker sets two counts beside the page and draws no conclusion', () => {
  assert.deepEqual([readCount(''), readCount(' 3 '), readCount('0')], [null, 3, 0]);
  for (const bad of ['-1', '2.5', 'two', '1000']) assert.ok(Number.isNaN(readCount(bad)), bad);
  assert.deepEqual(compare(pick('KY'), null, null), []);
  assert.deepEqual(compare(pick('KY'), 3, 30), ['Repairs for the same defect: you have 3, and the page says 4. That is 1 short.', 'Days in the shop for the same defect: you have 30, and the page says 30. That number is reached.']);
  assert.deepEqual(compare(pick('CA'), null, 30), ['Days in the shop: you have 30, and the page says more than 30. That is 1 short.']);
  assert.deepEqual(compare(pick('CA'), null, 31), ['Days in the shop: you have 31, and the page says more than 30. That number is reached.']);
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
