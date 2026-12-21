// The app's src/domain/dates.ts with type annotations stripped by
// scripts/rabbitry-calendar-gestation.mjs. Do not edit.
/**
 * Calendar days, as `YYYY-MM-DD` strings.
 *
 * A breeding date is a day on a wall calendar, not an instant. Storing it as a
 * timestamp is how a doe bred at 11pm in Ohio ends up with a nest box date one
 * day early after a daylight-saving change. So every date in this app is a
 * plain day string, and the arithmetic below runs in UTC, where days are always
 * exactly 24 hours long.
 */
                         

const DAY_MS = 86_400_000;
const PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

export function isDay(text                           )              {
  if (!text) return false;
  const m = PATTERN.exec(text);
  if (!m) return false;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const t = new Date(Date.UTC(y, mo - 1, d));
  return t.getUTCFullYear() === y && t.getUTCMonth() === mo - 1 && t.getUTCDate() === d;
}

function toUtc(day     )         {
  const m = PATTERN.exec(day);
  if (!m) throw new Error(`Not a calendar day: "${day}"`);
  return Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
}

function fromUtc(ms        )      {
  const d = new Date(ms);
  const mm = String(d.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(d.getUTCDate()).padStart(2, '0');
  return `${d.getUTCFullYear()}-${mm}-${dd}`;
}

export function addDays(day     , n        )      {
  return fromUtc(toUtc(day) + n * DAY_MS);
}

/** Whole days from `a` to `b`. Positive when `b` is later. */
export function daysBetween(a     , b     )         {
  return Math.round((toUtc(b) - toUtc(a)) / DAY_MS);
}

/** Today on this phone's own calendar, which is the one the barn runs on. */
export function today(now       = new Date())      {
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  return `${now.getFullYear()}-${mm}-${dd}`;
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "Tue 8 Dec". Written out by hand so a test can pin it; Intl differs by device. */
export function formatDay(day     )         {
  const d = new Date(toUtc(day));
  return `${WEEKDAYS[d.getUTCDay()]} ${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}`;
}

/** "8 Dec 2026", for a printed pedigree that outlives the year it was made in. */
export function formatLongDay(day     )         {
  const d = new Date(toUtc(day));
  return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}

/** "today", "tomorrow", "in 3 days", "2 days late". */
export function relativeDay(day     , from     )         {
  const n = daysBetween(from, day);
  if (n === 0) return 'today';
  if (n === 1) return 'tomorrow';
  if (n === -1) return '1 day late';
  if (n < 0) return `${-n} days late`;
  return `in ${n} days`;
}

/** Age in weeks, or months past 16 weeks. "11 wk", "7 mo". */
export function ageLabel(bornOn     , on     )         {
  const days = daysBetween(bornOn, on);
  if (days < 0) return 'not born yet';
  if (days < 7 * 16) return `${Math.floor(days / 7)} wk`;
  const months = Math.floor(days / 30.44);
  if (months < 24) return `${months} mo`;
  return `${Math.floor(months / 12)} yr`;
}
