/**
 * The log on /trainee-hours/fieldwork-log/: reads the lines, adds them up and
 * compares the month with both sets of requirements. The sums and limits are the
 * Trainee Hours app's own (domain/). A line that isn't complete is left out of
 * the totals and named under the log. Nothing is sent or stored.
 */
import { extraSupervisedNeeded, hm, meetsSupervision, monthLabel, monthOf, pct, totals as appTotals } from './domain/engine.js';
import { RULES } from './domain/rules.js';

export const FIELDS = ['date', 'start', 'end', 'kind', 'format', 'activity', 'obsFrom', 'obsTo', 'notes', 'initials'];
const DAY = 1440;
const LONGEST = 16 * 60;

/** "HH:MM" from a time box -> minutes after midnight, or null. */
export function parseTime(value) {
  const m = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(String(value ?? '').trim());
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
}

/** "YYYY-MM-DD" that is a real date -> days since 1970, or null. */
export function parseDay(value) {
  const s = String(value ?? '').trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return null;
  const t = Date.parse(`${s}T00:00:00Z`);
  return Number.isNaN(t) || new Date(t).toISOString().slice(0, 10) !== s ? null : t / 86_400_000;
}

/** 150 -> "2:30". */
export const clock = (minutes) => `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, '0')}`;
/** 150 -> "2:30 (2.50)": the 2027 form asks for hours and minutes, the 2022 form for decimals. */
export const both = (minutes) => `${clock(minutes)} (${(minutes / 60).toFixed(2)})`;

/**
 * One line. `minutes` shows as soon as both times make sense; `session` is null
 * until the line is complete. An end time before the start is the next day.
 */
export function readRow(row) {
  const out = { empty: FIELDS.every((k) => !String(row[k] ?? '').trim()), missing: [], notes: [], minutes: null, session: null };
  if (out.empty) return out;
  const day = parseDay(row.date);
  const start = parseTime(row.start);
  const end = parseTime(row.end);
  const supervised = row.kind === 'sup';
  if (day === null) out.missing.push('date');
  if (start === null) out.missing.push('start time');
  if (end === null) out.missing.push('end time');
  if (row.kind !== 'ind' && !supervised) out.missing.push('independent or supervised');
  if (supervised && row.format !== 'one' && row.format !== 'grp') out.missing.push('1:1 or group');
  if (row.activity !== 'r' && row.activity !== 'u') out.missing.push('restricted or unrestricted');

  if (start !== null && end !== null) {
    const minutes = (end - start + DAY) % DAY;
    if (minutes === 0) out.notes.push('the start and end times are the same, so it isn’t counted.');
    else if (minutes > LONGEST) out.notes.push(`these times make ${hm(minutes)}, so it isn’t counted. Check AM and PM.`);
    else out.minutes = minutes;
  }
  if (out.missing.length || out.minutes === null) return out;

  let observed = 0;
  if (row.obsFrom || row.obsTo) {
    const from = parseTime(row.obsFrom);
    const to = parseTime(row.obsTo);
    const a = from === null ? null : (from - start + DAY) % DAY;
    const b = to === null ? null : (to - start + DAY) % DAY;
    if (a === null || b === null) out.notes.push('add both observation times. The observation isn’t counted yet.');
    else if (a >= b || b > out.minutes) out.notes.push('the observation times aren’t inside the session, so the observation isn’t counted.');
    else observed = b - a;
  }
  if (end < start) {
    const nextMonth = new Date((day + 1) * 86_400_000).getUTCDate() === 1;
    if (nextMonth && end > 0) out.notes.push('it runs past midnight into the next month. End this line at 12:00 AM and put the rest on next month’s log.');
    else if (end > 0) out.notes.push(`it ends the next day, so it counts as ${hm(out.minutes)} on the day it started.`);
  }
  out.from = day * DAY + start;
  out.session = {
    id: '', onDate: row.date.trim(), minutes: out.minutes, supervised, group: supervised && row.format === 'grp',
    restricted: row.activity === 'r', observationMinutes: observed, supervisorId: '',
  };
  return out;
}

/** Every line, the totals, and pairs of lines whose times overlap. Lines are numbered from 1. */
export function addUp(rows) {
  const lines = rows.map(readRow);
  const done = lines.map((l, i) => ({ ...l, n: i + 1 })).filter((l) => l.session).sort((a, b) => a.from - b.from || a.n - b.n);
  const t = appTotals(done.map((l) => l.session));
  const overlaps = [];
  let lastEnd = -1;
  t.contacts = 0;
  done.forEach((l, i) => {
    for (const m of done.slice(i + 1)) if (m.from < l.from + l.minutes) overlaps.push([l.n, m.n].sort((a, b) => a - b));
    if (!l.session.supervised) return;
    // One meeting split over back-to-back lines is one contact, not two.
    if (l.from > lastEnd) t.contacts += 1;
    lastEnd = Math.max(lastEnd, l.from + l.minutes);
  });
  return { lines, totals: t, overlaps, months: [...new Set(done.map((l) => monthOf(l.session.onDate)))] };
}

/** The month against one set of requirements: [rule, met, words]. met is null where there is no minimum. */
export function compare(t, ruleSet, type) {
  const r = RULES[ruleSet][type];
  const share = `${r.supervisionPermille / 10}%`;
  const line = (met, yes, no) => [met, met ? yes : no];
  const hours = t.totalMinutes < r.monthMinMinutes
    ? [false, `${hm(r.monthMinMinutes - t.totalMinutes)} short of ${hm(r.monthMinMinutes)}`]
    : line(t.totalMinutes <= r.monthMaxMinutes, `Within ${r.monthMinMinutes / 60}–${r.monthMaxMinutes / 60} h`, `${hm(t.totalMinutes - r.monthMaxMinutes)} over ${hm(r.monthMaxMinutes)}`);
  const observation = r.minObservationMinutes === null
    ? line(t.observations >= r.minObservations, `At least ${r.minObservations}`, `${r.minObservations - t.observations} needed`)
    : line(t.observationMinutes >= r.minObservationMinutes, `At least ${r.minObservationMinutes} min`, `${r.minObservationMinutes - t.observationMinutes} min more needed`);
  return [
    ['Total hours', ...hours],
    ['Supervised share', ...line(meetsSupervision(t.supervisedMinutes, t.totalMinutes, r.supervisionPermille), `At least ${share}`,
      `${hm(extraSupervisedNeeded(t.supervisedMinutes, t.totalMinutes, r.supervisionPermille))} more supervised time needed for ${share}`)],
    ['Supervisor contacts', ...(r.minContacts ? line(t.contacts >= r.minContacts, `At least ${r.minContacts}`, `${r.minContacts - t.contacts} more needed`) : [null, 'No minimum'])],
    ['Observation with a client', ...observation],
    ['Group supervision', ...line(t.groupMinutes * 1000 <= r.groupMaxPermille * t.supervisedMinutes, 'No more than half', `${hm(t.groupMinutes - t.individualMinutes)} more than individual`)],
  ];
}

/** What each totals box shows. Empty until a line is complete. */
export function totalsText(t) {
  if (!t.sessions) return {};
  return {
    independent: both(t.independentMinutes),
    supervised: both(t.supervisedMinutes),
    total: both(t.totalMinutes),
    supervisedShare: pct(t.supervisedMinutes, t.totalMinutes),
    individual: clock(t.individualMinutes),
    group: clock(t.groupMinutes),
    contacts: String(t.contacts),
    observations: String(t.observations),
    observed: `${t.observationMinutes} min`,
    restricted: clock(t.restrictedMinutes),
    unrestricted: clock(t.unrestrictedMinutes),
    unrestrictedShare: pct(t.unrestrictedMinutes, t.totalMinutes),
  };
}

if (typeof document !== 'undefined') {
  const form = document.getElementById('log');
  const issues = document.getElementById('log-issues');
  const result = document.getElementById('log-result');
  const trs = [...form.querySelectorAll('.log-lines tbody tr')];
  const box = (tr, key) => tr.querySelector(`[data-col="${key}"]`);
  const el = (tag, text, cls) => Object.assign(document.createElement(tag), { textContent: text, className: cls ?? '' });
  const time12 = (v) => { const m = parseTime(v); return m === null ? '' : `${Math.floor(m / 60) % 12 || 12}:${String(m % 60).padStart(2, '0')} ${m < 720 ? 'AM' : 'PM'}`; };

  // Each box has a twin that only prints: what was typed, or what to circle by hand.
  const boxes = [...form.querySelectorAll('[data-col]')].map((input) => ({ input, twin: input.nextElementSibling }));
  for (const b of boxes) b.blank = b.twin?.textContent ?? '';
  const printed = ({ input, blank }) => {
    if (!input.value) return blank;
    if (input.type === 'time') return time12(input.value);
    if (input.type === 'date') return input.value.slice(5).replace('-', '/');
    return input.tagName === 'SELECT' ? input.selectedOptions[0].text : input.value;
  };

  const draw = () => {
    for (const tr of trs) {
      const format = box(tr, 'format');
      format.disabled = box(tr, 'kind').value === 'ind';
      if (format.disabled) format.value = '';
    }
    for (const b of boxes) if (b.twin) b.twin.textContent = b.input.disabled ? '–' : printed(b);

    const { lines, totals, overlaps, months } = addUp(trs.map((tr) => Object.fromEntries(FIELDS.map((k) => [k, box(tr, k).value]))));
    const said = [];
    lines.forEach((l, i) => {
      trs[i].querySelector('[data-hours]').textContent = l.minutes === null ? '' : clock(l.minutes);
      if (l.missing.length) said.push(`Line ${i + 1} isn’t counted yet. Still needed: ${l.missing.join(', ')}.`);
      for (const note of l.notes) said.push(`Line ${i + 1}: ${note}`);
    });
    for (const [a, b] of overlaps) said.push(`Lines ${a} and ${b} overlap, so that time is counted twice.`);
    if (months.length > 1) said.push(`The dates are in more than one month (${months.map(monthLabel).join(', ')}). Use one log per month.`);
    issues.replaceChildren(...said.map((text) => el('li', text)));

    const text = totalsText(totals);
    for (const out of form.querySelectorAll('[data-total]')) out.textContent = text[out.dataset.total] ?? '';

    const type = box(form, 'type').value;
    result.replaceChildren();
    if (!totals.sessions || months.length > 1) return;
    if (!type) {
      result.append(el('p', 'Choose the fieldwork type at the top of the log to compare this month with the BACB’s numbers.'));
      return;
    }
    const table = document.createElement('table');
    const head = table.createTHead().insertRow();
    for (const h of ['This log', '2022', '2027']) head.append(Object.assign(el('th', h), { scope: 'col' }));
    const body = table.createTBody();
    const sets = ['2022', '2027'].map((s) => compare(totals, s, type));
    sets[0].forEach(([rule], i) => {
      const tr = body.insertRow();
      tr.append(Object.assign(el('th', rule), { scope: 'row' }));
      for (const set of sets) {
        const [, met, words] = set[i];
        tr.append(el('td', `${met === null ? '' : met ? '✓ ' : '✗ '}${words}`, met === false ? 'short' : ''));
      }
    });
    result.append(el('h2', 'How this log compares'), table,
      el('p', 'This is arithmetic on what you typed, for this page of the log only. Your supervisor and the BACB decide what counts.', 'small'));
  };

  form.addEventListener('submit', (e) => e.preventDefault());
  form.addEventListener('input', draw);
  form.addEventListener('change', draw);
  for (const b of document.querySelectorAll('[data-print]')) {
    b.addEventListener('click', () => window.print());
    b.hidden = false;
  }
  const more = document.getElementById('log-more');
  more.addEventListener('click', () => {
    form.classList.add('all-rows');
    more.hidden = true;
    box(trs[3], 'date').focus();
  });
  draw();
}
