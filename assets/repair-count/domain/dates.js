// The app's src/domain/dates.ts with type annotations stripped by
// scripts/repair-count-days.mjs. Do not edit.
/**
 * Calendar dates as ISO strings ("2026-05-31"), worked in UTC so a phone's
 * time zone can never add or lose a day in the shop. Pure.
 */
const ISO = /^(\d{4})-(\d{2})-(\d{2})$/;
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function utc(iso        )       {
  const m = ISO.exec(iso);
  if (!m) throw new Error(`Not a date: ${iso}`);
  return new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
}
const text = (d      ) => d.toISOString().slice(0, 10);

export function isIsoDate(s        )          {
  return ISO.test(s) && !Number.isNaN(utc(s).getTime()) && text(utc(s)) === s;
}

/** The same day n months on; the last day of the month when there is no such day. */
export function addMonths(iso        , n        )         {
  const d = utc(iso);
  const day = d.getUTCDate();
  d.setUTCDate(1);
  d.setUTCMonth(d.getUTCMonth() + n);
  const last = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
  d.setUTCDate(Math.min(day, last));
  return text(d);
}

export function addDays(iso        , n        )         {
  const d = utc(iso);
  d.setUTCDate(d.getUTCDate() + n);
  return text(d);
}

/** Whole days from a to b; positive when b is later. */
export function daysBetween(a        , b        )         {
  return Math.round((utc(b).getTime() - utc(a).getTime()) / 86_400_000);
}

/** 0 = Sunday. */
export function weekday(iso        )         {
  return utc(iso).getUTCDay();
}

export function localToday(now       = new Date())         {
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

/** "Mar 2, 2026" */
export function fmtDate(iso        )         {
  const m = ISO.exec(iso);
  return m ? `${MONTHS[Number(m[2]) - 1]} ${Number(m[3])}, ${m[1]}` : iso;
}

const nth = (year        , month        , dow        , n        )         => {
  const first = new Date(Date.UTC(year, month - 1, 1)).getUTCDay();
  return text(new Date(Date.UTC(year, month - 1, 1 + ((dow - first + 7) % 7) + (n - 1) * 7)));
};
const lastMonday = (year        , month        )         => {
  const end = new Date(Date.UTC(year, month, 0));
  end.setUTCDate(end.getUTCDate() - ((end.getUTCDay() + 6) % 7));
  return text(end);
};

const cache = new Map                     ();

/** The eleven federal holidays of a year (5 U.S.C. 6103), plus the weekday each is observed on. */
export function federalHolidays(year        )              {
  const hit = cache.get(year);
  if (hit) return hit;
  const out = new Set        ([nth(year, 1, 1, 3), nth(year, 2, 1, 3), lastMonday(year, 5), nth(year, 9, 1, 1), nth(year, 10, 1, 2), nth(year, 11, 4, 4)]);
  // Next year's New Year's Day can be observed on 31 December of this one.
  for (const fixed of [`${year}-01-01`, `${year}-06-19`, `${year}-07-04`, `${year}-11-11`, `${year}-12-25`, `${year + 1}-01-01`]) {
    const observed = weekday(fixed) === 6 ? addDays(fixed, -1) : weekday(fixed) === 0 ? addDays(fixed, 1) : fixed;
    for (const d of [fixed, observed]) if (d.startsWith(`${year}-`)) out.add(d);
  }
  cache.set(year, out);
  return out;
}

export function isHoliday(iso        )          {
  return federalHolidays(Number(iso.slice(0, 4))).has(iso);
}
