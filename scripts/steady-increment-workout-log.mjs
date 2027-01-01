/**
 * Writes steady-increment/progressive-overload-calculator/workout-log-template.xlsx.
 * Its estimated one rep max is the app's formula (Epley); steady-increment-workout-log-check.mjs
 * compares the two.
 *
 * This site has no dependencies, so the library comes from a temporary folder, and
 * LibreOffice works the formulas out (it can be unpacked there, not installed):
 *
 *   mkdir -p /tmp/xlsx && (cd /tmp/xlsx && npm init -y && npm i exceljs@4)
 *   export XLSX_DEPS=/tmp/xlsx SOFFICE=/path/to/soffice
 *   node scripts/steady-increment-workout-log.mjs
 *   node scripts/steady-increment-workout-log-check.mjs
 *
 * Only functions that Excel 2019 and later, Google Sheets and LibreOffice all have: no UNIQUE or
 * FILTER (Excel 2021), no AGGREGATE (not in Google Sheets). MAXIFS is the newest; Excel files
 * spell it _xlfn.MAXIFS, and every program shows it as MAXIFS.
 */
import { execFile } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { deps, readValues } from './trainee-hours-excel.mjs';

export const DIR = 'steady-increment/progressive-overload-calculator/';
export const OUT = fileURLToPath(new URL(`../${DIR}workout-log-template.xlsx`, import.meta.url));

export const LINES = 3000;
export const LAST = LINES + 1; // the heading is row 1, so the sheet saves as a clean CSV
export const EXERCISES = 40;
export const WEEKS = 12;
/** Progress: the heading row, and the two rows of each exercise. */
export const HEAD_ROW = 5;
export const exerciseRow = (i) => HEAD_ROW + 1 + 2 * i;
export const letter = (n) => (n > 26 ? String.fromCharCode(64 + Math.floor((n - 1) / 26)) : '') + String.fromCharCode(65 + ((n - 1) % 26));
export const weekColumn = (w) => letter(4 + w);
export const UNIT = "'How to use'!$B$4";
export const LOG_HEAD = ['Date', 'Exercise', 'Set', 'Weight (lb)', 'Reps', 'Notes'];

export const MARK = 'EXAMPLE: delete this line';
const day = (d) => new Date(`${d}T00:00:00Z`);
/** Made up. Each week follows the calculator's rule for 8 to 10 reps. */
export const EXAMPLES = [
  ['2026-12-14', 'Bench Press (Barbell)', 135, [8, 8, 8]],
  ['2026-12-14', 'Squat (Barbell)', 155, [9, 8, 8]],
  ['2026-12-21', 'Bench Press (Barbell)', 135, [10, 10, 10]],
  ['2026-12-21', 'Squat (Barbell)', 155, [10, 9, 9]],
  ['2026-12-28', 'Bench Press (Barbell)', 140, [9, 8, 8]],
  ['2026-12-28', 'Squat (Barbell)', 155, [10, 10, 10]],
].flatMap(([date, name, weight, sets]) => sets.map((reps, i) => [day(date), name, i + 1, weight, reps, MARK]));

const sums = (c) => `$${c}$2:$${c}$${LAST}`;
/** A Log cell on the same row. It survives rows being deleted there, and a Log that has become shorter. */
const logCell = (c) => `INDEX(Log!$${c}:$${c},ROW())`;
const typed = (c) => `IFERROR(IF(${logCell(c)}="","",${logCell(c)}),"")`;

export const SUMS_HEAD = ['Date', 'Exercise', 'Weight', 'Reps', 'Counted', 'Week', 'Set score', 'Est. 1RM', 'Counted name', 'First line', 'Exercises so far', 'Exercise no.'];
/** SUM of one cell is its number, or 0 when it is empty text. */
function lineFormulas(r) {
  return {
    A: typed('A'),
    // * ? and ~ are wildcards to MATCH, so a name can't keep them here. Progress shows it as typed.
    B: `IFERROR(SUBSTITUTE(SUBSTITUTE(SUBSTITUTE(TRIM(${logCell('B')}&""),"~","-"),"*","-"),"?","-"),"")`,
    C: typed('D'),
    D: typed('E'),
    E: `IF(AND(A${r}="",B${r}="",C${r}="",D${r}=""),"",IF(AND(ISNUMBER(A${r}),B${r}<>"",OR(C${r}="",ISNUMBER(C${r})),ISNUMBER(D${r})),IF(AND(A${r}>=1,SUM(C${r})>=0,D${r}>0,D${r}<1000),1,0),0))`,
    F: `IF(E${r}=1,INT(A${r})-WEEKDAY(A${r},2)+1,0)`,
    // Weight first, then reps, in one number: 82.5 × 8 is 8250008.
    G: `IF(E${r}=1,ROUND(SUM(C${r})*100,0)*1000+D${r},0)`,
    H: `IF(E${r}=1,SUM(C${r})*(1+D${r}/30),0)`,
    I: `IF(E${r}=1,B${r},"")`,
    J: `IF(E${r}=1,MATCH(I${r},${sums('I')},0),0)`,
    K: r === 2 ? 'IF(J2=1,1,0)' : `K${r - 1}+IF(J${r}=ROW()-1,1,0)`,
    L: `IF(E${r}=1,INDEX(${sums('K')},J${r}),0)`,
  };
}

/** Sums, to the right: a row for each exercise. N number, O name, P and Q best ever, then 12 weeks of each. */
const scoreColumn = (w) => letter(18 + w);
const maxColumn = (w) => letter(18 + WEEKS + w);
function exerciseFormulas(i) {
  const r = 2 + i;
  const best = (c, week) => `IF($O${r}="",0,_xlfn.MAXIFS(${sums(c)},${sums('L')},$N${r}${week ? `,${sums('F')},${week}` : ''}))`;
  const out = { O: `IFERROR(TRIM(INDEX(Log!$B:$B,MATCH($N${r},${sums('K')},0)+1)),"")`, P: best('G'), Q: best('H') };
  for (let w = 0; w < WEEKS; w++) {
    out[scoreColumn(w)] = best('G', `${scoreColumn(w)}$1`);
    out[maxColumn(w)] = best('H', `${maxColumn(w)}$1`);
  }
  return out;
}
const setText = (c) => `IF(${c}=0,"",IF(INT(${c}/1000)=0,MOD(${c},1000)&" reps",INT(${c}/1000)/100&" × "&MOD(${c},1000)))`;

const LAST_WEEK = `MAX(Sums!${sums('F')})`;
const FIRST_WEEK = `SMALL(Sums!${sums('F')},COUNTIF(Sums!${sums('F')},0)+1)`;
const weekFormula = (w) => (w === 0
  ? `IF(${LAST_WEEK}=0,"",MAX(${FIRST_WEEK},${LAST_WEEK}-7*(${WEEKS - 1}+MAX(0,INT(SUM($B$3))))))`
  : `IF(${weekColumn(w - 1)}$${HEAD_ROW}="","",IF(${weekColumn(w - 1)}$${HEAD_ROW}+7>${LAST_WEEK},"",${weekColumn(w - 1)}$${HEAD_ROW}+7))`);

const exampleCount = `COUNTIF(Log!$F:$F,"EXAMPLE*")`;
/** Lines on Sums that aren't complete, plus any below the last line it reads. */
const notCounted = `COUNTIF(Sums!${sums('E')},0)+MAX(0,COUNTA(Log!$E:$E)-1-COUNTIF(Sums!${sums('D')},"?*")-COUNT(Sums!${sums('D')}))`;

const STEPS = [
  'Choose lb or kg in the yellow box above. It changes the labels, not the numbers you have typed, so pick one and keep to it.',
  `Clear the example. On the Log sheet, select rows 2 to ${EXAMPLES.length + 1} and press Delete. Every example line is gray and says EXAMPLE in Notes.`,
  'Write one line for each set, with the date and the exercise on every line. Leave out warm-up sets. Count the bar in the weight. For a bodyweight exercise, leave the weight empty.',
  'Spell an exercise the same way each time. “Bench Press” and “Bench” would be two exercises. To keep versions apart, put the equipment in brackets, such as Bench Press (Dumbbell).',
  'Open the Progress sheet. It fills itself in: your heaviest set and estimated one rep max for each exercise, week by week.',
];
const NOTES = [
  'Estimated one rep max = weight × (1 + reps ÷ 30), the Epley formula. Treat it as a guide, and past about 10 reps as a rough guess. A set of one reads about 3% above what you lifted.',
  'Weeks start on Monday. “Heaviest set” is your heaviest weight that week, with the most reps you did at it.',
  `There is room for ${LINES.toLocaleString('en-US')} sets and ${EXERCISES} exercises. When it is full, start a new copy.`,
  'The Sums sheet does the working out for Progress. You never need to type on it.',
  'In Excel, choose Enable Editing if it asks. For Google Sheets, upload this file to your own Google Drive and open it with Google Sheets.',
];

const INK = 'FF1F2328', YELLOW = 'FFFFF8DC', GRAY = 'FFF1F1EF', HEAD = 'FF243B53', LINE = 'FFC9C9C4';
const fill = (argb) => ({ type: 'pattern', pattern: 'solid', fgColor: { argb } });
const edge = { style: 'thin', color: { argb: LINE } };
const box = { top: edge, left: edge, bottom: edge, right: edge };
const font = (more) => ({ name: 'Arial', size: 10, color: { argb: INK }, ...more });

/** The whole workbook. `lines` are Log rows (columns A to F); `cached(sheet, address)` supplies each formula's value. */
export function build({ unit = 'lb', lines = EXAMPLES, back = 0, cached } = {}) {
  const ExcelJS = deps()('exceljs');
  const wb = new ExcelJS.Workbook();
  wb.creator = wb.lastModifiedBy = 'Lonexa LLC';
  wb.created = wb.modified = new Date('2027-01-01T12:00:00Z');
  wb.calcProperties.fullCalcOnLoad = true;
  const formula = (ws, address, f) => { ws.getCell(address).value = { formula: f, result: cached?.(ws.name, address) }; };
  const page = (orientation) => ({ orientation, paperSize: 1, fitToPage: true, fitToWidth: 1, fitToHeight: 0, margins: { left: 0.4, right: 0.4, top: 0.5, bottom: 0.5, header: 0.2, footer: 0.2 } });
  const heading = (ws, row, labels, height, from = 1) => {
    labels.forEach((text, i) => {
      const cell = ws.getCell(row, from + i);
      if (text !== null) cell.value = text;
      Object.assign(cell, { font: font({ bold: true, color: { argb: 'FFFFFFFF' } }), fill: fill(HEAD), border: box, alignment: { wrapText: true, vertical: 'middle', horizontal: 'center' } });
    });
    ws.getRow(row).height = height;
  };

  // How to use
  const h = wb.addWorksheet('How to use', { views: [{ showGridLines: false }], pageSetup: { ...page('portrait'), fitToHeight: 1 } });
  [30, 12, 54].forEach((w, i) => { h.getColumn(i + 1).width = w; });
  const say = (row, value, more = {}, height = 17) => {
    h.mergeCells(row, 1, row, 3);
    Object.assign(h.getCell(row, 1), { value, font: font(more), alignment: { wrapText: true, vertical: 'top' } });
    h.getRow(row).height = height;
  };
  const tall = (text) => (text.length > 190 ? 42 : text.length > 95 ? 29 : 17);
  say(1, 'Workout log template', { size: 18, bold: true }, 27);
  say(2, 'Write down your sets on the Log sheet. The Progress sheet shows what changed.', { size: 11 }, 22);
  Object.assign(h.getCell('A4'), { value: 'Weights are in', font: font({ bold: true, size: 12 }), alignment: { vertical: 'middle' } });
  Object.assign(h.getCell('B4'), { value: unit, font: font({ bold: true, size: 12 }), fill: fill(YELLOW), border: box, alignment: { horizontal: 'center', vertical: 'middle' },
    dataValidation: { type: 'list', allowBlank: false, formulae: ['"lb,kg"'], showErrorMessage: true, errorTitle: 'Choose from the list', error: 'Choose lb or kg.' } });
  Object.assign(h.getCell('C4'), { value: 'Choose lb or kg', font: font(), alignment: { vertical: 'middle', indent: 1 } });
  h.getRow(4).height = 24;
  STEPS.forEach((text, i) => say(6 + i, `${i + 1}. ${text}`, {}, tall(text)));
  let row = 6 + STEPS.length + 1;
  say(row++, 'Good to know', { size: 12, bold: true }, 20);
  for (const text of NOTES) say(row++, text, {}, tall(text));
  row++;
  say(row++, { text: 'What to lift next: lonexa.ai/steady-increment/progressive-overload-calculator', hyperlink: 'https://lonexa.ai/steady-increment/progressive-overload-calculator/' }, { color: { argb: 'FF0B57A4' }, underline: true });
  say(row, 'For general fitness logging. Not medical advice.', { size: 9 });

  // Log
  const l = wb.addWorksheet('Log', { views: [{ state: 'frozen', ySplit: 1 }], pageSetup: { ...page('portrait'), printTitlesRow: '1:1' } });
  [13, 32, 7, 13, 8, 40].forEach((w, i) => { l.getColumn(i + 1).width = w; });
  heading(l, 1, LOG_HEAD.map((t, i) => (i === 3 ? null : t)), 24);
  formula(l, 'D1', `"Weight ("&${UNIT}&")"`);
  const number = (operator, formulae, errorTitle, error) => ({ type: 'decimal', operator, allowBlank: true, formulae, showErrorMessage: true, errorTitle, error });
  // save() stretches these down the sheet.
  l.getCell('A2').dataValidation = { type: 'date', operator: 'greaterThanOrEqual', allowBlank: true, formulae: [day('1990-01-01')], showErrorMessage: true, errorTitle: 'Date', error: 'Type a date, such as 2027-01-15.' };
  l.getCell('D2').dataValidation = number('between', [0, 5000], 'Weight', 'Type the weight as a number, such as 82.5. Leave it empty for bodyweight.');
  l.getCell('E2').dataValidation = { ...number('between', [1, 999], 'Reps', 'Type the reps as a whole number, such as 8.'), type: 'whole' };
  const looks = [{ numFmt: 'yyyy-mm-dd', alignment: { horizontal: 'center' } }, {}, { alignment: { horizontal: 'center' } }, { alignment: { horizontal: 'center' } }, { alignment: { horizontal: 'center' } }, {}];
  for (let r = 2; r <= LAST; r++) looks.forEach((look, i) => Object.assign(l.getCell(r, i + 1), { font: font(), border: box, ...look }));
  lines.forEach((line, i) => line.forEach((v, k) => { if (v !== null && v !== undefined && v !== '') l.getCell(2 + i, k + 1).value = v; }));
  const when = (ws, ref, rules) => ws.addConditionalFormatting({ ref, rules: rules.map(([f, style], i) => ({ type: 'expression', formulae: [f], style, priority: i + 1 })) });
  const wrong = { fill: { type: 'pattern', pattern: 'solid', bgColor: { argb: 'FFF6C9C4' } } };
  const example = { font: { italic: true, color: { argb: 'FF6B6B66' } }, fill: { type: 'pattern', pattern: 'solid', bgColor: { argb: 'FFE7E7E3' } } };
  when(l, `A2:F${LAST}`, [['LEFT($F2,7)="EXAMPLE"', example]]);
  when(l, `A2:A${LAST}`, [['AND($E2<>"",NOT(ISNUMBER($A2)))', wrong]]);
  when(l, `B2:B${LAST}`, [['AND($E2<>"",TRIM($B2)="")', wrong]]);
  when(l, `D2:E${LAST}`, [['AND(D2<>"",NOT(ISNUMBER(D2)))', wrong]]);

  // Progress
  const p = wb.addWorksheet('Progress', { views: [{ state: 'frozen', xSplit: 1, ySplit: HEAD_ROW, showGridLines: false }], pageSetup: { ...page('landscape'), printTitlesRow: `${HEAD_ROW}:${HEAD_ROW}` } });
  [26, 15, 13, ...Array(WEEKS).fill(11)].forEach((w, i) => { p.getColumn(i + 1).width = w; });
  Object.assign(p.getCell('A1'), { value: 'Progress by week', font: font({ size: 16, bold: true }) });
  p.getRow(1).height = 24;
  formula(p, 'A2', `"Weights in "&${UNIT}&". Each column is a week, named by its Monday. Your best so far is in bold."`);
  p.getCell('A2').font = font();
  Object.assign(p.getCell('A3'), { value: 'Weeks to go back', font: font({ bold: true }), alignment: { vertical: 'middle' } });
  Object.assign(p.getCell('B3'), { value: back, font: font({ bold: true }), fill: fill(YELLOW), border: box, alignment: { horizontal: 'center', vertical: 'middle' },
    dataValidation: { type: 'whole', operator: 'greaterThanOrEqual', allowBlank: true, formulae: [0], showErrorMessage: true, errorTitle: 'Weeks to go back', error: 'Type a whole number: 0 shows your latest weeks.' } });
  Object.assign(p.getCell('C3'), { value: `0 shows your latest ${WEEKS} weeks. Type ${WEEKS} for the ${WEEKS} before those.`, font: font(), alignment: { vertical: 'middle', indent: 1 } });
  p.getRow(3).height = 20;
  formula(p, 'A4', `IF(${exampleCount}>0,"Includes "&${exampleCount}&" example lines. Clear them on the Log sheet. ","")`
    + `&IF(${notCounted}>0,"Log lines not counted: "&(${notCounted})&". Each needs a date, an exercise and reps. ","")`
    + `&IF(MAX(Sums!${sums('K')})>${EXERCISES},"Only your first ${EXERCISES} exercises are shown. ","")`);
  Object.assign(p.getCell('A4'), { font: font({ bold: true, color: { argb: 'FF9A1F16' } }), alignment: { vertical: 'middle' } });
  p.getRow(4).height = 18;
  heading(p, HEAD_ROW, ['Exercise', 'What', 'Best so far', ...Array(WEEKS).fill(null)], 24);
  for (let w = 0; w < WEEKS; w++) {
    formula(p, `${weekColumn(w)}${HEAD_ROW}`, weekFormula(w));
    p.getCell(`${weekColumn(w)}${HEAD_ROW}`).numFmt = 'mmm d';
  }
  for (let i = 0; i < EXERCISES; i++) {
    const r = exerciseRow(i);
    const s = 2 + i;
    formula(p, `A${r}`, `Sums!$O${s}`);
    formula(p, `B${r}`, `IF(Sums!$O${s}="","","Heaviest set")`);
    formula(p, `B${r + 1}`, `IF(Sums!$O${s}="","","Est. 1 rep max")`);
    formula(p, `C${r}`, setText(`Sums!$P${s}`));
    formula(p, `C${r + 1}`, `IF(Sums!$Q${s}=0,"",Sums!$Q${s})`);
    for (let w = 0; w < WEEKS; w++) {
      formula(p, `${weekColumn(w)}${r}`, setText(`Sums!${scoreColumn(w)}${s}`));
      formula(p, `${weekColumn(w)}${r + 1}`, `IF(Sums!${maxColumn(w)}${s}=0,"",Sums!${maxColumn(w)}${s})`);
    }
    for (let c = 1; c <= 3 + WEEKS; c++) {
      Object.assign(p.getCell(r, c), { font: font({ bold: c === 1 || c === 3 }), border: { top: edge }, alignment: { vertical: 'middle', horizontal: c < 3 ? 'left' : 'center', shrinkToFit: c === 1 } });
      Object.assign(p.getCell(r + 1, c), { font: font({ bold: c === 3 }), fill: fill(GRAY), alignment: { vertical: 'middle', horizontal: c < 3 ? 'left' : 'center' }, ...(c > 2 && { numFmt: '0.0' }) });
    }
  }
  const end = exerciseRow(EXERCISES - 1) + 1;
  when(p, `D${HEAD_ROW + 1}:${weekColumn(WEEKS - 1)}${end}`, [[`AND(D${HEAD_ROW + 1}<>"",D${HEAD_ROW + 1}=$C${HEAD_ROW + 1})`, { font: { bold: true } }]]);

  // Sums
  const s = wb.addWorksheet('Sums', { views: [{ state: 'frozen', ySplit: 1 }], properties: { tabColor: { argb: LINE } }, pageSetup: page('landscape') });
  for (let c = 1; c <= 17 + 2 * WEEKS; c++) s.getColumn(c).width = [2, 9, 15].includes(c) ? 24 : 11;
  heading(s, 1, SUMS_HEAD, 30);
  heading(s, 1, ['No.', 'Exercise', 'Best set score', 'Best est. 1RM', ...Array(2 * WEEKS).fill(null)], 30, 14);
  const lineFormat = { A: 'yyyy-mm-dd', F: 'yyyy-mm-dd;;', G: '0;;', H: '0.00;;', J: '0;;', K: '0;;', L: '0;;' };
  for (let r = 2; r <= LAST; r++) {
    for (const [c, f] of Object.entries(lineFormulas(r))) {
      formula(s, `${c}${r}`, f);
      s.getCell(`${c}${r}`).font = font({ size: 9 });
      if (lineFormat[c]) s.getCell(`${c}${r}`).numFmt = lineFormat[c];
    }
  }
  for (let w = 0; w < WEEKS; w++) {
    for (const c of [scoreColumn(w), maxColumn(w)]) {
      formula(s, `${c}1`, `Progress!${weekColumn(w)}$${HEAD_ROW}`);
      s.getCell(`${c}1`).numFmt = c === scoreColumn(w) ? '"Set score "mmm d' : '"Est. 1RM "mmm d';
    }
  }
  for (let i = 0; i < EXERCISES; i++) {
    s.getCell(2 + i, 14).value = i + 1;
    s.getCell(2 + i, 14).font = font({ size: 9 });
    for (const [c, f] of Object.entries(exerciseFormulas(i))) {
      formula(s, `${c}${2 + i}`, f);
      s.getCell(`${c}${2 + i}`).font = font({ size: 9 });
      if (c !== 'O') s.getCell(`${c}${2 + i}`).numFmt = c === 'Q' || c.length === 2 && c >= maxColumn(0) ? '0.00;;' : '0;;';
    }
  }
  return wb;
}

/** Writes the file, with each Log check covering its whole column, and each font's parts in the order the format wants. */
export async function save(wb, path) {
  const zip = await deps()('jszip').loadAsync(await wb.xlsx.writeBuffer());
  const name = `xl/worksheets/sheet${wb.getWorksheet('Log').id}.xml`;
  const xml = await zip.file(name).async('string');
  zip.file(name, xml.replace(/<dataValidations.*<\/dataValidations>/s, (all) => all.replace(/sqref="([ADE])2"/g, (_, c) => `sqref="${c}2:${c}${LAST}"`)));
  const ORDER = ['b', 'i', 'u', 'sz', 'color', 'name', 'family', 'charset', 'scheme'];
  const styles = await zip.file('xl/styles.xml').async('string');
  zip.file('xl/styles.xml', styles.replace(/<font>(.*?)<\/font>/gs, (_, inner) => `<font>${inner.match(/<[^>]+>/g).sort((a, b) => ORDER.indexOf(/\w+/.exec(a)[0]) - ORDER.indexOf(/\w+/.exec(b)[0])).join('')}</font>`));
  writeFileSync(path, await zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE', compressionOptions: { level: 9 } }));
}

/** Runs LibreOffice on files. `to` is its output format, such as xlsx, pdf or a CSV filter. */
export async function convert(files, to, out, profile = 'profile') {
  await promisify(execFile)(process.env.SOFFICE ?? 'soffice', [`-env:UserInstallation=file://${out}/${profile}`, '--headless', '--convert-to', to, '--outdir', out, ...files]);
}

/** Has LibreOffice work the workbooks out. Returns, for each, (sheet, address) -> value, which throws on an error value. */
export async function calculate(...books) {
  const dir = mkdtempSync(join(tmpdir(), 'workout-log-'));
  const files = books.map((_, i) => `book${i}.xlsx`);
  for (const [i, wb] of books.entries()) await save(wb, join(dir, files[i]));
  await convert(files.map((f) => join(dir, f)), 'xlsx', join(dir, 'out'));
  return Promise.all(files.map((f) => readValues(join(dir, 'out', f))));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  // The file carries the values it opens with, so previews and Protected View show them too.
  await save(build({ cached: (await calculate(build()))[0] }), OUT);
  console.log(`wrote ${OUT}`);
}
