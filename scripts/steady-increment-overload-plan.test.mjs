/**
 * /steady-increment/4-week-progressive-overload-plan/: the example and the rule are what
 * the app's own code gives, the printed sheets match the page, and the page says what the
 * plan is and isn't without promising results.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

import { nextSession } from '../assets/steady-increment/progressive-overload.js';

const ROOT = new URL('../', import.meta.url);
const DIR = 'steady-increment/4-week-progressive-overload-plan/';
const page = readFileSync(new URL(`${DIR}index.html`, ROOT), 'utf8');
const plain = (s) => s.replace(/<[^>]+>/g, ' ').replace(/&times;/g, '×').replace(/&[lr]squo;/g, '’').replace(/\s+/g, ' ').trim();
const next = (sets, more = {}) => nextSession({ kind: 'machine', size: 'large', unit: 'lb', weight: '90', jump: '10', low: '10', min: '8', max: '12', sets, ...more });
const list = (w) => [...page.match(new RegExp(`data-workout="${w}">([\\s\\S]*?)</table>`))[1].matchAll(/<tr><td>(.*?)<\/td><td>(.*?)<\/td><\/tr>/g)].map((m) => [m[1], m[2]]);
const sheet = (w) => page.match(new RegExp(`data-sheet="${w}">([\\s\\S]*?)</section>`))[1];

test('each line of the example is what the app says to do next, and the next line does it', () => {
  const rows = [...page.matchAll(/<tr data-calc="\d"><td>(.*?)<\/td><td>(.*?)<\/td><td>(.*?)<\/td><\/tr>/g)].map((m) => m.slice(1).map(plain));
  assert.deepEqual(rows.map((r) => r[0]), ['Week 1, day 1', 'Week 1, day 3', 'Week 2, day 2', 'Week 3, day 1', 'Week 3, day 3', 'Week 4, day 2']);
  rows.forEach(([when, did, then], i) => {
    const [, weight, reps] = did.match(/^(\d+) lb: (.*)$/);
    const sets = reps.split(', ');
    assert.equal(sets.length, when.startsWith('Week 1') ? 2 : 3, when);
    const r = next(sets, { weight });
    assert.equal(then, `${r.weight} lb × ${r.reps}`, when);
    if (rows[i + 1]) assert.ok(rows[i + 1][1].startsWith(`${r.weight} lb: ${r.reps}`), `${when}: the next workout follows it`);
  });
});

test('the written rule is the app’s rule', () => {
  const at = (sets, more) => { const r = next(sets, more); return [r.weight, r.reps]; };
  assert.deepEqual(at(['12', '12', '12']), [100, 8]);
  for (let low = 7; low < 12; low++) assert.deepEqual(at(['12', '12', String(low)]), [90, low + 1], `lowest ${low}`);
  for (const low of ['6', '3']) assert.equal(at(['10', '9', low])[0], 80);
  assert.equal(at(['12', '12', '12'], { left: '0' })[0], 90);
  // More than about 10% heavier on a machine: reps past 12 first.
  assert.deepEqual(at(['12', '12', '12'], { weight: '50', size: 'medium' }), [50, 13]);
});

test('the two sheets have the page’s exercises, and a column for each of the 12 workouts', () => {
  const columns = [];
  for (const w of ['A', 'B']) {
    const rows = [...sheet(w).matchAll(/<th scope="row">\d\. (.*?)<small>or (.*?)<\/small>/g)].map((m) => [m[1], m[2]]);
    assert.equal(rows.length, 5);
    assert.deepEqual(rows, list(w).map(([a, b]) => [a, b[0].toLowerCase() + b.slice(1)]));
    for (const m of sheet(w).matchAll(/Week (\d), day (\d)<small>(\d) sets/g)) {
      columns.push(`${m[1]}${m[2]}${w}`);
      assert.equal(m[3], m[1] === '1' ? '2' : '3');
    }
    assert.equal([...sheet(w).matchAll(/class="ps-w"/g)].length, 30);
    assert.equal([...sheet(w).matchAll(/<i><\/i>/g)].length, 5 * (2 * sheet(w).match(/<small>2 sets/g).length + 3 * sheet(w).match(/<small>3 sets/g).length));
    assert.match(sheet(w), /Not medical advice, physical therapy or personal coaching/);
  }
  const weeks = [...page.matchAll(/<tr><td>(\d)<\/td><td>([AB, ]+)<\/td>/g)].flatMap((m) => m[2].split(', ').map((w, i) => `${m[1]}${i + 1}${w}`));
  assert.equal(weeks.length, 12);
  assert.deepEqual(columns.sort(), weeks.sort());
});

test('says what it is and isn’t near the top, and makes no health promise', () => {
  const top = plain(page.slice(page.indexOf('<h1>'), page.indexOf('<h2')));
  assert.match(top, /What it is: a general starting plan for healthy adults/);
  assert.match(top, /What it isn’t: medical advice, physical therapy/);
  assert.match(top, /ask your doctor before you start/);
  assert.doesNotMatch(plain(page), /\b(cures?|treats?|heals?|prevents?|burns? fat|lose weight|guaranteed?|blood pressure|diabetes|risk[- ]free|injury[- ]free|clinically|proven|lowers? your risk)\b/i);
});

test('the questions in the markup are the ones on the page, and the PDF is there', () => {
  const faq = JSON.parse(page.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]).mainEntity.map((q) => [q.name, q.acceptedAnswer.text]);
  const shown = [...page.slice(page.indexOf('id="faq"'), page.indexOf('id="sources"')).matchAll(/<h3>(.*?)<\/h3>\s*<p>(.*?)<\/p>/g)].map((m) => [plain(m[1]), plain(m[2])]);
  assert.deepEqual(shown, faq);
  const pdf = readFileSync(new URL(`${DIR}4-week-progressive-overload-plan.pdf`, ROOT), 'latin1');
  assert.equal([...pdf.matchAll(/\/Type\s*\/Page\b/g)].length, 2, 'one page for each workout');
});
