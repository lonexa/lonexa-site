/** /tubkeeper/how-often-to-change-hot-tub-water/: every day count against the app's own drain code. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { browserSchedule } from './tubkeeper-water-change.mjs';
import { drainPlan } from './tubkeeper/schedule.ts';
import { waterChange } from '../assets/tubkeeper/water-change.js';

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const page = read('tubkeeper/how-often-to-change-hot-tub-water/index.html');
const APP = fileURLToPath(new URL('../../lonexa-tubkeeper/', import.meta.url));

test('the schedule code is the app’s, and the browser copy is current', { skip: !existsSync(APP) && 'app repo not checked out' }, () => {
  assert.equal(read('scripts/tubkeeper/schedule.ts'), execFileSync('git', ['-C', APP, 'show', 'origin/main:src/domain/schedule.ts'], { encoding: 'utf8' }));
});
test('the browser copy matches the stripped source', () => {
  assert.equal(read('assets/tubkeeper/schedule.js'), browserSchedule());
});

test('every day count on the page is gallons ÷ 3 ÷ soakers a day, capped at 120', () => {
  const cells = [...page.matchAll(/data-gallons="(\d+)" data-soaks="(\d+)">(\d+) days(\*?)</g)];
  assert.equal(cells.length, 25);
  for (const [, g, w, days, star] of cells) {
    const byHand = Math.floor(Number(g) / 3 / (Number(w) / 7));
    assert.equal(Number(days), Math.min(120, byHand), `${g} gal, ${w} a week`);
    assert.equal(star === '*', byHand >= 120, `${g} gal, ${w} a week: star`);
    const plan = drainPlan({ gallons: Number(g), lastDrain: null, soaks: [], estimatedDailyBathers: Number(w) / 7, maxDays: 120, on: '2026-12-24' });
    assert.equal(Number(days), plan.intervalDays);
  }
});

test('the calculator: an unused tub gets the limit, dates add up, bad input is refused', () => {
  const on = '2026-12-24';
  assert.equal(waterChange({ gallons: 350, soaksPerWeek: 0, maxDays: 120, last: '', on }).days, 120);
  assert.equal(waterChange({ gallons: 250, soaksPerWeek: 2, maxDays: 90, last: '', on }).days, 90);
  assert.equal(waterChange({ gallons: 300, soaksPerWeek: 21, maxDays: 120, last: '2026-12-01', on }).due, '2027-01-03');
  for (const bad of [NaN, -1, 0, 5000]) assert.ok(waterChange({ gallons: bad, soaksPerWeek: 7, maxDays: 120, last: '', on }).problem);
  for (const bad of [NaN, -1, 900]) assert.ok(waterChange({ gallons: 300, soaksPerWeek: bad, maxDays: 120, last: '', on }).problem);
  assert.doesNotMatch(read('assets/tubkeeper/water-change.js'), /fetch|XMLHttpRequest|sendBeacon|localStorage|sessionStorage|cookie/);
});

test('one tagged Play button, and the FAQ markup says what the page says', () => {
  assert.equal([...page.matchAll(/play\.google\.com[^"]*id=ai\.lonexa\.tubkeeper[^"]*tubkeeper-how-often-to-change-hot-tub-water"/g)].length, 1);
  const faq = JSON.parse(page.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]).mainEntity;
  assert.equal(faq.length, 4);
  for (const q of faq) assert.ok(page.includes(`<h3>${q.name}</h3>\n    <p>${q.acceptedAnswer.text}</p>`), q.name);
});
