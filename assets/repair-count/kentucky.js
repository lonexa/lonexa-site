/**
 * The counter on /repair-count/kentucky-lemon-law/.
 * The count is the app's own carStatus() with the app's own Kentucky numbers.
 * This file reads the form, checks it and draws the answer. It counts and
 * never decides. Nothing is sent or stored.
 */
import { addDays, addMonths, fmtDate, isIsoDate, localToday } from './domain/dates.js';
import { carStatus, inside, limitOf, limitText } from './domain/engine.js';
import { grouped } from './domain/numbers.js';
import { ruleFor } from './domain/states.js';

export const MAX_VISITS = 10;
const RULE = ruleFor('KY');
const LAW_STARTS = '1986-07-16'; // KRS 367.846: bought after July 15, 1986

const tidy = (s) => (s ?? '').trim().replace(/\s+/g, ' ');
const key = (s) => tidy(s).toLowerCase().replace(/[.,;:!?]+$/, '');
/** "12,345" is 12345. Empty is null, anything else NaN. */
const miles = (s) => {
  const t = tidy(s).replace(/ ?(mi|miles)$/i, '');
  return t === '' ? null : /^(\d+|\d{1,3}(,\d{3})+)$/.test(t) ? Number(t.replace(/,/g, '')) : NaN;
};
const list = (xs) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}`);

/** Past the law's mileage, so a visit counts only if its own mileage is known to be inside. */
export const pastMiles = (s) => miles(s) > RULE.span.miles;

/**
 * Takes { bought, miles, visits: [{ in, out, problem, miles }] } and today.
 * Returns { errors }, { missing } or the counts.
 */
export function countKentucky(f, today) {
  const errors = [];
  const missing = [];
  const bought = tidy(f.bought);
  const now = miles(f.miles);
  if (!bought) missing.push('the purchase date');
  else if (!isIsoDate(bought) || bought < LAW_STARTS) errors.push('Check the purchase date.');
  else if (bought > today) errors.push('The purchase date is in the future.');
  if (now === null) missing.push('the mileage');
  else if (Number.isNaN(now)) errors.push('Type the mileage as a whole number.');

  const visits = [];
  f.visits.forEach((v, i) => {
    const n = i + 1;
    const [dateIn, dateOut, name, odo] = [tidy(v.in), tidy(v.out), tidy(v.problem), miles(v.miles)];
    if (!dateIn && !dateOut && !name) return;
    if (!dateIn) missing.push(`the drop-off date for visit ${n}`);
    if (!key(name)) missing.push(`the problem for visit ${n}`);
    if ((dateIn && !isIsoDate(dateIn)) || (dateOut && !isIsoDate(dateOut))) errors.push(`A date in visit ${n} isn’t a real date.`);
    else if (dateIn > today || dateOut > today) errors.push(`Visit ${n} has a date in the future.`);
    else if (dateIn && dateOut && dateOut < dateIn) errors.push(`In visit ${n}, pick-up is before drop-off.`);
    else if (dateIn && isIsoDate(bought) && bought <= today && dateIn < bought) errors.push(`Visit ${n} is before the purchase date.`);
    if (Number.isNaN(odo)) errors.push(`Type the miles for visit ${n} as a whole number.`);
    else if (odo !== null && now !== null && odo > now) errors.push(`Visit ${n} has more miles than the car has today.`);
    visits.push({ id: String(n), n, dateIn, dateOut: dateOut || null, odometerIn: odo, name, defectIds: [key(name)], loaner: false });
  });
  if (!visits.length) missing.push('one visit');
  if (errors.length) return { errors };
  if (missing.length) return { missing };

  // One car can't be in the shop twice at once. The same dates typed twice are one visit for two problems.
  for (const [i, a] of visits.entries()) {
    for (const b of visits.slice(i + 1)) {
      const same = a.dateIn === b.dateIn && a.dateOut === b.dateOut;
      const [x, y] = a.dateIn <= b.dateIn ? [a, b] : [b, a];
      if (same && a.defectIds[0] === b.defectIds[0]) errors.push(`Visits ${a.n} and ${b.n} are the same.`);
      else if (!same && (x.dateOut ?? today) > y.dateIn) errors.push(`Visits ${a.n} and ${b.n} overlap. Check the dates, or add a missing pick-up date.`);
      else if (!same && !x.dateOut) errors.push(`Visit ${x.n} needs a pick-up date, because visit ${y.n} came after it.`);
    }
  }
  if (errors.length) return { errors };

  const car = { id: 'c', label: '', state: 'KY', deliveredOn: bought, odometerAtDelivery: 0, odometerNow: now, isNew: true, warrantyMonths: null, warrantyMiles: null };
  const defects = []; // one for each problem, in the words typed first
  for (const { defectIds: [id], name } of visits) if (!defects.some((d) => d.id === id)) defects.push({ id, name, safety: 'none', fixed: false });
  const at = (day) => carStatus(car, defects, visits, day);
  const status = at(today);
  const limit = limitOf(RULE.span, car);
  const rows = status.defects.map((d) => {
    let day30 = null;
    // While the car is still there: the day this problem's count would get to the number.
    if (d.open && d.days < status.daysLimit) {
      for (let day = today, i = 0; i <= status.daysLimit && !day30; day = addDays(day, 1), i++) {
        if (at(day).defects.find((x) => x.id === d.id).days >= status.daysLimit) day30 = day;
      }
    }
    return { name: d.name, visits: d.attempts, visitsReached: d.reached, days: d.days, daysReached: d.days >= status.daysLimit, open: d.open, day30 };
  });
  const isIn = (v) => inside(limit, v.dateIn, v.odometerIn);
  return {
    rows,
    visitsLimit: RULE.attempts,
    daysLimit: status.daysLimit,
    window: status.window,
    outside: visits.filter((v) => !isIn(v)).map((v) => v.n),
    /** Inside by date, but the car is past the mileage and nobody typed the visit's own miles. */
    milesUnknown: now > limit.odometer ? visits.filter((v) => isIn(v) && v.odometerIn === null).map((v) => v.n) : [],
    suitBy: addMonths(bought, 24),
  };
}

if (typeof document !== 'undefined') {
  const form = document.getElementById('ky');
  const out = document.getElementById('ky-out');
  const rows = document.getElementById('ky-visits');
  const more = document.getElementById('ky-add');
  const names = document.getElementById('ky-problems');
  const template = document.getElementById('ky-visit');

  const addVisit = () => {
    const n = rows.children.length + 1;
    const el = template.content.firstElementChild.cloneNode(true);
    el.querySelector('legend').textContent = `Visit ${n}`;
    for (const input of el.querySelectorAll('input')) {
      input.id = `${input.name}${n}`;
      el.querySelector(`label[for="${input.name}"]`).htmlFor = input.id;
    }
    rows.append(el);
    more.hidden = n >= MAX_VISITS;
    return el;
  };
  const values = () => ({
    bought: form.elements.bought.value,
    miles: form.elements.miles.value,
    visits: [...rows.children].map((el) => Object.fromEntries([...el.querySelectorAll('input')].map((i) => [i.name.slice(2), i.value]))),
  });
  const el = (parent, tag, text, cls) => {
    const n = parent.appendChild(document.createElement(tag));
    if (text !== undefined) n.textContent = text;
    if (cls) n.className = cls;
    return n;
  };
  const visitWord = (ns) => `Visit${ns.length > 1 ? 's' : ''} ${list(ns)}`;

  const draw = () => {
    const f = values();
    const askMiles = pastMiles(f.miles);
    for (const field of rows.querySelectorAll('.ky-miles')) field.hidden = !askMiles;
    if (!askMiles) for (const v of f.visits) v.miles = '';
    names.replaceChildren(...[...new Map(f.visits.map((v) => [key(v.problem), tidy(v.problem)])).values()].filter(Boolean).map((v) => new Option(v, v)));
    out.replaceChildren();
    if (!f.bought && !f.miles && f.visits.every((v) => !v.in && !v.out && !v.problem)) return;
    const r = countKentucky(f, localToday());
    if (r.errors) {
      for (const e of r.errors) el(out, 'p', e, 'calc-answer');
      return;
    }
    if (r.missing) {
      el(out, 'p', `Still needed: ${list(r.missing)}.`, 'calc-answer');
      return;
    }
    const table = el(out, 'table');
    el(table, 'caption', 'Your count beside Kentucky’s numbers');
    const head = el(el(table, 'thead'), 'tr');
    for (const h of ['Problem', 'Visits', 'Days in the shop']) el(head, 'th', h).scope = 'col';
    const body = el(table, 'tbody');
    for (const row of r.rows) {
      const tr = el(body, 'tr');
      el(tr, 'th', row.name).scope = 'row';
      el(tr, 'td', `${row.visits} of ${r.visitsLimit}`);
      el(tr, 'td', `${row.days} of ${r.daysLimit}`);
    }
    for (const row of r.rows) {
      if (row.visitsReached || row.daysReached) {
        const what = [row.visitsReached && `${r.visitsLimit} visits`, row.daysReached && `${r.daysLimit} days`].filter(Boolean).join(' and ');
        el(out, 'p', `${row.name}: the count has reached ${what}, a number in KRS 367.842. This is a count, not a decision about your car. If the problem is still there, see what the law says to do below.`, 'calc-note');
      }
      if (row.open) el(out, 'p', `${row.name}: the car is still there, so this visit isn’t in the visit count yet.${row.day30 ? ` If it stays, the days reach ${r.daysLimit} on ${fmtDate(row.day30)}.` : ''}`, 'calc-note');
    }
    el(out, 'p', `${r.window.closed ? 'The law’s window for these counts has closed. It ran' : 'The law’s window for these counts runs'} until ${limitText(r.window.limit)}.${r.window.closed ? ' Visits and days before then still count.' : ''}`, 'calc-note');
    if (r.outside.length) el(out, 'p', `${visitWord(r.outside)} came after that, so ${r.outside.length > 1 ? 'they aren’t' : 'it isn’t'} counted.`, 'calc-note');
    if (r.milesUnknown.length) el(out, 'p', `The car is past ${grouped(r.window.limit.odometer)} miles. Add the miles at drop-off for ${visitWord(r.milesUnknown).toLowerCase()}, so a visit after that point can be left out.`, 'calc-note');
    el(out, 'p', `The law’s last day to start a lawsuit is two years after delivery: ${fmtDate(r.suitBy)} if you got the car on the purchase date. The manufacturer’s dispute program has to come first.`, 'calc-note');
  };

  let timer;
  const soon = () => { clearTimeout(timer); timer = setTimeout(draw, 250); };
  const start = () => { rows.replaceChildren(); addVisit(); addVisit(); draw(); };
  form.addEventListener('submit', (e) => { e.preventDefault(); draw(); });
  form.addEventListener('input', soon);
  more.addEventListener('click', () => { const v = addVisit(); draw(); v.querySelector('input').focus(); });
  document.getElementById('ky-clear').addEventListener('click', () => { form.reset(); start(); });
  start();
}
