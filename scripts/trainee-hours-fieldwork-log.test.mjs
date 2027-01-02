/**
 * /trainee-hours/fieldwork-log/: the sums, sessions past midnight, empty lines
 * and invalid times, the limits against the app's rules, the log's layout, and
 * a form that sends and stores nothing.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { it } from 'node:test';

import { FIELDS, addUp, both, clock, compare, parseDay, parseTime, readRow, totalsText } from '../assets/trainee-hours/fieldwork-log.js';
import { FILES, browserFile } from './trainee-hours-fieldwork-log.mjs';
import { totals as appTotals } from './trainee-hours/engine.ts';
import { RULES } from './trainee-hours/rules.ts';

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const html = read('trainee-hours/fieldwork-log/index.html');
const script = read('assets/trainee-hours/fieldwork-log.js');
const form = html.slice(html.indexOf('<form'), html.indexOf('</form>'));
const plain = (s) => s.replace(/<[^>]+>/g, '').replace(/&rsquo;/g, "'").replace(/&nbsp;/g, ' ').replace(/&ndash;/g, '–').replace(/\s+/g, ' ').trim();

const ind = (date, start, end, more) => ({ date, start, end, kind: 'ind', activity: 'u', ...more });
const sup = (date, start, end, more) => ({ date, start, end, kind: 'sup', format: 'one', activity: 'u', ...more });

it('the browser files are the app\'s own code', () => {
  for (const f of FILES) assert.equal(read(`assets/trainee-hours/domain/${f}.js`), browserFile(f), `${f}.js: run node scripts/trainee-hours-fieldwork-log.mjs`);
});

it('reads only real times and dates', () => {
  for (const [typed, m] of [['00:00', 0], ['09:30', 570], ['23:59', 1439]]) assert.equal(parseTime(typed), m);
  for (const typed of ['', undefined, null, '24:00', '25:10', '12:60', '9:30', 'noon', '-1:00', '09:30:00']) assert.equal(parseTime(typed), null, String(typed));
  assert.equal(parseDay('2027-01-01') - parseDay('2026-12-31'), 1);
  for (const typed of ['', undefined, '2026-02-29', '2026-13-01', '12/05/2026', '2026-1-5']) assert.equal(parseDay(typed), null, String(typed));
});

it('adds up a month the way the app does', () => {
  const { totals, lines, overlaps, months } = addUp([
    ind('2026-12-01', '09:00', '12:30', { activity: 'r' }),
    sup('2026-12-02', '13:00', '14:15', { obsFrom: '13:10', obsTo: '13:55' }),
    sup('2026-12-03', '10:00', '10:45', { format: 'grp' }),
    ind('2026-12-04', '08:00', '16:00', { obsFrom: '08:00', obsTo: '08:20' }),
  ]);
  assert.deepEqual(totalsText(totals), {
    independent: '11:30 (11.50)', supervised: '2:00 (2.00)', total: '13:30 (13.50)', supervisedShare: '14.8%',
    individual: '1:15', group: '0:45', contacts: '2', observations: '2', observed: '65 min',
    restricted: '3:30', unrestricted: '10:00', unrestrictedShare: '74%',
  });
  assert.deepEqual(totals, appTotals(lines.map((l) => l.session)));
  assert.deepEqual([overlaps, months], [[], ['2026-12']]);
  assert.equal(both(260), '4:20 (4.33)');
});

it('sessions past midnight count once, on the day they started', () => {
  const late = readRow(ind('2026-12-10', '22:30', '01:15'));
  assert.equal(late.minutes, 165);
  assert.equal(late.session.onDate, '2026-12-10');
  assert.match(late.notes.join(), /ends the next day/);
  // Observation on the far side of midnight.
  assert.equal(readRow(sup('2026-12-10', '22:30', '01:15', { obsFrom: '23:45', obsTo: '00:30' })).session.observationMinutes, 45);
  // Overlap with the next morning is seen; ending exactly at midnight is not "the next day".
  assert.deepEqual(addUp([ind('2026-12-11', '01:00', '02:00'), ind('2026-12-10', '22:30', '01:15')]).overlaps, [[1, 2]]);
  const toMidnight = readRow(ind('2026-12-31', '22:00', '00:00'));
  assert.deepEqual([toMidnight.minutes, toMidnight.notes], [120, []]);
  // The last day of a month: split it.
  assert.match(readRow(ind('2026-12-31', '22:00', '00:30')).notes.join(), /next month/);
  assert.match(readRow(ind('2028-02-29', '22:00', '00:30')).notes.join(), /next month/);
  assert.match(readRow(ind('2028-02-28', '22:00', '00:30')).notes.join(), /ends the next day/);
});

it('empty lines are ignored and unfinished ones are left out and named', () => {
  const none = addUp([{}, { notes: '  ' }, Object.fromEntries(FIELDS.map((k) => [k, '']))]);
  assert.ok(none.lines.every((l) => l.empty && !l.missing.length));
  assert.deepEqual(totalsText(none.totals), {});
  const { lines, totals } = addUp([{}, ind('2026-12-01', '09:00', '10:00'), { notes: 'graphing' }, { ...sup('2026-12-02', '09:00', '10:00'), format: '' }]);
  assert.equal(totals.totalMinutes, 60);
  assert.deepEqual(lines[2].missing, ['date', 'start time', 'end time', 'independent or supervised', 'restricted or unrestricted']);
  assert.deepEqual(lines[3].missing, ['1:1 or group']);
});

it('invalid times never reach a total', () => {
  const rows = [
    ind('2026-12-01', '25:00', '10:00'), ind('2026-12-01', '09:00', ''), ind('2026-12-01', '09:00', '09:00'),
    ind('2026-12-01', '09:00', '05:00'), ind('2026-02-30', '09:00', '10:00'), ind('', '09:00', '10:00'),
  ];
  const { lines, totals } = addUp(rows);
  assert.equal(totals.totalMinutes, 0);
  assert.deepEqual(lines[0].missing, ['start time']);
  assert.match(lines[2].notes[0], /same/);
  assert.match(lines[3].notes[0], /20 h.*AM and PM/);
  assert.deepEqual(lines[4].missing, ['date']);
  // Observation times outside the session, reversed, equal or half filled in: the session counts, the observation doesn't.
  for (const [obsFrom, obsTo] of [['08:30', '09:30'], ['09:30', '10:30'], ['09:40', '09:20'], ['09:20', '09:20'], ['09:20', ''], ['', '09:20']]) {
    const l = readRow(sup('2026-12-01', '09:00', '10:00', { obsFrom, obsTo }));
    assert.deepEqual([l.session.minutes, l.session.observationMinutes, l.notes.length], [60, 0, 1], `${obsFrom}-${obsTo}`);
  }
  assert.equal(readRow(sup('2026-12-01', '09:00', '10:00', { obsFrom: '09:00', obsTo: '10:00' })).session.observationMinutes, 60);
});

it('one meeting over back-to-back lines is one contact', () => {
  const day = '2026-12-01';
  assert.equal(addUp([sup(day, '09:00', '09:30'), sup(day, '09:30', '10:00', { activity: 'r' })]).totals.contacts, 1);
  assert.equal(addUp([sup(day, '09:30', '10:00'), sup(day, '09:00', '09:30')]).totals.contacts, 1);
  assert.equal(addUp([sup(day, '09:00', '09:30'), sup(day, '09:31', '10:00')]).totals.contacts, 2);
  assert.equal(addUp([ind(day, '00:00', '01:00'), sup('2026-12-02', '09:00', '10:00')]).totals.contacts, 1);
});

it('names overlaps and lines from two months', () => {
  const { overlaps, months } = addUp([ind('2026-12-01', '09:00', '11:00'), {}, ind('2026-12-01', '10:59', '12:00'), ind('2027-01-02', '09:00', '10:00')]);
  assert.deepEqual([overlaps, months], [[[1, 3]], ['2026-12', '2027-01']]);
});

it('compares with both sets of requirements at their edges', () => {
  const t = (over) => ({ ...appTotals([]), totalMinutes: 6000, supervisedMinutes: 450, individualMinutes: 225, groupMinutes: 225, contacts: 5, observations: 1, observationMinutes: 60, ...over });
  const met = (over, set, type) => compare(t(over), set, type).map((c) => c[1]);
  assert.deepEqual(met({}, '2022', 'supervised'), [true, true, true, true, true]);
  assert.deepEqual(met({}, '2022', 'concentrated'), [true, false, false, true, true]);
  assert.deepEqual(met({}, '2027', 'supervised'), [true, true, null, true, true]);
  assert.deepEqual(met({}, '2027', 'concentrated'), [true, true, null, false, true]);
  const hours = (m, set) => met({ totalMinutes: m }, set, 'supervised')[0];
  assert.deepEqual([1199, 1200, 7800, 7801].map((m) => hours(m, '2022')), [false, true, true, false]);
  assert.deepEqual([1199, 1200, 9600, 9601].map((m) => hours(m, '2027')), [false, true, true, false]);
  assert.equal(met({ groupMinutes: 226, individualMinutes: 224 }, '2027', 'supervised')[4], false);
  assert.equal(compare(t({ observationMinutes: 59 }), '2027', 'supervised')[3][2], '1 min more needed');
  assert.equal(clock(605), '10:05');
});

it('every limit on the page is the app\'s', () => {
  const want = (key) => {
    const [set, type, what] = key.split('.');
    if (key === 'any.unrestricted') {
      const all = new Set(Object.values(RULES).flatMap((s) => Object.values(s)).map((r) => r.unrestrictedMinPermille));
      assert.equal(all.size, 1);
      return `${[...all][0] / 10}%`;
    }
    const r = RULES[set][type];
    return {
      hours: `${r.monthMinMinutes / 60}–${r.monthMaxMinutes / 60}`, share: `${r.supervisionPermille / 10}%`,
      contacts: r.minContacts ? String(r.minContacts) : 'no minimum',
      observation: r.minObservationMinutes === null ? String(r.minObservations) : `${r.minObservationMinutes} min`,
      group: `${r.groupMaxPermille / 10}%`,
    }[what];
  };
  const marks = [...html.matchAll(/data-rule="([^"]+)">([^<]+)</g)];
  assert.ok(marks.length >= 34, `${marks.length} marked`);
  for (const [, key, shown] of marks) assert.equal(plain(shown).toLowerCase(), want(key), key);
});

it('has every column on every line, all the totals, and both blanks to circle', () => {
  const rows = form.slice(form.indexOf('<tbody>'), form.indexOf('</tbody>')).match(/<tr>.*<\/tr>/g);
  assert.ok(rows.length >= 25);
  rows.forEach((tr, i) => {
    for (const key of FIELDS) assert.ok(tr.includes(`data-col="${key}" aria-label="Line ${i + 1}, `), `line ${i + 1}: ${key}`);
    for (const blank of ['Ind / Sup', '1:1 / Grp', 'R / U']) assert.ok(tr.includes(`<span class="p">${blank}</span>`));
  });
  const keys = [...form.matchAll(/data-total="([^"]+)"/g)].map((m) => m[1]).sort();
  assert.deepEqual(keys, Object.keys(totalsText(addUp([ind('2026-12-01', '09:00', '10:00')]).totals)).sort());
  for (const key of ['trainee', 'month', 'page', 'supervisor', 'setting', 'type']) assert.ok(form.includes(`data-col="${key}"`), key);
  assert.match(form, /Trainee initials[\s\S]*Supervisor initials/);
});

it('says it is unofficial, links the official forms, and keeps client details out', () => {
  assert.match(plain(html.slice(html.indexOf('<h1>'), html.indexOf('<form'))), /unofficial personal log.*does not replace the BACB's Monthly or Final.*Leave out client names/);
  assert.match(form, /Does not replace the Monthly or Final Fieldwork Verification Form/);
  for (const which of ['Monthly', 'Final']) for (const who of ['Individual', 'Organization']) for (const y of ['2022', '2027']) {
    // Two 2022 links went dead at bacb.com (seen 2027-01-02): the monthly PDF still has its own address, the final form has none.
    const gone = y === '2022' && who === 'Individual';
    const href = gone ? 'https://www.bacb.com/wp-content/uploads/2022/01/BACB-Monthly-Fieldwork-Verification-Form-Individual_240201-a.pdf'
      : `https://www.bacb.com/wp-content/BACB-${which}-Fieldwork-Verification-Form-${who}-${y}`;
    if (gone && which === 'Final') assert.ok(!html.includes(`Final-Fieldwork-Verification-Form-${who}-${y}`));
    else assert.ok(html.includes(`href="${href}"`), `${which} ${who} ${y}`);
  }
  assert.doesNotMatch(html + script, /adjustment|prorat|government/i);
});

it('sends and stores nothing', () => {
  assert.doesNotMatch(form, /\b(action|method|name)=|type="submit"/);
  assert.doesNotMatch(script + html, /fetch\(|XMLHttpRequest|sendBeacon|WebSocket|localStorage|sessionStorage|indexedDB|document\.cookie|new Image/);
});

it('the questions match the page, there is one Play button, and the app page and rules page link here', () => {
  const faq = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
  const section = html.slice(html.indexOf('<section id="faq">'), html.indexOf('</section>'));
  const onPage = [...section.matchAll(/<h3>(.*?)<\/h3>\s*<p>(.*?)<\/p>/g)].map((m) => [plain(m[1]), plain(m[2])]);
  assert.equal(onPage.length, 6);
  assert.deepEqual(faq.mainEntity.map((q) => [q.name, q.acceptedAnswer.text]), onPage);
  assert.equal(html.match(/href="https:\/\/play\.google\.com/g).length, 1);
  assert.deepEqual([...new Set([...html.matchAll(/US\$([\d.]+\d)/g)].map((m) => m[1]))], ['9.99']);
  for (const p of ['trainee-hours/index.html', 'trainee-hours/bacb-2027-fieldwork-rules/index.html']) assert.ok(read(p).includes('href="/trainee-hours/fieldwork-log/"'), p);
});
