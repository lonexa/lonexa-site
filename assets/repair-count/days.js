/**
 * The day counter on /repair-count/dealership-has-had-my-car-for-a-month/.
 * The count is the app's own carStatus(). This file reads the form, checks it
 * and draws the answer. Nothing is sent or stored.
 */
import { addDays, addMonths, fmtDate, isIsoDate, localToday } from './domain/dates.js';
import { carStatus, dayWord } from './domain/engine.js';
import { ALL_STATES } from './domain/states.js';

export const VISITS = 3;

/** Takes the form's values. Returns { missing }, { errors } or { status, open, reachesOn, windowChecked }. */
export function countDays(f, today) {
  const errors = [];
  const visits = [];
  for (let i = 1; i <= VISITS; i++) {
    const dateIn = (f[`in${i}`] ?? '').trim();
    const dateOut = (f[`out${i}`] ?? '').trim();
    if (!dateIn && !dateOut) continue;
    if (!dateIn) errors.push(`Visit ${i} needs a drop-off date.`);
    else if (!isIsoDate(dateIn) || (dateOut && !isIsoDate(dateOut))) errors.push(`A date in visit ${i} isn’t a real date.`);
    else if (dateIn > today || dateOut > today) errors.push(`Visit ${i} has a date in the future.`);
    else if (dateOut && dateOut < dateIn) errors.push(`In visit ${i}, pick-up is before drop-off.`);
    else visits.push({ id: String(i), dateIn, dateOut: dateOut || null, odometerIn: null, defectIds: ['d'], loaner: false });
  }
  const bought = (f.bought ?? '').trim();
  const first = visits.map((v) => v.dateIn).sort()[0];
  if (bought && !isIsoDate(bought)) errors.push('The delivery date isn’t a real date.');
  else if (bought && first && bought > first) errors.push('The first visit is before the car was delivered.');
  if (visits.filter((v) => !v.dateOut).length > 1) errors.push('Only one visit can still be open. Add a pick-up date to the others.');
  if (errors.length) return { errors };
  const missing = [...(f.state ? [] : ['your state']), ...(visits.length ? [] : ['a drop-off date'])];
  if (missing.length) return { missing };

  // With no delivery date the first drop-off stands in for it, so no day is
  // left out for being late, except far into a second year of visits.
  const car = { id: 'c', label: '', state: f.state, deliveredOn: bought || first, odometerAtDelivery: 0, odometerNow: null, isNew: true, warrantyMonths: null, warrantyMiles: null };
  const defects = [{ id: 'd', name: '', safety: 'none', fixed: false }];
  const at = (day) => carStatus(car, defects, visits, day);
  const status = at(today);
  const open = visits.some((v) => !v.dateOut);
  let reachesOn = null;
  if (open && status.daysLimit && !status.daysReached) {
    for (let day = today, last = addMonths(today, 4); day <= last && !reachesOn; day = addDays(day, 1)) {
      if (at(day).daysReached) reachesOn = day;
    }
  }
  return { status, open, reachesOn, windowChecked: !!bought };
}

if (typeof document !== 'undefined') {
  const form = document.getElementById('days');
  const out = document.getElementById('days-out');
  for (const s of ALL_STATES) form.elements.state.add(new Option(s.name, s.code));
  const add = (tag, text, cls) => {
    const n = out.appendChild(document.createElement(tag));
    n.textContent = text;
    if (cls) n.className = cls;
    return n;
  };
  const draw = () => {
    out.replaceChildren();
    const r = countDays(Object.fromEntries(new FormData(form)), localToday());
    if (r.errors) {
      for (const e of r.errors) add('p', e, 'calc-answer');
      return;
    }
    if (r.missing) {
      add('p', `Still needed: ${r.missing.join(' and ')}.`, 'calc-answer');
      return;
    }
    const s = r.status;
    if (!s.rule) {
      add('p', `${s.days} calendar ${s.days === 1 ? 'day' : 'days'} in the shop.`, 'calc-answer');
      add('p', `We couldn’t read ${s.stateName}’s official page, so there is no state number to compare with. Ask the state.`, 'calc-note');
      return;
    }
    const word = dayWord(s.rule);
    add('p', `${s.days} of ${s.daysLimit} ${word} in ${s.stateName}.`, 'calc-answer');
    if (s.daysReached) add('p', 'That reaches the number on the state’s page. It doesn’t by itself make the car a lemon: the state’s program, an arbitrator or a lawyer decides.', 'calc-note');
    else if (r.reachesOn) add('p', `If the car stays there, it reaches ${s.daysLimit} on ${fmtDate(r.reachesOn)}.`, 'calc-note');
    if (s.rule.daysPerDefect) add('p', `${s.stateName} counts the days for one defect, so enter only the visits for the same problem.`, 'calc-note');
    if (s.rule.loanerDaysFree) add('p', 'Leave out days when the dealer gave you a comparable loaner. Texas doesn’t count them.', 'calc-note');
    if (s.rule.code === 'MT') add('p', 'Montana’s day count runs from your written notice to the manufacturer, so enter only days after it.', 'calc-note');
    if (s.rule.notice) add('p', `Telling the manufacturer: ${s.rule.notice}`, 'calc-note');
    add('p', r.windowChecked
      ? 'This leaves out days past the state’s time limit, if it has one in months. It doesn’t check mileage or when your warranty ends.'
      : 'This doesn’t check the state’s time or mileage limit. Add the delivery date to check the time.', 'calc-note');
  };
  form.addEventListener('submit', (e) => e.preventDefault());
  form.addEventListener('input', draw);
  document.getElementById('days-clear').addEventListener('click', () => { form.reset(); draw(); });
  draw();
}
