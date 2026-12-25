// The app's src/domain/dates.ts with type annotations stripped by
// scripts/vest-ledger-basis.mjs. Do not edit.
/**
 * Calendar dates as ISO strings ("2026-05-31"). Pure, no React, no time zones:
 * every date here is a calendar day, worked in UTC so a phone's zone can never
 * move a qualifying date by one.
 */

const ISO = /^(\d{4})-(\d{2})-(\d{2})$/;

export function isIsoDate(s        )          {
  const m = ISO.exec(s);
  if (!m) return false;
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  return d.toISOString().slice(0, 10) === s;
}

function toUtc(iso        )       {
  const m = ISO.exec(iso);
  if (!m) throw new Error(`Not a date: ${iso}`);
  return new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
}

function fromUtc(d      )         {
  return d.toISOString().slice(0, 10);
}

/**
 * The same calendar day n years later. 29 February rolls forward to 1 March
 * in a year without one. That is the conservative choice for a holding
 * period: it can only make a qualifying date one day later, never earlier,
 * and selling a day late costs nothing while selling a day early costs the
 * qualifying treatment.
 */
export function addYears(iso        , n        )         {
  const d = toUtc(iso);
  // Date rolls 29 Feb into 1 Mar by itself when the target year has no 29 Feb.
  d.setUTCFullYear(d.getUTCFullYear() + n);
  return fromUtc(d);
}

export function addDays(iso        , n        )         {
  const d = toUtc(iso);
  d.setUTCDate(d.getUTCDate() + n);
  return fromUtc(d);
}

/** Whole days from a to b (b later is positive). */
export function daysBetween(a        , b        )         {
  return Math.round((toUtc(b).getTime() - toUtc(a).getTime()) / 86_400_000);
}

export function maxDate(a        , b        )         {
  return a > b ? a : b;
}

/** Today on the phone's own calendar. */
export function localToday(now       = new Date())         {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "2027-12-01" -> "Dec 1, 2027" */
export function longDate(iso        )         {
  const m = ISO.exec(iso);
  if (!m) return iso;
  return `${MONTHS[Number(m[2]) - 1]} ${Number(m[3])}, ${m[1]}`;
}

/** "2027-12-01" -> "12/01/2027", the way Form 8949 columns (b) and (c) are usually filled. */
export function formDate(iso        )         {
  const m = ISO.exec(iso);
  if (!m) return iso;
  return `${m[2]}/${m[3]}/${m[1]}`;
}

/** 400 -> "1 yr 35 days"; 35 -> "35 days"; 1 -> "1 day". */
export function spanText(days        )         {
  const d = Math.max(0, days);
  const years = Math.floor(d / 365);
  const rest = d - years * 365;
  const dayPart = `${rest} day${rest === 1 ? '' : 's'}`;
  if (years === 0) return dayPart;
  return rest === 0 ? `${years} yr` : `${years} yr ${dayPart}`;
}
