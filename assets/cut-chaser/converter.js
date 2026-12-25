/**
 * The converter on /cut-chaser/swim-time-converter/. The formula is the one
 * SportsEngine Motion publishes under "Conversion for USA Swimming Teams":
 *
 *   yards  -> meters (either pool)   time x factor + turns
 *   LCM    -> yards or SCM           (time - turns) / factor
 *   SCM    -> yards                  time / factor
 *   SCM    -> LCM                    time + turns
 *
 * That table names no factor for 500/1000/1650 yards to and from short course
 * meters, so those use the "Long Distance" yards/meters factors on the same page.
 * Times are integer hundredths and factors are ten-thousandths, so a result is
 * only rounded once, to the nearest hundredth. Nothing is sent or stored.
 */
import { formatTime, parseTime } from './domain/time.js';

export const SOURCE_URL = 'https://motion-help.sportsengine.com/en/articles/8538107-how-to-perform-course-conversion-factoring-of-times';
export const COURSE = { scy: 'short course yards', lcm: 'long course meters', scm: 'short course meters' };
/** Hundredths added per 50, by stroke. */
export const TURN = { fly: 70, back: 60, breast: 100, free: 80, im: 80 };
/** Distance freestyle: the meters race, both yards factors, and the SCM/LCM turn time. */
export const LONG = {
  500: { meters: 400, lcm: 8925, scm: 8750, turns: 640 },
  1000: { meters: 800, lcm: 8925, scm: 8750, turns: 1280 },
  1650: { meters: 1500, lcm: 10200, scm: 9970, turns: 2400 },
};
const SAME = 11100;

/** Events by their yards name; `event` everywhere below is one of these. */
export const EVENTS = ['50 free', '100 free', '200 free', '500 free', '1000 free', '1650 free', '50 back', '100 back', '200 back',
  '50 breast', '100 breast', '200 breast', '50 fly', '100 fly', '200 fly', '100 im', '200 im', '400 im'];

const NAMES = { free: 'Free', back: 'Back', breast: 'Breast', fly: 'Fly', im: 'IM' };
/** What the event is called in that pool: "500 free" in yards is "400 Free" in meters. */
export function nameIn(event, course) {
  const [d, stroke] = event.split(' ');
  return `${course !== 'scy' && LONG[d] ? LONG[d].meters : d} ${NAMES[stroke]}`;
}

/** The factor (ten-thousandths) and turn time (hundredths) for one conversion. */
export function terms(event, from, to) {
  const [d, stroke] = event.split(' ');
  const long = LONG[d];
  const pools = [from, to];
  const turns = long ? long.turns : (Number(d) / 50) * TURN[stroke];
  if (!pools.includes('scy')) return { factor: 10000, turns };
  const other = pools.includes('lcm') ? 'lcm' : 'scm';
  return { factor: long ? long[other] : SAME, turns: long || other === 'scm' ? 0 : turns };
}

/** Hundredths in, hundredths out. Null when the event isn't swum there or the time is impossibly short. */
export function convert(cs, event, from, to) {
  if (event === '100 im' && [from, to].includes('lcm')) return null;
  const { factor, turns } = terms(event, from, to);
  const slower = from === 'scy' || to === 'lcm';
  const out = Math.round(slower ? (cs * factor) / 10000 + turns : ((cs - turns) * 10000) / factor);
  return out > 0 ? out : null;
}

/** The sum in words: "1:05.32 × 1.11 + 1.60". */
export function working(cs, event, from, to) {
  const { factor, turns } = terms(event, from, to);
  const f = String(factor / 10000);
  const t = (turns / 100).toFixed(2);
  const time = formatTime(cs);
  if (from === 'scy' || to === 'lcm') return time + (factor === 10000 ? '' : ` × ${f}`) + (turns ? ` + ${t}` : '');
  const top = turns ? `${time} − ${t}` : time;
  return factor === 10000 ? top : `${turns ? `(${top})` : top} ÷ ${f}`;
}

/** Takes what was typed. Returns { error } or the time read and one row per other pool. */
export function convertTyped({ time, event, from }) {
  const cs = parseTime(time ?? '');
  if (cs === null) return { error: 'Type a time like 1:05.32 or 28.09.' };
  if (event === '100 im' && from === 'lcm') return { error: 'There is no 100 IM in a 50-meter pool. Pick another event or pool.' };
  const rows = Object.keys(COURSE)
    .filter((to) => to !== from && !(event === '100 im' && to === 'lcm'))
    .map((to) => ({ to, cs: convert(cs, event, from, to), working: working(cs, event, from, to) }));
  if (rows.some((r) => r.cs === null)) return { error: 'That time is too short for this event. Check it and try again.' };
  return { cs, rows };
}

if (typeof document !== 'undefined') {
  const form = document.getElementById('swim-calc');
  const out = document.getElementById('swim-out');
  const add = (parent, tag, text, cls) => {
    const el = parent.appendChild(document.createElement(tag));
    if (text) el.textContent = text;
    if (cls) el.className = cls;
    return el;
  };
  const draw = () => {
    const f = Object.fromEntries(new FormData(form));
    const r = convertTyped(f);
    out.replaceChildren();
    if (r.error) {
      add(out, 'p', r.error, 'calc-answer');
      return;
    }
    add(out, 'p', `${nameIn(f.event, f.from)} in ${formatTime(r.cs)}, ${COURSE[f.from]}, is roughly:`, 'calc-note');
    for (const row of r.rows) {
      const p = add(out, 'p', '', 'calc-answer');
      add(p, 'strong', formatTime(row.cs));
      p.append(` ${COURSE[row.to]} (${nameIn(f.event, row.to)})`);
      add(out, 'p', `Estimate: ${row.working}`, 'calc-note');
    }
  };
  form.addEventListener('submit', (e) => e.preventDefault());
  form.addEventListener('input', draw);
  draw();
}
