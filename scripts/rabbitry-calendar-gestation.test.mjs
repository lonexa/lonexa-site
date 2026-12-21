/**
 * /rabbitry-calendar/rabbit-gestation-calculator/: the calculator and chart run
 * the app's code, and every date and day number on the page is what it returns.
 */
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

import { DEFAULT_RULES } from '../assets/rabbitry-calendar/domain/rules.js';
import { gestation, monthChart, usDay } from '../assets/rabbitry-calendar/gestation.js';
import { FILES, browserFile } from './rabbitry-calendar-gestation.mjs';

const ROOT = new URL('../', import.meta.url);
const read = (f) => readFileSync(new URL(f, ROOT), 'utf8');
const page = read('rabbitry-calendar/rabbit-gestation-calculator/index.html');
const APP = fileURLToPath(new URL('../lonexa-rabbitry-calendar/', ROOT));
const text = (h) => h.replace(/<[^>]+>/g, '').replace(/&rsquo;/g, "'").replace(/&amp;/g, '&').trim();

describe('rabbit gestation calculator', () => {
  for (const f of FILES) {
    it(`${f}.ts is the app’s file byte for byte`, { skip: !existsSync(`${APP}src/domain/${f}.ts`) && 'app repo not checked out' }, () => {
      assert.equal(read(`scripts/rabbitry-calendar/${f}.ts`), execFileSync('git', ['show', `origin/main:src/domain/${f}.ts`], { cwd: APP, encoding: 'utf8' }));
    });
    it(`the browser's ${f}.js is current`, () => assert.equal(read(`assets/rabbitry-calendar/domain/${f}.js`), browserFile(f)));
  }

  it('day numbers on the page are the app’s', () => {
    const marks = [...page.matchAll(/data-day="(\w+)">(\d+)</g)];
    assert.ok(marks.length >= 8, `${marks.length} marks`);
    for (const [, step, n] of marks) assert.equal(Number(n), DEFAULT_RULES[step].dayOffset, step);
  });
  it('the March 18 example is right', () => {
    const r = gestation('2027-03-18');
    const marks = [...page.matchAll(/data-date="(\w+)">(\w{3})\w* (\d+)</g)];
    assert.equal(marks.length, 2);
    for (const [, step, mon, day] of marks) assert.ok(usDay(r[step]).includes(`, ${mon} ${day}, 2027`), step);
  });
  it('works out all six dates, across a leap day and a new year', () => {
    assert.deepEqual(gestation('2027-12-20'), {
      palpate: '2028-01-01', nest_box: '2028-01-17', due: '2028-01-20', late_check: '2028-01-23',
      box_out: '2028-02-07', wean: '2028-03-02', bornOn: '2028-01-20', from: '2028-01-19', to: '2028-01-22',
    });
  });
  it('counts from the real birth once she has kindled', () => {
    const r = gestation('2027-03-18', '2027-04-20');
    assert.equal(r.box_out, '2027-05-08');
    assert.equal(r.wean, '2027-06-01');
    assert.equal(r.due, '2027-04-18');
  });
  it('refuses empty and impossible dates', () => {
    for (const args of [[''], ['2027-02-30'], ['2027-03-18', '2027-03-01'], ['2027-03-18', '2027-06-01']]) assert.ok(gestation(...args).error, args.join());
  });
  it('the chart has one row per day of the month', () => {
    assert.equal(monthChart('2027-02').length, 28);
    assert.equal(monthChart('2028-02').length, 29);
    assert.equal(monthChart('2027-03').at(-1).due, '2027-05-01');
    assert.deepEqual(monthChart(''), []);
  });
  it('FAQ structured data matches the visible questions', () => {
    const ld = JSON.parse(page.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
    const shown = [...page.split('<section id="faq">')[1].matchAll(/<h3>(.*?)<\/h3>\s*<p>(.*?)<\/p>/gs)].map(([, q, a]) => [text(q), text(a)]);
    assert.ok(shown.length > 0);
    assert.deepEqual(ld.mainEntity.map((e) => [e.name, e.acceptedAnswer.text]), shown);
  });
  it('is in the sitemap and linked from /rabbitry-calendar/', () => {
    assert.ok(read('sitemap.xml').includes('<loc>https://lonexa.ai/rabbitry-calendar/rabbit-gestation-calculator/</loc>'));
    assert.ok(read('rabbitry-calendar/index.html').includes('href="/rabbitry-calendar/rabbit-gestation-calculator/"'));
  });
});
