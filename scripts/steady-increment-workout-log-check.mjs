/**
 * Fills the workout log template with made-up sets, has LibreOffice work its formulas out,
 * and compares every figure on Progress with the app's own one rep max code
 * (assets/steady-increment/engine/rm.js). No cell on any sheet may hold an error.
 * How to run it is in steady-increment-workout-log.mjs.
 */
import assert from 'node:assert/strict';
import { bestE1rm } from '../assets/steady-increment/engine/rm.js';
import { deps, readValues } from './trainee-hours-excel.mjs';
import { EXAMPLES, EXERCISES, HEAD_ROW, LAST, LINES, OUT, WEEKS, build, calculate, exerciseRow, letter, weekColumn } from './steady-increment-workout-log.mjs';

const DAY = 86_400_000;
const serial = (d) => d.getTime() / DAY + 25569;
const monday = (d) => serial(d) - ((d.getUTCDay() + 6) % 7);
const date = (s, plus = 0) => new Date(Date.parse(`${s}T00:00:00Z`) + plus * DAY);

/** What Progress should show, worked out without the workbook. */
function expected(lines, back = 0) {
  const good = lines.filter(([d, name, , weight, reps]) => d instanceof Date && String(name ?? '').trim() && (weight == null || (typeof weight === 'number' && weight >= 0)) && typeof reps === 'number' && reps > 0);
  const key = (name) => name.trim().toLowerCase();
  const names = [...new Map(good.toReversed().map((l) => [key(l[1]), l])).keys()]
    .map((k) => good.find((l) => key(l[1]) === k)).sort((a, b) => good.indexOf(a) - good.indexOf(b)).map((l) => l[1].trim());
  const weeks = good.map((l) => monday(l[0]));
  const from = Math.max(Math.min(...weeks), Math.max(...weeks) - 7 * (WEEKS - 1 + back));
  const shown = Array.from({ length: WEEKS }, (_, i) => (good.length && from + 7 * i <= Math.max(...weeks) ? from + 7 * i : ''));
  const figures = (sets) => {
    if (!sets.length) return ['', ''];
    const top = sets.toSorted((a, b) => (b[3] ?? 0) - (a[3] ?? 0) || b[4] - a[4])[0];
    return [top[3] ? `${top[3]} × ${top[4]}` : `${top[4]} reps`, bestE1rm(sets.map((l) => ({ weight: l[3] ?? null, reps: l[4], rir: null, isWarmup: false }))) || ''];
  };
  return { names, shown, bad: lines.length - good.length, rows: names.map((name) => {
    const mine = good.filter((l) => key(l[1]) === key(name));
    return [figures(mine), ...shown.map((w) => figures(mine.filter((l) => monday(l[0]) === w)))];
  }) };
}

let compared = 0;
const same = (got, want, what) => {
  compared++;
  if (typeof want === 'number') assert.ok(typeof got === 'number' && Math.abs(got - want) < 1e-9, `${what}: ${got}, not ${want}`);
  else assert.equal(got, want, what);
};
const columns = { 'How to use': 3, Log: 6, Progress: 3 + WEEKS, Sums: 17 + 2 * WEEKS };
function noErrors(get, what) {
  for (const [name, width] of Object.entries(columns)) for (let c = 1; c <= width; c++) for (let r = 1; r <= LAST; r++) {
    try { get(name, `${letter(c)}${r}`); } catch (e) { assert.fail(`${what}: ${e.message}`); }
  }
}
function compare(what, get, { lines, unit = 'lb', back = 0 }) {
  noErrors(get, what);
  const want = expected(lines, back);
  const p = (a) => get('Progress', a);
  same(get('Log', 'D1'), `Weight (${unit})`, `${what}: weight heading`);
  assert.ok(p('A2').startsWith(`Weights in ${unit}.`), what);
  want.shown.forEach((w, i) => same(p(`${weekColumn(i)}${HEAD_ROW}`), w, `${what}: week ${i + 1}`));
  for (let i = 0; i < EXERCISES; i++) {
    const r = exerciseRow(i);
    same(p(`A${r}`), want.names[i] ?? '', `${what}: exercise ${i + 1}`);
    const row = want.rows[i] ?? Array(WEEKS + 1).fill(['', '']);
    row.forEach(([heaviest, max], k) => {
      const c = letter(3 + k);
      same(p(`${c}${r}`), heaviest, `${what}: ${want.names[i]}, heaviest, ${c}`);
      same(p(`${c}${r + 1}`), max, `${what}: ${want.names[i]}, one rep max, ${c}`);
    });
  }
  const note = p('A4');
  assert.equal(note.includes('example lines'), lines.some((l) => /^EXAMPLE/.test(l[5] ?? '')), `${what}: ${note}`);
  assert.equal(Number(/not counted: (\d+)/.exec(note)?.[1] ?? 0), want.bad, `${what}: ${note}`);
  assert.equal(note.includes('exercises are shown'), want.names.length > EXERCISES, `${what}: ${note}`);
}

// The same made-up numbers every run.
let seed = 7;
const random = (n) => { seed = (seed * 48271) % 2147483647; return seed % n; };
const NAMES = ['Bench Press (Barbell)', 'Squat (Barbell)', 'Leg Press', 'Lat Pulldown', 'Dumbbell Curl', 'Row, one arm', 'Pull-up', 'Press "strict"', 'Élévation', 'Hip Thrust & Hold'];
const training = (step, sessions, names = NAMES) => Array.from({ length: sessions }, (_, s) => Array.from({ length: 4 }, () => names[random(names.length)])
  .flatMap((name) => Array.from({ length: 3 }, (_, k) => [date('2025-11-03', s * 2 + random(2)), name, k + 1, name === 'Pull-up' ? null : step * (8 + random(60)), 1 + random(15), null]))).flat();

const cases = {
  'as it ships': { lines: EXAMPLES },
  'as it ships, kg': { lines: EXAMPLES, unit: 'kg' },
  empty: { lines: [] },
  'pounds, a year': { lines: training(2.5, 180) },
  'kilograms, a year': { lines: training(1.25, 180), unit: 'kg' },
  '12 weeks back': { lines: training(2.5, 180), back: 12 },
  'out of order': { lines: training(0.5, 40).toReversed(), unit: 'kg' },
  'every line used': { lines: training(2.5, LINES / 12) },
  'too many exercises': { lines: training(5, 60, Array.from({ length: 45 }, (_, i) => `Exercise ${i + 1}`)) },
  'awkward lines': { lines: [
    [date('2027-01-04'), 'Bench Press', 1, 100, 1],
    [date('2027-01-10'), ' bench press ', 2, 100, 3],
    [date('2027-01-11'), 'BENCH PRESS', 1, 82.5, 10],
    [date('2027-01-11'), 'Bench', 1, 300, 5],
    [date('2027-02-28'), 'Pull-up', 1, null, 12],
    [date('2027-02-28'), 'Pull-up', 2, 0, 15],
    [date('2027-02-28'), 'Curl', 1, 7.25, 30],
    [null, 'Curl', 2, 50, 5],
    [date('2027-02-28'), null, 2, 50, 5],
    ['last Tuesday', 'Curl', 2, 50, 5],
    [date('2027-02-28'), 'Curl', 2, '50 lb', 5],
    [date('2027-02-28'), 'Curl', 2, 50, null],
  ] },
  // Two thousand single sets, so a one rep max is compared at each weight and rep count.
  'one set a week': { lines: Array.from({ length: 12 }, (_, w) => Array.from({ length: 40 }, (_, e) => [date('2026-10-05', 7 * w), `Lift ${e + 1}`, 1, 2.5 * (1 + random(200)), 1 + ((w * 40 + e) % 30)])).flat() },
};
const results = await calculate(...Object.values(cases).map(({ lines, ...more }) => build({ lines, ...more })));
Object.entries(cases).forEach(([what, c], i) => compare(what, results[i], c));

// The file people download: its saved values are right, and it is what the generator writes.
const opens = await readValues(OUT);
compare('the download', opens, { lines: EXAMPLES });
const [shipped, fresh] = [new (deps()('exceljs').Workbook)(), build()];
await shipped.xlsx.readFile(OUT);
let formulas = 0;
for (const ws of fresh.worksheets) ws.eachRow((row) => row.eachCell((cell) => {
  const there = shipped.getWorksheet(ws.name).getCell(cell.address);
  if (!cell.formula) return;
  formulas++;
  assert.equal(there.formula, cell.formula, `${ws.name}!${cell.address}: run the generator`);
  assert.equal(opens(ws.name, cell.address), results[0](ws.name, cell.address), `${ws.name}!${cell.address}`);
}));
console.log(`${formulas} formulas, 0 errors; ${compared} figures in ${Object.keys(cases).length + 1} workbooks equal the app's`);
