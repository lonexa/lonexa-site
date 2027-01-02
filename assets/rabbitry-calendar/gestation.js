/**
 * The calculator and month chart on /rabbitry-calendar/rabbit-gestation-calculator/.
 * Every date comes from the app's own planPairing(). Before she kindles, the
 * nest-box-out and weaning dates assume a litter on the due date. Nothing is
 * sent or stored.
 */
import { addDays, daysBetween, isDay, today } from './domain/dates.js';
import { DEFAULT_RULES, defaultOffsets } from './domain/rules.js';
import { planPairing } from './domain/schedule.js';

const NAMES = { palpate: 'Palpate', nest_box: 'Nest box in', due: 'Due', late_check: 'Late check', box_out: 'Nest box out', wean: 'Wean' };

/** "Sat, Apr 17, 2027" */
export function usDay(day, withYear = true) {
  return new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', weekday: 'short', month: 'short', day: 'numeric', ...(withYear ? { year: 'numeric' } : {}) })
    .format(new Date(`${day}T00:00:00Z`));
}

/** All six dates for one breeding. `kindled` is the real birth date, or ''. */
export function gestation(bred, kindled = '') {
  if (!isDay(bred)) return { error: 'Pick the day she was bred.' };
  if (kindled && !isDay(kindled)) return { error: 'Pick the day she kindled, or leave it empty.' };
  if (kindled) {
    const days = daysBetween(bred, kindled);
    if (days < 0) return { error: 'She can’t kindle before she was bred. Check the two dates.' };
    if (days > 40) return { error: `That is ${days} days after breeding. Check the two dates.` };
  }
  const bornOn = kindled || addDays(bred, DEFAULT_RULES.due.dayOffset);
  const steps = planPairing(
    { id: 'p', doeId: 'd', buckId: 'b', bredOn: bred, palpatedOn: null, palpation: null, nestBoxInOn: null, outcome: 'kindled' },
    { id: 'l', pairingId: 'p', kindledOn: bornOn, nestBoxOutOn: null, weanedOn: null },
    defaultOffsets(),
  );
  const on = Object.fromEntries(steps.map((s) => [s.step, s.on]));
  return { ...on, bornOn, from: addDays(bred, 30), to: addDays(bred, 33) };
}

/** One row per breeding day in a month given as "YYYY-MM". */
export function monthChart(month) {
  const first = `${month}-01`;
  if (!isDay(first)) return [];
  const rows = [];
  for (let d = first; d.startsWith(month); d = addDays(d, 1)) rows.push({ bred: d, ...gestation(d) });
  return rows;
}

// nest-box.js imports gestation() and usDay(), so only start the form on its own page.
if (typeof document !== 'undefined' && document.getElementById('gestation-calc')) {
  const el = (tag, text, cls) => {
    const n = document.createElement(tag);
    if (text !== undefined) n.textContent = text;
    if (cls) n.className = cls;
    return n;
  };
  const form = document.getElementById('gestation-calc');
  const out = document.getElementById('gestation-out');
  const month = document.getElementById('g-month');
  const body = document.getElementById('chart-body');
  const title = document.getElementById('chart-title');
  const now = today();
  if (!form.bred.value) form.bred.value = now;

  const draw = () => {
    const kindled = form.kindled.value;
    const r = gestation(form.bred.value, kindled);
    out.replaceChildren();
    if (r.error) {
      out.append(el('p', r.error, 'calc-answer'));
      return;
    }
    const answer = el('p', kindled ? 'Wean around: ' : 'Due: ', 'calc-answer');
    answer.append(el('strong', usDay(kindled ? r.wean : r.due)));
    out.append(answer);
    if (!kindled) out.append(el('p', `Most litters arrive between ${usDay(r.from, false)} and ${usDay(r.to, false)}.`, 'calc-note'));
    const tbody = el('tbody');
    const steps = kindled ? ['box_out', 'wean'] : ['palpate', 'nest_box', 'due', 'late_check', 'box_out', 'wean'];
    for (const s of steps) {
      const tr = el('tr');
      const rule = DEFAULT_RULES[s];
      tr.append(el('td', `${NAMES[s]} (${rule.anchor === 'bred' ? `day ${rule.dayOffset}` : `${rule.dayOffset} days after kindling`})`), el('td', usDay(r[s])));
      tbody.append(tr);
    }
    const table = el('table');
    table.append(tbody);
    out.append(table);
    if (!kindled) out.append(el('p', 'The last two assume she kindles on the due date. Add the real day once she does.', 'calc-note'));
  };

  const drawMonth = () => {
    body.replaceChildren();
    for (const r of monthChart(month.value)) {
      const tr = el('tr');
      for (const d of [r.bred, r.palpate, r.nest_box, r.due, r.late_check]) {
        const [weekday, date] = usDay(d, false).split(', ');
        const td = el('td');
        td.append(el('span', `${weekday}, `, 'wd'), date);
        tr.append(td);
      }
      body.append(tr);
    }
    title.textContent = body.children.length
      ? `Does bred in ${new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', month: 'long', year: 'numeric' }).format(new Date(`${month.value}-01T00:00:00Z`))}`
      : 'Pick a month';
  };

  // Not every browser has a month picker, so the months are a plain list.
  const [y, m] = now.split('-').map(Number);
  for (let i = -1; i < 12; i += 1) {
    const d = new Date(Date.UTC(y, m - 1 + i, 1));
    const o = el('option', new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', month: 'long', year: 'numeric' }).format(d));
    o.value = d.toISOString().slice(0, 7);
    o.selected = i === 0;
    month.append(o);
  }

  form.addEventListener('submit', (e) => e.preventDefault());
  form.addEventListener('input', draw);
  month.addEventListener('change', drawMonth);
  document.getElementById('chart-print').addEventListener('click', () => window.print());
  document.getElementById('chart').hidden = false;
  draw();
  drawMonth();
}
