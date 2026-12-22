/**
 * Calendar dates as `YYYY-MM-DD` strings, compared as strings.
 *
 * Every date in this app is a local calendar day (the day care happened, the
 * day a claim is due), never an instant, so no time zone ever enters the math.
 * Arithmetic goes through UTC noon to stay clear of daylight-saving edges.
 */

const ISO = /^\d{4}-\d{2}-\d{2}$/;

/** [year, month 1-12, day] of a `YYYY-MM-DD` string. */
export function parts(s: string): [number, number, number] {
  return [Number(s.slice(0, 4)), Number(s.slice(5, 7)), Number(s.slice(8, 10))];
}

export function isISODate(s: string | null | undefined): s is string {
  if (!s || !ISO.test(s)) return false;
  const d = new Date(`${s}T12:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}

/** Today on this phone's calendar. */
export function localToday(d: Date = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function toUTC(s: string): Date {
  return new Date(`${s}T12:00:00Z`);
}

export function addDays(s: string, n: number): string {
  const d = toUTC(s);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** Same day n months later, clamped to the month's last day (Jan 31 + 1 month = Feb 28). */
export function addMonths(s: string, n: number): string {
  const [y, m, d] = parts(s);
  const total = y * 12 + (m - 1) + n;
  const ny = Math.floor(total / 12);
  const nm = (total % 12) + 1;
  const last = new Date(Date.UTC(ny, nm, 0)).getUTCDate();
  return `${ny}-${String(nm).padStart(2, '0')}-${String(Math.min(d, last)).padStart(2, '0')}`;
}

/** Whole days from a to b (b - a). */
export function daysBetween(a: string, b: string): number {
  return Math.round((toUTC(b).getTime() - toUTC(a).getTime()) / 86_400_000);
}

export function yearOf(s: string): number {
  return Number(s.slice(0, 4));
}

export function monthKey(s: string): string {
  return s.slice(0, 7);
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "Mar 31, 2027" */
export function fmtDate(s: string | null | undefined): string {
  if (!isISODate(s)) return '—';
  const [y, m, d] = parts(s);
  return `${MONTHS[m - 1] ?? ''} ${d}, ${y}`;
}

/** "Mar 31" */
export function fmtDay(s: string): string {
  const [, m, d] = parts(s);
  return `${MONTHS[m - 1] ?? ''} ${d}`;
}

/** "December 2026" from "2026-12" */
export function fmtMonth(key: string): string {
  const LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const [y, m] = parts(`${key}-01`);
  return `${LONG[m - 1] ?? ''} ${y}`;
}

/** "Aug 1 – Aug 31" or a single day. */
export function fmtRange(from: string, to: string): string {
  if (from === to) return fmtDate(from);
  if (yearOf(from) !== yearOf(to)) return `${fmtDate(from)} – ${fmtDate(to)}`;
  return `${fmtDay(from)} – ${fmtDay(to)}, ${yearOf(to)}`;
}

/** "in 12 days", "today", "3 days ago" */
export function fmtCountdown(days: number): string {
  if (days === 0) return 'today';
  if (days === 1) return 'tomorrow';
  if (days === -1) return 'yesterday';
  if (days > 0) return `in ${days} days`;
  return `${-days} days ago`;
}
