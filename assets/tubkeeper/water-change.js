// Works out a hot tub water change date with the app's own schedule code.
// Nothing typed here is sent or stored.
import { addDays, drainPlan, isDay, today } from './schedule.js';

/** The answer for one tub, or a message about what to fix. */
export function waterChange({ gallons, soaksPerWeek, maxDays, last, on }) {
  if (!(gallons >= 50 && gallons <= 3000)) return { problem: 'Enter your tub’s gallons, from 50 to 3,000.' };
  if (!(soaksPerWeek >= 0 && soaksPerWeek <= 200)) return { problem: 'Enter soaks a week, from 0 to 200.' };
  const plan = drainPlan({ gallons, lastDrain: null, soaks: [], estimatedDailyBathers: soaksPerWeek / 7, maxDays, on });
  const due = last && isDay(last) ? addDays(last, plan.intervalDays) : null;
  return { days: plan.intervalDays, limitedBy: plan.limitedBy, formulaDays: plan.formulaDays, due };
}

if (typeof document !== 'undefined') {
  const form = document.getElementById('water-calc');
  const out = document.getElementById('water-out');
  const num = (id) => {
    const text = document.getElementById(id).value.trim();
    return text === '' ? NaN : Number(text);
  };
  const update = () => {
    const on = today();
    const maxDays = num('w-type');
    const r = waterChange({ gallons: num('w-gallons'), soaksPerWeek: num('w-soaks'), maxDays, last: document.getElementById('w-last').value, on });
    const lines = [];
    if (r.problem) lines.push(r.problem);
    else {
      lines.push(`Change the water every ${r.days} ${r.days === 1 ? 'day' : 'days'}.`);
      lines.push(r.limitedBy === 'formula'
        ? `Gallons ÷ 3 ÷ soakers a day comes to ${r.days}, sooner than the ${maxDays}-day limit.`
        : `Your use alone wouldn’t call for it that soon, so the ${maxDays}-day limit sets the date.`);
      if (r.due) {
        const [y, m, d] = r.due.split('-').map(Number);
        const date = new Date(y, m - 1, d).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
        lines.push(r.due < on ? `Counting from your last change, it was due ${date}.` : `Counting from your last change, the next one is due ${date}.`);
      }
    }
    out.replaceChildren(...lines.map((line, i) => {
      const p = document.createElement('p');
      p.className = i ? 'calc-note' : 'calc-answer';
      p.textContent = line;
      return p;
    }));
  };
  form.addEventListener('input', update);
  form.addEventListener('submit', (e) => e.preventDefault());
  update();
}
