// The app's src/domain/dates.ts with type annotations stripped by
// scripts/daycare-dollars-fsa-vs-credit.mjs. Do not edit.
/**
 * Calendar dates as `YYYY-MM-DD` strings, compared as strings.
 *
 * Every date in this app is a local calendar day (the day care happened, the
 * day a claim is due), never an instant, so no time zone ever enters the math.
 * Arithmetic goes through UTC noon to stay clear of daylight-saving edges.
 */

const ISO = /^\d{4}-\d{2}-\d{2}$/;

/** [year, month 1-12, day] of a `YYYY-MM-DD` string. */
export function parts(s        )                           {
  return [Number(s.slice(0, 4)), Number(s.slice(5, 7)), Number(s.slice(8, 10))];
}

export function isISODate(s                           )              {
  if (!s || !ISO.test(s)) return false;
  const d = new Date(`${s}T12:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}

/** Today on this phone's calendar. */
export function localToday(d       = new Date())         {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function toUTC(s        )       {
  return new Date(`${s}T12:00:00Z`);
}

export function addDays(s        , n        )         {
  const d = toUTC(s);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** Same day n months later, clamped to the month's last day (Jan 31 + 1 month = Feb 28). */
export function addMonths(s        , n        )         {
  const [y, m, d] = parts(s);
  const total = y * 12 + (m - 1) + n;
  const ny = Math.floor(total / 12);
  const nm = (total % 12) + 1;
  const last = new Date(Date.UTC(ny, nm, 0)).getUTCDate();
  return `${ny}-${String(nm).padStart(2, '0')}-${String(Math.min(d, last)).padStart(2, '0')}`;
}

/** Whole days from a to b (b - a). */
export function daysBetween(a        , b        )         {
  return Math.round((toUTC(b).getTime() - toUTC(a).getTime()) / 86_400_000);
}

export function yearOf(s        )         {
  return Number(s.slice(0, 4));
}

export function monthKey(s        )         {
  return s.slice(0, 7);
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "Mar 31, 2027" */
export function fmtDate(s                           )         {
  if (!isISODate(s)) return '—';
  const [y, m, d] = parts(s);
  return `${MONTHS[m - 1] ?? ''} ${d}, ${y}`;
}

/** "Mar 31" */
export function fmtDay(s        )         {
  const [, m, d] = parts(s);
  return `${MONTHS[m - 1] ?? ''} ${d}`;
}

/** "December 2026" from "2026-12" */
export function fmtMonth(key        )         {
  const LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const [y, m] = parts(`${key}-01`);
  return `${LONG[m - 1] ?? ''} ${y}`;
}

/** "Aug 1 – Aug 31" or a single day. */
export function fmtRange(from        , to        )         {
  if (from === to) return fmtDate(from);
  if (yearOf(from) !== yearOf(to)) return `${fmtDate(from)} – ${fmtDate(to)}`;
  return `${fmtDay(from)} – ${fmtDay(to)}, ${yearOf(to)}`;
}

/** "in 12 days", "today", "3 days ago" */
export function fmtCountdown(days        )         {
  if (days === 0) return 'today';
  if (days === 1) return 'tomorrow';
  if (days === -1) return 'yesterday';
  if (days > 0) return `in ${days} days`;
  return `${-days} days ago`;
}
