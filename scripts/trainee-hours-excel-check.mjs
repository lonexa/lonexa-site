/**
 * Fills the fieldwork tracker workbook with made-up sessions, has LibreOffice work
 * its formulas out, and compares every month and total with the app's own engine.ts
 * and rules.ts, and with the log on /trainee-hours/fieldwork-log/. How to run it is
 * in trainee-hours-excel.mjs.
 *
 * Two differences from the app are on purpose. Back-to-back supervised lines are
 * one contact, as in the page's log. And a month that misses a rule adds 0 hours,
 * where the app estimates what a 2022 supervised month could be reduced to.
 */
import assert from 'node:assert/strict';
import { addUp } from '../assets/trainee-hours/fieldwork-log.js';
import { evaluate, monthOf, monthReports, progress, shiftMonth, windowEnd } from './trainee-hours/engine.ts';
import { RULES } from './trainee-hours/rules.ts';
import { LOG_FIRST, LOG_LAST, MONTH_FIRST, MONTH_LAST, OUT, TOTAL_ROW, build, calculate, deps, readValues } from './trainee-hours-excel.mjs';

const at = (m) => `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
/** One session, `minutes` long from `start` minutes after midnight. */
const line = (date, start, minutes, more = {}) => ({ date, start, minutes, supervised: false, group: false, restricted: false, observed: 0, supervisor: 'Supervisor A', ...more });
const appSession = (s) => ({ id: '', onDate: s.date, minutes: s.minutes, supervised: s.supervised, group: s.group, restricted: s.restricted, observationMinutes: s.observed, supervisorId: '' });
const pageRow = (s) => ({
  date: s.date, start: at(s.start), end: at(s.start + s.minutes), kind: s.supervised ? 'sup' : 'ind', format: s.supervised ? (s.group ? 'grp' : 'one') : '', activity: s.restricted ? 'r' : 'u',
  ...(s.observed && { obsFrom: at(s.start), obsTo: at(s.start + s.observed) }),
});
const logRow = (s) => [new Date(`${s.date}T00:00:00Z`), (s.start % 1440) / 1440, ((s.start + s.minutes) % 1440) / 1440, 'Clinic', s.restricted ? 'Restricted' : 'Unrestricted',
  s.supervised ? 'Supervised' : 'Independent', s.supervised ? (s.group ? 'Group' : 'Individual') : null, s.observed || null, s.supervisor, 'Made-up session'];

/** A month's worth of lines: supervised time split over `contacts` evenings, the rest over the days. */
function month(ym, { total = 6000, individual = 375, group = 225, contacts = 6, observed = 90, restricted = 2000 } = {}) {
  const lines = [];
  const day = (n) => `${ym}-${String(n).padStart(2, '0')}`;
  const groups = group ? Math.max(1, Math.floor(contacts / 2)) : 0;
  const deal = (minutes, parts, make) => { for (let i = 0; i < parts; i++) { const m = Math.floor(minutes / parts) + (i < minutes % parts ? 1 : 0); if (m) make(m); } };
  let evening = 1;
  deal(individual, contacts - groups, (m) => lines.push(line(day(evening++), 1080, m, { supervised: true })));
  deal(group, groups, (m) => lines.push(line(day(evening++), 1080, m, { supervised: true, group: true })));
  let left = restricted;
  let n = 1;
  deal(total - individual - group, 27, (m) => { lines.push(line(day(n++), 420, m, { restricted: left >= m })); if (left >= m) left -= m; });
  const longest = [...lines].sort((a, b) => b.minutes - a.minutes);
  deal(observed, observed > 1 ? 2 : 1, (m) => { longest.shift().observed = m; });
  return lines;
}

// Each case is a month of its own. Every limit is tried one minute (or one contact) under, on and over.
const CASES = [
  ['everything met', {}],
  ...[1199, 1200, 1201].map((total) => [`${total} min in all`, { total, restricted: 300 }]),
  ...[7799, 7800, 7801, 9599, 9600, 9601].map((total) => [`${total} min in all`, { total, individual: 600, group: 400 }]),
  ...[299, 300, 301, 449, 450, 451, 599, 600, 601].map((sup) => [`${sup} of 6000 min supervised`, { individual: sup - 100, group: 100 }]),
  ...[1, 3, 4, 5, 6, 7].map((contacts) => [`${contacts} contacts`, { contacts, ...(contacts === 1 && { individual: 700, group: 0 }) }]),
  ...[0, 1, 59, 60, 61, 89, 90, 91].map((observed) => [`${observed} min observed`, { observed }]),
  ...[299, 300, 301].map((group) => [`${group} of 600 min in a group`, { individual: 600 - group, group }]),
  ['nothing supervised', { individual: 0, group: 0, contacts: 0 }],
];
const first = '2023-03';
const plan = CASES.map(([name, spec], i) => [name, month(shiftMonth(first, i), spec)]);
let next = CASES.length;
const add = (name, make) => { const ym = shiftMonth(first, next++); plan.push([`${name} (${ym})`, make(ym)]); };
add('empty month', () => []);
add('past midnight', (ym) => [...month(ym, { total: 5000 }), line(`${ym}-28`, 1350, 165), line(`${ym}-20`, 1430, 45, { supervised: true, observed: 30 })]);
add('ends at midnight on the last day', (ym) => { const last = new Date(Date.UTC(Number(ym.slice(0, 4)), Number(ym.slice(5)), 0)).toISOString().slice(0, 10); return [...month(ym), line(last, 1320, 120)]; });
add('the rest of it, from midnight on the 1st', (ym) => [line(`${ym}-01`, 0, 75), ...month(ym)]);
add('runs past the end of the month in one line', (ym) => { const last = new Date(Date.UTC(Number(ym.slice(0, 4)), Number(ym.slice(5)), 0)).toISOString().slice(0, 10); return [...month(ym), line(last, 1320, 150)]; });
add('back-to-back supervised lines', (ym) => [...month(ym, { contacts: 3 }), line(`${ym}-15`, 1080, 30, { supervised: true }), line(`${ym}-15`, 1110, 30, { supervised: true, restricted: true }), line(`${ym}-16`, 1080, 30, { supervised: true }), line(`${ym}-16`, 1111, 30, { supervised: true })]);
assert.ok(next <= MONTH_LAST - MONTH_FIRST + 1);
const everything = plan.flatMap(([, lines]) => lines).reverse(); // the Log needs no order

const combos = Object.keys(RULES).flatMap((set) => Object.keys(RULES[set]).map((type) => ({ set, type })));
const book = ({ set, type }, sessions) => build({ ruleSet: Number(set), type: type[0].toUpperCase() + type.slice(1), sessions });

// Unrestricted share at 60%, and a finished 2,000 hours.
const share = [3599, 3600, 3601].map((un) => month('2027-02', { restricted: 0 }).map((s) => ({ ...s })).reduce((acc, s) => {
  const free = acc.free; const u = Math.min(free, s.minutes);
  if (u) acc.lines.push({ ...s, minutes: u, observed: Math.min(s.observed, u) });
  if (u < s.minutes) acc.lines.push({ ...s, start: s.start + u, minutes: s.minutes - u, restricted: true, observed: s.observed - Math.min(s.observed, u) });
  acc.free -= u; return acc;
}, { free: un, lines: [] }).lines);
const long = Array.from({ length: 16 }, (_, i) => month(shiftMonth('2026-11', i), { total: 7800, individual: 600, group: 300 })).flat();

const bad = [
  [['not a date', 0.4, 0.5, '', 'Restricted', 'Independent'], 'Not counted yet: add a date.'],
  [[new Date('2027-01-04'), null, 0.5, '', 'Restricted', 'Independent'], 'Not counted yet: add a start time.'],
  [[new Date('2027-01-04'), 0.4, 'noon', '', 'Restricted', 'Independent'], 'Not counted yet: add an end time.'],
  [[new Date('2027-01-04'), 0.4, 0.5, '', '', 'Independent'], 'Not counted yet: add restricted or unrestricted.'],
  [[new Date('2027-01-04'), 0.4, 0.5, '', 'Restricted', ''], 'Not counted yet: add independent or supervised.'],
  [[new Date('2027-01-04'), 0.4, 0.5, '', 'Restricted', 'Supervised', ''], 'Not counted yet: add individual or group.'],
  [[new Date('2027-01-04'), 0.5, 0.5, '', 'Restricted', 'Independent'], 'Not counted: the start and end are the same.'],
  [[new Date('2027-01-04'), 0.5, 0.25, '', 'Restricted', 'Independent'], 'Not counted: over 16 hours. Check AM and PM.'],
  [[new Date('2027-01-05'), 0.25, 0.5, '', 'Restricted', 'Independent', '', 361, 'S'], 'Observation not counted: its minutes must fit inside the session.'],
  [[new Date('2027-01-06'), 0.25, 0.5, '', 'Restricted', 'Independent', '', '', ''], 'Counted. Add the supervisor.'],
  [[new Date('2027-01-07'), 0.25, 0.5, '', 'Restricted', 'Independent', '', '', 'S'], 'Overlaps another line, so that time is counted twice.'],
  [[new Date('2027-01-07'), 0.4, 0.6, '', 'Restricted', 'Independent', '', '', 'S'], 'Overlaps another line, so that time is counted twice.'],
  [[new Date('2027-01-31'), 0.9, 0.05, '', 'Restricted', 'Independent', '', '', 'S'], 'Runs into next month: end it at 12:00 AM and put the rest on a new line.'],
  [[new Date('2027-01-30'), 0.9, 0.05, '', 'Restricted', 'Independent', '', '', 'T'], 'OK. Ends the next day.'],
  [[new Date('2027-01-29'), 0.9, 0, '', 'Restricted', 'Independent', '', '', 'S'], 'OK'],
];

const unset = build({ sessions: long.map(logRow) });
unset.getWorksheet('Start here').getCell('B7').value = null;
const shipped = new (deps()('exceljs').Workbook)();
await shipped.xlsx.readFile(OUT);
const opensWith = await readValues(OUT);
const books = [...combos.map((c) => book(c, everything.map(logRow))), ...share.map((s) => book({ set: '2027', type: 'supervised' }, s.map(logRow))),
  book({ set: '2022', type: 'supervised' }, long.map(logRow)), build({ sessions: bad.map(([row]) => row) }), build(), unset];
const results = await calculate(...books);
let compared = 0;
const same = (got, want, what) => { compared++; assert.deepEqual(got, want, what); };
const near = (got, want, what) => { compared++; assert.ok(Math.abs(got - want) < 1e-9, `${what}: ${got}, not ${want}`); };
const ymOf = (v) => (typeof v === 'number' ? new Date((v - 25569) * 86_400_000).toISOString().slice(0, 7) : v);

const COLS = { totalMinutes: 'B', independentMinutes: 'C', supervisedMinutes: 'D', individualMinutes: 'I', groupMinutes: 'J', unrestrictedMinutes: 'V' };
const CHECKS = { supervision: 'M', contacts: 'N', observation: 'O', group: 'P' };
function compareMonths(get, sessions, { set, type }, names = []) {
  const months = [...new Set(sessions.map((s) => monthOf(s.date)))].sort();
  let r = MONTH_FIRST;
  for (let ym = months[0]; ym <= months.at(-1); ym = shiftMonth(ym, 1), r++) {
    const mine = sessions.filter((s) => monthOf(s.date) === ym);
    const what = (x) => `${set} ${type}, ${names[r - MONTH_FIRST] ?? ''} ${ym}: ${x}`;
    const m = (c) => get('Months', `${c}${r}`);
    const v = evaluate(mine.map(appSession), set, type);
    const page = addUp(mine.map(pageRow)).totals;
    same(ymOf(m('A')), ym, what('month'));
    for (const [key, c] of Object.entries(COLS)) { near(m(c) * 60, v.totals[key], what(key)); same(page[key], v.totals[key], what(`${key}, page`)); }
    same(m('F'), page.contacts, what('contacts'));
    same(m('G'), v.totals.observations, what('observations'));
    same(m('H'), v.totals.observationMinutes, what('observed'));
    if (!mine.length) { same(m('Q'), 'No hours', what('empty')); same(v.passes, false, what('empty, app')); same(v.countedMinutes, 0, what('empty, app')); continue; }
    const splitContact = page.contacts !== v.totals.contacts;
    const status = Object.fromEntries(v.checks.map((c) => [c.id, c.status]));
    const word = { pass: 'Met', fail: 'Not met' };
    same(m('L'), word[status['min-hours'] === 'pass' ? status['max-hours'] : 'fail'], what('total hours rule'));
    for (const [id, c] of Object.entries(CHECKS)) {
      const want = id !== 'contacts' ? word[status[id]] : RULES[set][type].minContacts === 0 ? 'No minimum' : word[page.contacts >= RULES[set][type].minContacts ? 'pass' : 'fail'];
      if (id === 'contacts' && !splitContact) same(want, RULES[set][type].minContacts === 0 ? 'No minimum' : word[status.contacts], what('contacts, page and app'));
      same(m(c), want, what(`${id} rule`));
    }
    const passes = ['L', 'M', 'N', 'O', 'P'].every((c) => m(c) !== 'Not met');
    if (!splitContact) same(passes, v.passes, what('every rule'));
    same(m('Q'), passes ? 'Yes' : 'No', what('every rule'));
    same(m('R') === '', passes, what(`note "${m('R')}"`));
    same(Math.round(m('E') * 1000), Math.floor((v.totals.supervisedMinutes * 1000) / v.totals.totalMinutes), what('supervised %'));
  }
  same(get('Months', `A${r}`), '', 'nothing after the last month');
}
function compareTotals(get, sessions, { set, type }) {
  const T = (k) => get('Totals', `B${TOTAL_ROW[k]}`);
  const reports = monthReports(sessions.map(appSession), type);
  const p = progress(reports, set, type);
  const what = (x) => `${set} ${type} totals: ${x}`;
  same(T('need'), p.targetHours, what('needed'));
  near(T('logged') * 60, p.loggedMinutes, what('logged'));
  near(T('un') * 60, p.unrestrictedMinutes, what('unrestricted'));
  same(T('shareMet'), p.unrestrictedOk ? 'Yes' : 'Not yet', what('unrestricted share met'));
  same(Math.round(T('share') * 1000), Math.floor((p.unrestrictedMinutes * 1000) / p.loggedMinutes), what('unrestricted share'));
  let good = 0;
  for (const rep of reports) {
    const v = set === '2022' ? rep.v2022 : rep.v2027;
    const contacts = addUp(sessions.filter((s) => monthOf(s.date) === rep.month).map(pageRow)).totals.contacts;
    if (v.passes && contacts >= (RULES[set][type].minContacts ?? 0)) good += v.totals.totalMinutes;
  }
  near(T('good') * 60, good, what('hours that count'));
  // With no reductions to estimate, the app counts the same.
  if (`${set} ${type}` !== '2022 supervised' && sessions !== everything) near(good, p.countedMinutes, what('hours that count, app'));
  near(T('left') * 60, Math.max(0, p.targetHours * 60 - good), what('still to go'));
  same(ymOf(T('last')), windowEnd(`${reports[0].month}-01`).slice(0, 7), what('five-year window'));
  same([T('unfinished'), T('outside')], [0, 0], what('nothing left out'));
}
const names = plan.map(([name]) => name);
combos.forEach((c, i) => { compareMonths(results[i], everything, c, names); compareTotals(results[i], everything, c); });
share.forEach((s, i) => { const c = { set: '2027', type: 'supervised' }; compareMonths(results[4 + i], s, c); compareTotals(results[4 + i], s, c); same(results[4 + i]('Totals', `B${TOTAL_ROW.shareGoodMet}`), i ? 'Yes' : 'Not yet', 'unrestricted share of progress hours'); });
compareMonths(results[7], long, { set: '2022', type: 'supervised' });
compareTotals(results[7], long, { set: '2022', type: 'supervised' });
same([results[7]('Totals', `B${TOTAL_ROW.part}`), results[7]('Totals', `B${TOTAL_ROW.left}`)], [1, 0], 'finished');

bad.forEach(([, words], i) => same(results[8]('Log', `L${LOG_FIRST + i}`), words, `line ${i + 1}`));
same(results[8]('Totals', `B${TOTAL_ROW.unfinished}`), 8, 'unfinished lines');
same(results[8]('Months', `H${MONTH_FIRST}`), 0, 'an observation longer than its session');

// The file on the page: same formulas as here, opens with the values LibreOffice works out, and no formula gives an error in any book.
for (const ws of books[9].worksheets) {
  ws.eachRow((row) => row.eachCell((cell) => {
    const mine = shipped.getWorksheet(ws.name).getCell(cell.address).value;
    if (cell.value?.formula) {
      if (mine?.formula !== cell.value.formula) assert.fail(`${ws.name}!${cell.address} is out of date: run trainee-hours-excel.mjs`);
      const now = results[9](ws.name, cell.address);
      const opens = opensWith(ws.name, cell.address);
      if (opens !== now) assert.fail(`${ws.name}!${cell.address} opens with "${opens}", not "${now}"`);
      for (const get of results) get(ws.name, cell.address);
      compared++;
    }
  }));
}
same(results[10]('Months', `Q${MONTH_FIRST}`), 'Choose the rules and type on Start here', 'fieldwork type not chosen');
console.log(`${compared} comparisons, all equal: ${plan.length} months under ${combos.length} rule sets, ${everything.length} lines (${LOG_LAST - LOG_FIRST + 1} fit)`);
