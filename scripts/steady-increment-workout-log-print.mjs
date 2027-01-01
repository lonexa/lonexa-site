/**
 * Writes steady-increment/progressive-overload-calculator/workout-log-template.pdf: one US Letter
 * page, black on white, with the same things to write down as the spreadsheet. Needs Chrome:
 *
 *   node scripts/steady-increment-workout-log-print.mjs
 *
 * Check it is still one page after any change.
 */
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const OUT = fileURLToPath(new URL('../steady-increment/progressive-overload-calculator/workout-log-template.pdf', import.meta.url));
const SETS = 5;
const ROWS = 25;
const cells = '<td></td><td></td>'.repeat(SETS);
const html = `<!doctype html><html lang="en"><meta charset="utf-8"><title>Workout log template</title>
<style>
  @page { size: 8.5in 11in; margin: 0.45in 0.5in; }
  * { box-sizing: border-box; }
  body { margin: 0; font: 9pt/1.3 Arial, Helvetica, sans-serif; color: #000; background: #fff; }
  header { display: flex; align-items: flex-end; gap: 0.25in; margin-bottom: 0.1in; }
  h1 { font-size: 17pt; line-height: 1; margin: 0 auto 0 0; }
  .fill { display: flex; align-items: flex-end; gap: 4pt; white-space: nowrap; }
  .fill i { border-bottom: 0.75pt solid #000; width: 1.45in; height: 14pt; }
  .tick { display: inline-block; width: 9pt; height: 9pt; border: 0.75pt solid #000; margin: 0 2pt 0 5pt; vertical-align: -1pt; }
  p { margin: 0 0 0.09in; }
  table { width: 100%; border-collapse: collapse; table-layout: fixed; }
  th, td { border: 0.5pt solid #000; padding: 0; text-align: center; }
  th { font-size: 8pt; line-height: 1.15; height: 15pt; }
  tr.sub th { font-weight: 400; font-size: 7pt; height: 11pt; }
  td { height: 0.335in; }
  /* A heavier line where each set starts. */
  th.set, td:nth-child(2n+3) { border-left-width: 1.5pt; }
  td:last-child { border-left-width: 1.5pt; }
  footer { display: flex; justify-content: space-between; margin-top: 0.08in; font-size: 7.5pt; }
</style>
<header><h1>Workout log</h1><span class="fill">Name <i></i></span><span>Weights in<span class="tick"></span>lb<span class="tick"></span>kg</span></header>
<p>One line for each exercise. Write the weight and the reps of every set. Count the bar, and leave out warm-ups.</p>
<table>
  <colgroup><col style="width:0.62in"><col style="width:1.65in">${'<col style="width:0.46in"><col style="width:0.36in">'.repeat(SETS)}<col></colgroup>
  <thead>
    <tr><th rowspan="2">Date</th><th rowspan="2">Exercise</th>${Array.from({ length: SETS }, (_, i) => `<th class="set" colspan="2">Set ${i + 1}</th>`).join('')}<th class="set" rowspan="2">Notes</th></tr>
    <tr class="sub">${'<th class="set">Weight</th><th>Reps</th>'.repeat(SETS)}</tr>
  </thead>
  <tbody>${`<tr><td></td><td></td>${cells}<td></td></tr>`.repeat(ROWS)}</tbody>
</table>
<footer><span>Estimated one rep max = weight &times; (1 + reps &divide; 30). A rough guess past about 10 reps.</span><span>Free from lonexa.ai/steady-increment</span></footer>
</html>`;

const dir = mkdtempSync(join(tmpdir(), 'workout-log-print-'));
writeFileSync(join(dir, 'log.html'), html);
execFileSync(process.env.CHROME ?? 'google-chrome', ['--headless', '--disable-gpu', '--no-pdf-header-footer', `--user-data-dir=${dir}/profile`, `--print-to-pdf=${OUT}`, `file://${dir}/log.html`], { stdio: 'pipe' });
console.log(`wrote ${OUT}`);
