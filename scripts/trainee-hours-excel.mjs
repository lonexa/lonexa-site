/**
 * Writes trainee-hours/fieldwork-log/bcba-fieldwork-tracker.xlsx. Every limit in
 * it comes from the app's rules.ts (scripts/trainee-hours/rules.ts).
 *
 * This site has no dependencies, so the library comes from a temporary folder, and
 * LibreOffice works the formulas out (it can be unpacked there, not installed):
 *
 *   mkdir -p /tmp/xlsx && (cd /tmp/xlsx && npm init -y && npm i exceljs@4)
 *   export XLSX_DEPS=/tmp/xlsx SOFFICE=/path/to/soffice
 *   node scripts/trainee-hours-excel.mjs
 *   node scripts/trainee-hours-excel-check.mjs
 *
 * The second command compares the file's formulas with the app's own sums.
 */
import { execFile } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { RULES } from './trainee-hours/rules.ts';

export const OUT = fileURLToPath(new URL('../trainee-hours/fieldwork-log/bcba-fieldwork-tracker.xlsx', import.meta.url));
export const deps = () => createRequire(`${process.env.XLSX_DEPS ?? '/tmp/xlsx'}/x.js`);

/** The day the BACB documents below were last read against rules.ts. Change it only after reading them again. */
export const CHECKED = '2027-01-02';
const CHECKED_WORDS = new Date(`${CHECKED}T00:00:00Z`).toLocaleDateString('en-US', { dateStyle: 'long', timeZone: 'UTC' });

export const LOG_FIRST = 3;
export const LOG_LAST = 2002;
export const MONTH_FIRST = 5;
export const MONTH_LAST = 64; // 60 months: the five-year window

const TYPES = { supervised: 'Supervised', concentrated: 'Concentrated' };
const COLUMNS = ['2022', '2027'].flatMap((set) => Object.keys(TYPES).map((type) => [set, type]));
const LIMITS = [
  ['total', 'Hours needed to qualify', (r) => r.totalHours, '#,##0', '2022: Transition Guidance p. 3. 2027: Handbook p. 10'],
  ['min', 'Hours in a month, at least', (r) => r.monthMinMinutes / 60, '0', '2022: Transition Guidance p. 3. 2027: Handbook p. 10'],
  ['max', 'Hours in a month, at most', (r) => r.monthMaxMinutes / 60, '0', '2022: Transition Guidance p. 3. 2027: Handbook p. 10'],
  ['share', 'Supervised share of a month, at least', (r) => r.supervisionPermille / 1000, '0.0%', '2022: Transition Guidance p. 3. 2027: Handbook p. 10'],
  ['contacts', 'Supervisor contacts in a month, at least', (r) => r.minContacts, '0;-0;"No minimum"', '2022: Old Handbook p. 20. 2027: Newsletter p. 4'],
  ['observations', 'Observations in a month, at least', (r) => r.minObservations ?? 0, '0;-0;"Uses minutes"', '2022 and 2027: Transition Guidance p. 3'],
  ['observed', 'Observed minutes in a month, at least', (r) => r.minObservationMinutes ?? 0, '0;-0;"Uses a count"', '2022: Transition Guidance p. 3. 2027: Handbook p. 10'],
  ['group', 'Group share of supervised hours, at most', (r) => r.groupMaxPermille / 1000, '0%', '2022: Old Handbook p. 20. 2027: Handbook p. 10'],
  ['unrestricted', 'Unrestricted share of all your hours, at least', (r) => r.unrestrictedMinPermille / 1000, '0%', 'Handbook p. 14'],
];
const SOURCES = [
  ['BCBA Handbook (updated 1/2027; “Old Handbook” is the 11/2026 edition it replaced)', 'https://www.bacb.com/bcba-handbook'],
  ['2027 BCBA Requirements (this address now opens the Handbook)', 'https://www.bacb.com/bcba-2027-requirements'],
  ['Guidance for the 2027 transition (updated 01/2026)', 'https://www.bacb.com/BCBA-2027-transition-resource'],
  ['BACB Newsletter, March 2022', 'https://www.bacb.com/wp-content/Mar2022_Newsletter/'],
  ['Documenting Fieldwork: answers to FAQs (updated April 2026)', 'https://www.bacb.com/documenting-fieldwork-helpful-answers-to-your-faqs/'],
  ['Official monthly and final forms', 'https://www.bacb.com/fieldwork/'],
];
const STEPS = [
  'Choose the rules and your fieldwork type in the two yellow boxes above. Not sure when you will apply? The BACB suggests planning to meet both sets: switch between 2022 and 2027 and look at the Months sheet each time.',
  'On the Log sheet, use one line per session. Start a new line when your supervisor joins or leaves, or when you switch between restricted and unrestricted work. Fill in the yellow columns. The gray ones work themselves out.',
  'Choose Supervised when your supervisor took part in real time. If they only watched, or gave feedback later, choose Independent and still fill in the observation minutes.',
  'Observation minutes are the minutes your supervisor watched you with a client. The BACB also asks for the start and end time of each observation, so write those in Notes.',
  'If a session runs past midnight, type the times as they were, such as 10:30 PM to 1:15 AM. It counts on the day it started. On the last day of a month, end the line at 12:00 AM and put the rest on a new line dated the next day.',
  'Use a separate copy of this file for each supervisor or organization, and for each fieldwork type, because each monthly form is checked on its own. The monthly maximum covers all your hours together, so add the copies up to check it.',
  'Keep client details out. No names, initials, birth dates, addresses or anything else that could identify a client, in any column.',
  'A month that misses any rule adds 0 hours to your progress here. Some supervised fieldwork months can be reduced to fit instead: the Handbook’s table on p. 20 says how, so go through it with your supervisor. Concentrated hours cannot be reduced to fit.',
  'Each month, go over the file with your supervisor and copy the totals to the official form. This file does not replace the BACB’s forms, or the audit log the BACB sends if you are audited.',
];

const CHOICE_ROW = { rules: 6, type: 7 };
const STEP_ROW = 10;
const LIMIT_HEAD = STEP_ROW + STEPS.length + 2;
const START = "'Start here'";
/** The limit in force, as a cell reference. */
export const limit = Object.fromEntries(LIMITS.map(([key], i) => [key, `${START}!$F$${LIMIT_HEAD + 1 + i}`]));
const choice = `${START}!$B$${CHOICE_ROW.rules}&" rules, "&LOWER(${START}!$B$${CHOICE_ROW.type})&" fieldwork"`;

export const LOG_HEAD = ['Date', 'Start', 'End', 'Setting', 'Restricted or unrestricted', 'Independent or supervised', 'Individual or group', 'Observation minutes', 'Supervisor', 'Notes',
  'Hours', 'Check this line', 'Minutes counted', 'Month', 'Start, in minutes', 'End, in minutes', 'New contact', 'Observed minutes counted', 'Line status'];

const col = (c) => `Log!$${c}$${LOG_FIRST}:$${c}$${LOG_LAST}`;
const here = (c) => `$${c}$${LOG_FIRST}:$${c}$${LOG_LAST}`;

function logFormulas(r) {
  const [A, B, C, E, F, G, H, I, K, L, M, N, O, P, S] = [...'ABCEFGHIKLMNOPS'].map((c) => `${c}${r}`);
  const time = (c) => `AND(ISNUMBER(${c}),${c}>=0,${c}<1)`;
  const span = `MOD(ROUND(${C}*1440,0)-ROUND(${B}*1440,0),1440)`;
  const seen = (c) => `$${c}$${LOG_FIRST}:$${c}${r}`;
  return {
    K: `IF(${M}="","",${M}/60)`,
    L: `IF(${S}="","",IF(${S}="same","Not counted: the start and end are the same.",IF(${S}="long","Not counted: over 16 hours. Check AM and PM.",IF(${S}<>"ok","Not counted yet: add "&${S}&".",`
      + `IF(COUNTIFS(${here('O')},"<"&${P},${here('P')},">"&${O})>1,"Overlaps another line, so that time is counted twice.",`
      + `IF(AND(${C}<${B},${C}>0,DAY(${A}+1)=1),"Runs into next month: end it at 12:00 AM and put the rest on a new line.",`
      + `IF(AND(${H}<>"",OR(NOT(ISNUMBER(${H})),${H}<0,${H}>${M})),"Observation not counted: its minutes must fit inside the session.",`
      + `IF(${I}="","Counted. Add the supervisor.",IF(AND(${C}<${B},${C}>0),"OK. Ends the next day.","OK")))))))))`,
    M: `IF(${S}="ok",${span},"")`,
    N: `IF(${M}="","",INT(${A})-DAY(${A})+1)`,
    O: `IF(${M}="","",INT(${A})*1440+ROUND(${B}*1440,0))`,
    P: `IF(${M}="","",${O}+${M})`,
    // Back-to-back supervised lines are one meeting, so one contact.
    Q: `IF(${M}="","",IF(${F}<>"Supervised",0,IF(COUNTIFS(${here('N')},${N},${here('F')},"Supervised",${here('O')},"<"&${O},${here('P')},">="&${O})+COUNTIFS(${seen('N')},${N},${seen('F')},"Supervised",${seen('O')},${O})>1,0,1)))`,
    R: `IF(${M}="","",IF(ISNUMBER(${H}),IF(AND(${H}>=0,${H}<=${M}),ROUND(${H},0),0),0))`,
    S: `IF(COUNTA(A${r}:J${r})=0,"",IF(NOT(AND(ISNUMBER(${A}),${A}>=1)),"a date",IF(NOT(${time(B)}),"a start time",IF(NOT(${time(C)}),"an end time",`
      + `IF(AND(${E}<>"Restricted",${E}<>"Unrestricted"),"restricted or unrestricted",IF(AND(${F}<>"Independent",${F}<>"Supervised"),"independent or supervised",`
      + `IF(AND(${F}="Supervised",${G}<>"Individual",${G}<>"Group"),"individual or group",IF(${span}=0,"same",IF(${span}>960,"long","ok")))))))))`,
  };
}

export const MONTH_HEAD = ['Month', 'Total hours', 'Independent hours', 'Supervised hours', 'Supervised %', 'Supervisor contacts', 'Observations', 'Observed minutes', 'Individual hours', 'Group hours', 'Group share',
  'Total hours rule', 'Supervised % rule', 'Contacts rule', 'Observation rule', 'Group rule', 'Every rule met?', 'What is short, and notes', 'Total (h:mm)', 'Independent (h:mm)', 'Supervised (h:mm)', 'Unrestricted hours', 'Unrestricted share'];

function monthFormulas(r) {
  const c = (x) => `$${x}${r}`;
  const min = (x) => `ROUND(${c(x)}*60,0)`;
  const none = (f) => `IF(${c('A')}="","",${f})`;
  const rule = (test) => `IF(OR(${c('A')}="",${c('B')}=0,${limit.total}=""),"",IF(${test},"Met","Not met"))`;
  const sum = (from, ...more) => none(`SUMIFS(${col(from)},${col('N')},${c('A')}${more.map(([k, v]) => `,${col(k)},"${v}"`).join('')})`);
  const hours = (...more) => none(`SUMIFS(${col('M')},${col('N')},${c('A')}${more.map(([k, v]) => `,${col(k)},"${v}"`).join('')})/60`);
  const hm = (m) => `INT((${m})/60)&" h "&MOD(${m},60)&" min"`;
  const p = `ROUND(${limit.share}*1000,0)`;
  const extra = `ROUNDUP((${p}*${min('B')}-1000*${min('D')})/(1000-${p}),0)`;
  const firstSupervisor = `INDEX(${col('I')},MATCH(${c('A')},${col('N')},0))`;
  return {
    A: r === MONTH_FIRST ? `IF(COUNT(${col('N')})=0,"",MIN(${col('N')}))` : `IF(A${r - 1}="","",IF(EDATE(A${r - 1},1)>MAX(${col('N')}),"",EDATE(A${r - 1},1)))`,
    B: hours(),
    C: hours(['F', 'Independent']),
    D: hours(['F', 'Supervised']),
    // Rounded down, so a share that falls short never looks as if it got there.
    E: none(`IF(${c('B')}=0,0,ROUNDDOWN(${min('D')}*1000/${min('B')},0)/1000)`),
    F: sum('Q'),
    G: none(`COUNTIFS(${col('N')},${c('A')},${col('R')},">0")`),
    H: sum('R'),
    I: hours(['F', 'Supervised'], ['G', 'Individual']),
    J: hours(['F', 'Supervised'], ['G', 'Group']),
    K: none(`IF(${c('D')}=0,0,ROUNDUP(${min('J')}*1000/${min('D')},0)/1000)`),
    L: rule(`AND(${min('B')}>=${limit.min}*60,${min('B')}<=${limit.max}*60)`),
    M: rule(`${min('D')}*1000>=${p}*${min('B')}`),
    N: `IF(OR(${c('A')}="",${c('B')}=0,${limit.total}=""),"",IF(${limit.contacts}=0,"No minimum",IF(${c('F')}>=${limit.contacts},"Met","Not met")))`,
    O: rule(`AND(${c('G')}>=${limit.observations},${c('H')}>=${limit.observed})`),
    P: rule(`${min('J')}*1000<=ROUND(${limit.group}*1000,0)*${min('D')}`),
    Q: none(`IF(${limit.total}="","Choose the rules and type on Start here",IF(${c('B')}=0,"No hours",IF(COUNTIF($L${r}:$P${r},"Not met")=0,"Yes","No")))`),
    R: `IF(OR(${c('A')}="",${c('B')}=0,${limit.total}=""),"",TRIM(`
      + `IF(${min('B')}<${limit.min}*60,${hm(`${limit.min}*60-${min('B')}`)}&" short of "&${limit.min}&" h. ","")`
      + `&IF(${min('B')}>${limit.max}*60,${hm(`${min('B')}-${limit.max}*60`)}&" over "&${limit.max}&" h. ","")`
      + `&IF(${c('M')}="Not met",${hm(extra)}&" more supervised time needed. ","")`
      + `&IF(${c('N')}="Not met",${limit.contacts}-${c('F')}&" more contacts needed. ","")`
      + `&IF(${c('G')}<${limit.observations},"No observation with a client. ","")`
      + `&IF(${c('H')}<${limit.observed},${limit.observed}-${c('H')}&" more observed minutes needed. ","")`
      + `&IF(${c('P')}="Not met","Group is over half of supervised time. ","")`
      + `&IF(${firstSupervisor}="","",IF(COUNTIFS(${col('N')},${c('A')},${col('I')},"<>"&${firstSupervisor},${col('I')},"<>")>0,"More than one supervisor: see step 6 on Start here.",""))))`,
    S: none(`${c('B')}/24`),
    T: none(`${c('C')}/24`),
    U: none(`${c('D')}/24`),
    V: hours(['E', 'Unrestricted']),
    W: none(`IF(${c('B')}=0,0,ROUNDDOWN(${min('V')}*1000/${min('B')},0)/1000)`),
  };
}

const mcol = (c) => `Months!$${c}$${MONTH_FIRST}:$${c}$${MONTH_LAST}`;
/** Totals rows: key, label, formula or null for a box to type in, number format, note. B-cells refer to each other by key. */
const TOTALS = [
  ['h1', 'Progress to the required hours'],
  ['need', 'Hours needed to qualify', () => limit.total, '#,##0', 'From the rules and fieldwork type on Start here.'],
  ['logged', 'Hours logged', () => `SUM(${mcol('B')})`, '#,##0.00', 'Every counted line on the Log sheet.'],
  ['good', 'Hours in months that meet every rule', () => `SUMIFS(${mcol('B')},${mcol('Q')},"Yes")`, '#,##0.00', 'A month you are still working on may show 0 until it meets every rule.'],
  ['missed', 'Hours in months that miss a rule', (b) => `ROUND(${b.logged}-${b.good},4)`, '#,##0.00', 'Not in your progress. See step 8 on Start here.'],
  ['other', 'Hours from your other copies of this file', null, '#,##0.00', 'Type them in, for the same fieldwork type only: “Hours in months that meet every rule” from each copy.'],
  ['progress', 'Progress so far', (b) => `SUM(${b.good},${b.other})`, '#,##0.00', ''],
  ['left', 'Hours still to go', (b) => `IF(${b.need}="","",MAX(0,${b.need}-${b.progress}))`, '#,##0.00', ''],
  ['part', 'Progress, %', (b) => `IF(${b.need}="","",MIN(1,ROUNDDOWN(ROUND(${b.progress}*60,0)*1000/(${b.need}*60),0)/1000))`, '0.0%', 'Mixing both types? Concentrated hours × 1.33, plus supervised hours, must reach 2,000 (Handbook p. 12). Work that out separately.'],
  ['h2', 'Overall unrestricted share'],
  ['least', 'Unrestricted share needed', () => limit.unrestricted, '0%', 'Counted over all your fieldwork, not month by month.'],
  ['un', 'Unrestricted hours logged', () => `SUM(${mcol('V')})`, '#,##0.00', ''],
  ['share', 'Unrestricted share of all hours logged', (b) => `IF(${b.logged}=0,0,ROUNDDOWN(ROUND(${b.un}*60,0)*1000/ROUND(${b.logged}*60,0),0)/1000)`, '0.0%', ''],
  ['shareMet', 'Is that enough?', (b) => share(b, b.un, b.logged), '@', ''],
  ['unGood', 'Unrestricted hours in months that meet every rule', () => `SUMIFS(${mcol('V')},${mcol('Q')},"Yes")`, '#,##0.00', ''],
  ['unOther', 'Unrestricted hours from your other copies', null, '#,##0.00', 'Type them in: “Unrestricted hours in months that meet every rule” from each copy.'],
  ['shareGood', 'Unrestricted share of your progress hours', (b) => `IF(${b.progress}=0,0,ROUNDDOWN(ROUND(SUM(${b.unGood},${b.unOther})*60,0)*1000/ROUND(${b.progress}*60,0),0)/1000)`, '0.0%', 'The one to watch as you get close to applying, because only hours that count go on your forms.'],
  ['shareGoodMet', 'Is that enough?', (b) => share(b, `SUM(${b.unGood},${b.unOther})`, b.progress), '@', ''],
  ['h3', 'Dates and things to fix'],
  ['first', 'First month logged', () => `Months!$A$${MONTH_FIRST}`, 'mmmm yyyy', ''],
  ['last', 'Last month of the five-year window', (b) => `IF(${b.first}="","",EDATE(${b.first},59))`, 'mmmm yyyy', 'All your hours must fall within five years, counted by calendar month (Handbook p. 13). Check this against your earliest copy.'],
  ['unfinished', 'Lines not counted', () => `MAX(COUNTA(${col('A')}),COUNTA(${col('B')}),COUNTA(${col('C')}))-COUNT(${col('M')})`, '0', 'Should be 0. The “Check this line” column on the Log sheet says what each one needs.'],
  ['outside', 'Hours outside the five years on the Months sheet', (b) => `ROUND(SUM(${col('M')})/60-${b.logged},2)`, '#,##0.00', 'Should be 0. If not, look for a mistyped year on the Log sheet.'],
];
function share(b, part, whole) {
  return `IF(OR(${b.least}="",${whole}=0),"",IF(ROUND(${part}*60,0)*1000>=ROUND(${b.least}*1000,0)*ROUND(${whole}*60,0),"Yes","Not yet"))`;
}
export const TOTAL_ROW = Object.fromEntries(TOTALS.map(([key], i) => [key, i + 4]));

const INK = 'FF1F2328', YELLOW = 'FFFFF8DC', GRAY = 'FFF1F1EF', HEAD = 'FF243B53', LINE = 'FFC9C9C4';
const fill = (argb) => ({ type: 'pattern', pattern: 'solid', fgColor: { argb } });
const edge = { style: 'thin', color: { argb: LINE } };
const box = { top: edge, left: edge, bottom: edge, right: edge };
const font = (more) => ({ name: 'Arial', size: 10, color: { argb: INK }, ...more });

/** The whole workbook. `sessions` are Log rows (columns A to J) for tests; `cached(sheet, address)` supplies each formula's value. */
export function build({ ruleSet = 2027, type = 'Supervised', sessions = [], cached } = {}) {
  const ExcelJS = deps()('exceljs');
  const wb = new ExcelJS.Workbook();
  wb.creator = 'Lonexa LLC';
  wb.lastModifiedBy = 'Lonexa LLC';
  wb.created = wb.modified = new Date(`${CHECKED}T12:00:00Z`);
  wb.calcProperties.fullCalcOnLoad = true;
  const formula = (ws, address, f) => { ws.getCell(address).value = { formula: f, result: cached?.(ws.name, address) }; };
  const page = (landscape) => ({ orientation: landscape ? 'landscape' : 'portrait', paperSize: 1, fitToPage: true, fitToWidth: 1, fitToHeight: 0, margins: { left: 0.4, right: 0.4, top: 0.5, bottom: 0.5, header: 0.2, footer: 0.2 } });
  const header = (ws, row, labels, height, from = 1) => {
    labels.forEach((text, i) => Object.assign(ws.getCell(row, from + i), { value: text, font: font({ bold: true, color: { argb: 'FFFFFFFF' } }), fill: fill(HEAD), border: box, alignment: { wrapText: true, vertical: 'middle', horizontal: 'center' } }));
    ws.getRow(row).height = height;
  };

  // Start here
  const s = wb.addWorksheet('Start here', { views: [{ showGridLines: false }], pageSetup: { ...page(true), fitToHeight: 1 } });
  [46, 17, 17, 17, 17, 17, 46].forEach((w, i) => { s.getColumn(i + 1).width = w; });
  const say = (row, text, more = {}, height = 16) => {
    s.mergeCells(row, 1, row, 7);
    Object.assign(s.getCell(row, 1), { value: text, font: font(more), alignment: { wrapText: true, vertical: 'top' } });
    s.getRow(row).height = height;
  };
  say(1, 'BCBA fieldwork tracker', { size: 18, bold: true }, 27);
  say(2, 'The BACB, not this file, decides whether hours count.', { size: 12, bold: true }, 19);
  say(3, 'This is an unofficial personal record for BCBA trainees. It is not affiliated with, endorsed by or sponsored by the Behavior Analyst Certification Board (BACB). BCaBA numbers are different and are not in it.', {}, 28);
  say(5, 'Your choices', { size: 12, bold: true }, 19);
  const pick = (row, label, value, list, note) => {
    Object.assign(s.getCell(row, 1), { value: label, font: font({ bold: true }), alignment: { vertical: 'middle' } });
    Object.assign(s.getCell(row, 2), { value, font: font({ bold: true, size: 12 }), fill: fill(YELLOW), border: box, alignment: { horizontal: 'center', vertical: 'middle' },
      dataValidation: { type: 'list', allowBlank: false, formulae: [`"${list.join(',')}"`], showErrorMessage: true, errorTitle: 'Choose from the list', error: `Choose ${list.join(' or ')}.` } });
    s.mergeCells(row, 3, row, 7);
    Object.assign(s.getCell(row, 3), { value: note, font: font(), alignment: { wrapText: true, horizontal: 'left', vertical: 'middle', indent: 1 } });
    s.getRow(row).height = 24;
  };
  pick(CHOICE_ROW.rules, 'Rules', ruleSet, ['2022', '2027'], '2022 if you apply before January 1, 2027. 2027 if you apply on or after it, even for hours you did earlier.');
  pick(CHOICE_ROW.type, 'Fieldwork type', type, Object.values(TYPES), 'Supervised needs 2,000 hours. Concentrated needs 1,500 hours with more supervision each month.');
  say(STEP_ROW - 1, 'How to use it', { size: 12, bold: true }, 19);
  STEPS.forEach((text, i) => say(STEP_ROW + i, `${i + 1}. ${text}`, {}, text.length > 145 ? 28 : 16));

  say(LIMIT_HEAD - 1, `The limits this file uses, checked against the BACB’s documents on ${CHECKED_WORDS}`, { size: 12, bold: true }, 19);
  header(s, LIMIT_HEAD, ['Rule', ...COLUMNS.map(([set, t]) => `${set} ${TYPES[t]}`), 'Your choice', 'Where the BACB says it'], 30);
  LIMITS.forEach(([, label, value, numFmt, source], i) => {
    const row = LIMIT_HEAD + 1 + i;
    s.getCell(row, 1).value = label;
    COLUMNS.forEach(([set, t], k) => { s.getCell(row, 2 + k).value = value(RULES[set][t]); });
    formula(s, `F${row}`, `IFERROR(INDEX($B${row}:$E${row},MATCH($B$${CHOICE_ROW.rules}&" "&$B$${CHOICE_ROW.type},$B$${LIMIT_HEAD}:$E$${LIMIT_HEAD},0)),"")`);
    s.getCell(row, 7).value = source;
    for (let c = 1; c <= 7; c++) {
      const cell = s.getCell(row, c);
      Object.assign(cell, { font: font({ bold: c === 6 }), border: box, alignment: { vertical: 'middle', horizontal: c > 1 && c < 7 ? 'center' : 'left', wrapText: true } });
      if (c > 1 && c < 7) cell.numFmt = numFmt;
      if (c === 6) cell.fill = fill(GRAY);
    }
    s.getRow(row).height = 17;
  });
  let row = LIMIT_HEAD + LIMITS.length + 2;
  say(row++, 'Sources', { size: 12, bold: true }, 19);
  const link = (text, hyperlink) => say(row++, { text, hyperlink }, { color: { argb: 'FF0B57A4' }, underline: true });
  for (const [name, url] of SOURCES) link(`${name}: ${url}`, url);
  say(row++, 'If anything here disagrees with bacb.com, bacb.com is right.');
  row++;
  link('Trainee Hours, lonexa.ai/trainee-hours', 'https://lonexa.ai/trainee-hours/');

  // Log
  const l = wb.addWorksheet('Log', { views: [{ state: 'frozen', xSplit: 1, ySplit: LOG_FIRST - 1 }], pageSetup: { ...page(true), printTitlesRow: `${LOG_FIRST - 1}:${LOG_FIRST - 1}` } });
  [12, 10, 10, 15, 15, 15, 13, 13, 20, 38, 8, 40, 10, 11, 12, 12, 10, 12, 16].forEach((w, i) => { l.getColumn(i + 1).width = w; });
  Object.assign(l.getCell('A1'), { value: 'One line per session. Fill in the yellow columns; the gray ones work themselves out. Leave out client names, initials and anything else that could identify a client.', font: font({ bold: true }) });
  l.getRow(1).height = 18;
  header(l, LOG_FIRST - 1, LOG_HEAD, 42);
  const list = (items, strict, prompt) => ({ type: 'list', allowBlank: true, formulae: [`"${items.join(',')}"`], showErrorMessage: strict, errorTitle: 'Choose from the list', error: `Choose ${items.join(' or ')}.`, ...(prompt && { showInputMessage: true, promptTitle: 'Setting', prompt }) });
  const time = { type: 'decimal', operator: 'between', allowBlank: true, formulae: [0, 0.999999], showErrorMessage: true, errorStyle: 'warning', errorTitle: 'Time', error: 'Type a time such as 9:30 AM or 21:30.' };
  const inputs = {
    A: { look: { numFmt: 'm/d/yyyy' }, valid: { type: 'date', operator: 'greaterThanOrEqual', allowBlank: true, formulae: [new Date('2015-01-01T00:00:00Z')], showErrorMessage: true, errorTitle: 'Date', error: 'Type a date such as 1/15/2027.' } },
    B: { look: { numFmt: 'h:mm AM/PM' }, valid: time },
    C: { look: { numFmt: 'h:mm AM/PM' }, valid: time },
    D: { valid: list(['Clinic', 'School', 'Home', 'Community', 'Office', 'Remote', 'Other'], false, 'Choose one or type your own. Leave out client names and addresses.') },
    E: { valid: list(['Restricted', 'Unrestricted'], true) },
    F: { valid: list(['Independent', 'Supervised'], true) },
    G: { valid: list(['Individual', 'Group'], true) },
    H: { look: { numFmt: '0' }, valid: { type: 'whole', operator: 'between', allowBlank: true, formulae: [0, 960], showErrorMessage: true, errorTitle: 'Observation minutes', error: 'Type whole minutes, such as 45.' } },
    I: {}, J: { look: { alignment: { wrapText: true, vertical: 'top' } } },
  };
  for (const [c, { valid }] of Object.entries(inputs)) if (valid) l.getCell(`${c}${LOG_FIRST}`).dataValidation = valid; // save() stretches these down the sheet
  const outs = { K: '0.00', L: '@', M: '0', N: 'mmm yyyy', O: '0', P: '0', Q: '0', R: '0', S: '@' };
  for (let r = LOG_FIRST; r <= LOG_LAST; r++) {
    for (const [c, more] of Object.entries(inputs)) Object.assign(l.getCell(`${c}${r}`), { font: font(), fill: fill(YELLOW), border: box, alignment: { vertical: 'top' }, ...more.look });
    const f = logFormulas(r);
    for (const [c, numFmt] of Object.entries(outs)) {
      formula(l, `${c}${r}`, f[c]);
      // "General" for words: a text format would turn an edited formula into plain text.
      Object.assign(l.getCell(`${c}${r}`), { font: font(), fill: fill(GRAY), border: box, alignment: { vertical: 'top', wrapText: c === 'L' }, ...(numFmt !== '@' && { numFmt }) });
    }
  }
  sessions.forEach((line, i) => line.forEach((v, k) => { if (v !== null && v !== undefined && v !== '') l.getCell(LOG_FIRST + i, k + 1).value = v; }));
  const red = { font: { color: { argb: 'FF9A1F16' }, bold: true } };
  const green = { font: { color: { argb: 'FF1B5E20' }, bold: true } };
  const when = (ws, ref, pairs) => ws.addConditionalFormatting({ ref, rules: pairs.map(([f, style], i) => ({ type: 'expression', formulae: [f], style, priority: i + 1 })) });
  when(l, `L${LOG_FIRST}:L${LOG_LAST}`, [[`AND($L${LOG_FIRST}<>"",LEFT($L${LOG_FIRST},2)<>"OK",LEFT($L${LOG_FIRST},8)<>"Counted.")`, red]]);

  // Months
  const m = wb.addWorksheet('Months', { views: [{ state: 'frozen', xSplit: 1, ySplit: MONTH_FIRST - 1 }], pageSetup: { ...page(true), printTitlesRow: `3:4` } });
  [12, 12, 12, 11, 15, 13, 13, 13, 10, 9, 13, 13, 11, 13, 12, 10, 11, 52, 9, 12, 11, 12, 13].forEach((w, i) => { m.getColumn(i + 1).width = w; });
  formula(m, 'A1', `"Checked against the "&${choice}&". Change this on Start here."`);
  m.getCell('A1').font = font({ bold: true, size: 12 });
  Object.assign(m.getCell('A2'), { value: 'Months appear as you fill in the Log. The h:mm columns are for the 2027 form, which asks for hours and minutes. The BACB, not this file, decides whether hours count.', font: font() });
  header(m, 3, MONTH_HEAD, 42);
  const limits = { A: '"Limit"', B: `IF(${limit.min}="","",${limit.min}&" to "&${limit.max})`, E: limit.share, F: limit.contacts, G: limit.observations, H: limit.observed, K: limit.group, W: limit.unrestricted };
  const limitFmt = { E: '"at least "0.0%', F: '"at least "0;-0;"no minimum"', G: '"at least "0;-0;"–"', H: '"at least "0;-0;"–"', K: '"at most "0%', W: '"overall "0%' };
  const mFmt = { A: 'mmm yyyy', E: '0.0%', F: '0', G: '0', H: '0', K: '0.0%', S: '[h]:mm', T: '[h]:mm', U: '[h]:mm', W: '0.0%' };
  const letters = MONTH_HEAD.map((_, i) => String.fromCharCode(65 + i));
  for (const c of letters) {
    if (c === 'A') m.getCell('A4').value = 'Limit'; else if (limits[c]) formula(m, `${c}4`, limits[c]);
    Object.assign(m.getCell(`${c}4`), { font: font({ italic: true, size: 9 }), fill: fill(GRAY), border: box, alignment: { horizontal: 'center', vertical: 'middle', wrapText: true }, ...(limitFmt[c] && { numFmt: limitFmt[c] }) });
  }
  m.getRow(4).height = 26;
  for (let r = MONTH_FIRST; r <= MONTH_LAST; r++) {
    const f = monthFormulas(r);
    for (const c of letters) {
      formula(m, `${c}${r}`, f[c]);
      Object.assign(m.getCell(`${c}${r}`), { font: font({ bold: c === 'A' || c === 'Q' }), border: box, alignment: { vertical: 'top', wrapText: c === 'R', horizontal: c === 'R' || c === 'A' ? 'left' : 'center' } });
      if (!'LMNOPQR'.includes(c)) m.getCell(`${c}${r}`).numFmt = mFmt[c] ?? '0.00';
    }
  }
  when(m, `L${MONTH_FIRST}:Q${MONTH_LAST}`, [[`OR(L${MONTH_FIRST}="Not met",L${MONTH_FIRST}="No")`, red], [`OR(L${MONTH_FIRST}="Met",L${MONTH_FIRST}="Yes")`, green]]);

  // Totals
  const t = wb.addWorksheet('Totals', { views: [{ showGridLines: false }], pageSetup: page(false) });
  [48, 18, 70].forEach((w, i) => { t.getColumn(i + 1).width = w; });
  formula(t, 'A1', `"Totals under the "&${choice}`);
  t.getCell('A1').font = font({ bold: true, size: 14 });
  Object.assign(t.getCell('A2'), { value: 'The BACB, not this file, decides whether hours count.', font: font() });
  const b = Object.fromEntries(Object.entries(TOTAL_ROW).map(([k, r]) => [k, `$B$${r}`]));
  for (const [key, label, f, numFmt, note] of TOTALS) {
    const r = TOTAL_ROW[key];
    t.getRow(r).height = f === undefined ? 26 : 28;
    if (f === undefined) { Object.assign(t.getCell(`A${r}`), { value: label, font: font({ bold: true, size: 12 }), alignment: { vertical: 'bottom' } }); continue; }
    Object.assign(t.getCell(`A${r}`), { value: label, font: font(), border: box, alignment: { vertical: 'middle', wrapText: true } });
    if (f) formula(t, `B${r}`, f(b));
    Object.assign(t.getCell(`B${r}`), { font: font({ bold: true, size: 11 }), border: box, fill: fill(f ? GRAY : YELLOW), alignment: { horizontal: 'right', vertical: 'middle' }, ...(numFmt !== '@' && { numFmt }) });
    if (!f) t.getCell(`B${r}`).dataValidation = { type: 'decimal', operator: 'greaterThanOrEqual', allowBlank: true, formulae: [0], showErrorMessage: true, errorTitle: 'Hours', error: 'Type hours as a number, such as 412.5.' };
    Object.assign(t.getCell(`C${r}`), { value: note, font: font({ size: 9 }), border: box, alignment: { horizontal: 'left', vertical: 'middle', wrapText: true, indent: 1 } });
  }
  return wb;
}

/**
 * Writes the file, with each Log drop-down list and check covering its whole column.
 * Set cell by cell, exceljs writes ranges that overlap, which Excel can call damaged.
 */
export async function save(wb, path) {
  const zip = await deps()('jszip').loadAsync(await wb.xlsx.writeBuffer());
  const name = `xl/worksheets/sheet${wb.getWorksheet('Log').id}.xml`;
  const xml = await zip.file(name).async('string');
  zip.file(name, xml.replace(/<dataValidations.*<\/dataValidations>/s, (all) => all.replace(new RegExp(`sqref="([A-H])${LOG_FIRST}(?::([A-H])${LOG_FIRST})?"`, 'g'), (_, from, to) => `sqref="${from}${LOG_FIRST}:${to ?? from}${LOG_LAST}"`)));
  // The file format wants each font's parts in this order.
  const ORDER = ['b', 'i', 'u', 'sz', 'color', 'name', 'family', 'charset', 'scheme'];
  const styles = await zip.file('xl/styles.xml').async('string');
  zip.file('xl/styles.xml', styles.replace(/<font>(.*?)<\/font>/gs, (_, inner) => `<font>${inner.match(/<[^>]+>/g).sort((a, b) => ORDER.indexOf(/\w+/.exec(a)[0]) - ORDER.indexOf(/\w+/.exec(b)[0])).join('')}</font>`));
  writeFileSync(path, await zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE', compressionOptions: { level: 9 } }));
}

/** Opens workbooks in LibreOffice, recalculates and saves them. Returns, for each, (sheet, address) -> value. */
export async function calculate(...books) {
  const dir = mkdtempSync(join(tmpdir(), 'fieldwork-xlsx-'));
  const files = books.map((_, i) => `book${i}.xlsx`);
  await Promise.all(books.map((wb, i) => save(wb, join(dir, files[i]))));
  // Three at a time, each LibreOffice with its own profile.
  await Promise.all([0, 1, 2].map(async (n) => {
    const mine = files.filter((_, i) => i % 3 === n).map((f) => join(dir, f));
    if (mine.length) await promisify(execFile)(process.env.SOFFICE ?? 'soffice', [`-env:UserInstallation=file://${dir}/profile${n}`, '--headless', '--convert-to', 'xlsx', '--outdir', join(dir, 'out'), ...mine]);
  }));
  return Promise.all(files.map((f) => readValues(join(dir, 'out', f))));
}

const unescape = (s) => s.replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(n)).replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');
/** The value saved in every cell, read straight from the file: exceljs can't tell a 0 from an empty result. Dates are day numbers. */
export async function readValues(path) {
  const zip = await deps()('jszip').loadAsync(readFileSync(path));
  const xml = (name) => zip.file(name)?.async('string') ?? '';
  const words = (s) => [...s.matchAll(/<t(?: [^>]*)?>([^<]*)<\/t>/g)].map((m) => unescape(m[1])).join('');
  const strings = [...(await xml('xl/sharedStrings.xml')).matchAll(/<si>([\s\S]*?)<\/si>/g)].map((m) => words(m[1]));
  const names = [...(await xml('xl/workbook.xml')).matchAll(/<sheet [^>]*?name="([^"]+)"/g)].map((m) => unescape(m[1]));
  const sheets = {};
  for (const [i, name] of names.entries()) {
    sheets[name] = new Map();
    for (const [, attrs, inner = ''] of (await xml(`xl/worksheets/sheet${i + 1}.xml`)).matchAll(/<c ([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const type = /\bt="(\w+)"/.exec(attrs)?.[1] ?? 'n';
      const v = /<v(?: [^>]*)?>([^<]*)<\/v>/.exec(inner)?.[1];
      const value = type === 's' ? strings[Number(v)] : type === 'inlineStr' ? words(inner) : type === 'n' ? (v === undefined ? '' : Number(v)) : unescape(v ?? '');
      sheets[name].set(/\br="([A-Z]+\d+)"/.exec(attrs)[1], type === 'e' ? { error: v } : value);
    }
  }
  return (sheet, address) => {
    const v = sheets[sheet].get(address) ?? '';
    if (v.error) throw new Error(`${sheet}!${address}: ${v.error}`);
    return v;
  };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  // The file carries the values it opens with, so previews and Protected View show them too.
  await save(build({ cached: (await calculate(build()))[0] }), OUT);
  console.log(`wrote ${OUT}`);
}
