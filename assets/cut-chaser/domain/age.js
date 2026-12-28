// The app's src/domain/age.ts with type annotations stripped by
// scripts/cut-chaser-cut-card.mjs. Do not edit.
/**
 * Age, age groups and the swim season.
 *
 * USA Swimming age-group standards are set per age group, and a swimmer's age
 * for a meet is their age on the first day of it. A time is judged against
 * the group the swimmer was in when it was swum; what to chase next is judged
 * against the group they are in today. Dates are ISO "YYYY-MM-DD" strings
 * throughout and are compared as calendar dates, never as instants, so a
 * time zone can never move a birthday.
 */


export const AGE_GROUPS                      = ['10U', '11-12', '13-14', '15-16', '17-18'];

export const AGE_GROUP_LABEL                           = {
  '10U': '10 & under',
  '11-12': '11–12',
  '13-14': '13–14',
  '15-16': '15–16',
  '17-18': '17–18',
};

function parts(iso        )                           {
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number);
  return [y ?? 0, m ?? 1, d ?? 1];
}

export function isIsoDate(text        )          {
  const m = text.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return false;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  if (mo < 1 || mo > 12 || d < 1) return false;
  const days = new Date(Date.UTC(y, mo, 0)).getUTCDate();
  return d <= days;
}

/** Whole years old on `on`. A birthday on the day itself counts. 29 Feb birthdays age on 1 Mar in other years. */
export function ageOn(birthdate        , on        )         {
  const [by, bm, bd] = parts(birthdate);
  const [y, m, d] = parts(on);
  let age = y - by;
  if (m < bm || (m === bm && d < bd)) age -= 1;
  return age;
}

/** The standards' age group for an age, or null at 19 and over, where there are no age-group standards. */
export function ageGroupFor(age        )                  {
  if (age < 0) return null;
  if (age <= 10) return '10U';
  if (age <= 12) return '11-12';
  if (age <= 14) return '13-14';
  if (age <= 16) return '15-16';
  if (age <= 18) return '17-18';
  return null;
}

/** The date of the next birthday strictly after `on`. */
export function nextBirthday(birthdate        , on        )         {
  const [, bm, bd] = parts(birthdate);
  const [y, m, d] = parts(on);
  const thisYear = m < bm || (m === bm && d < bd);
  let year = thisYear ? y : y + 1;
  // 29 Feb in a common year: the birthday is kept on 1 Mar.
  const build = (yr        ) => {
    const leap = (yr % 4 === 0 && yr % 100 !== 0) || yr % 400 === 0;
    return bm === 2 && bd === 29 && !leap ? `${yr}-03-01` : `${yr}-${String(bm).padStart(2, '0')}-${String(bd).padStart(2, '0')}`;
  };
  let next = build(year);
  if (next <= on.slice(0, 10)) next = build(++year);
  return next;
}

/**
 * When the swimmer next changes age group, if it is soon.
 *
 * The moment a family most wants to see is the cuts they will be chasing
 * after the birthday, because an age-up resets every target at once.
 */
export function upcomingAgeUp(birthdate        , on        , withinDays = 180)                                                  {
  const now = ageGroupFor(ageOn(birthdate, on));
  let probe = on.slice(0, 10);
  for (let i = 0; i < 3; i++) {
    const b = nextBirthday(birthdate, probe);
    if (daysBetween(on, b) > withinDays) return null;
    const g = ageGroupFor(ageOn(birthdate, b));
    if (g !== now) return { date: b, group: g };
    probe = b;
  }
  return null;
}

export function daysBetween(a        , b        )         {
  const [ay, am, ad] = parts(a);
  const [by, bm, bd] = parts(b);
  return Math.round((Date.UTC(by, bm - 1, bd) - Date.UTC(ay, am - 1, ad)) / 86400000);
}

/**
 * The USA Swimming registration season a date falls in, named by its years:
 * a season starts 1 September, so 2026-08-31 is "2025–26" and 2026-09-01 is
 * "2026–27".
 */
export function seasonOf(iso        )                                                {
  const [y, m] = parts(iso);
  const first = m >= 9 ? y : y - 1;
  return {
    label: `${first}–${String((first + 1) % 100).padStart(2, '0')}`,
    start: `${first}-09-01`,
    end: `${first + 1}-08-31`,
  };
}

/** Today as an ISO calendar date in the phone's own time zone. */
export function todayIso(now       = new Date())         {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** "2026-03-07" → "Mar 7, 2026". Built by hand so it reads the same on every phone. */
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export function formatDate(iso        , withYear = true)         {
  const [y, m, d] = parts(iso);
  return withYear ? `${MONTHS[m - 1]} ${d}, ${y}` : `${MONTHS[m - 1]} ${d}`;
}

/**
 * A birthdate as typed: "03/07/2014", "3/7/2014" or "2014-03-07". Returns the
 * ISO date, or null if it is not a real date or is in the future or over 99
 * years ago.
 */
export function parseBirthdate(text        , today        )                {
  const t = text.trim();
  let iso                = null;
  const us = t.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/);
  if (us) iso = `${us[3]}-${us[1] .padStart(2, '0')}-${us[2] .padStart(2, '0')}`;
  else if (/^\d{4}-\d{2}-\d{2}$/.test(t)) iso = t;
  if (!iso || !isIsoDate(iso)) return null;
  if (iso > today || ageOn(iso, today) > 99) return null;
  return iso;
}
