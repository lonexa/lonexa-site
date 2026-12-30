// Booth Log src/domain/time.ts with type annotations stripped by
// scripts/booth-log-guides.mjs. Do not edit; edit the app and re-run it.
/**
 * Calendar days and worked minutes.
 *
 * Days are `YYYY-MM-DD` strings compared as strings, never `Date` objects.
 * A show on 2026-05-02 happened on 2026-05-02 in the field the vendor stood
 * in; parsing it into a `Date` attaches the device's timezone and can move it
 * a day either way, which silently files a Saturday market into the wrong
 * month and the wrong season summary.
 */

/** A calendar day, `YYYY-MM-DD`. Lexicographic order is chronological order. */
                         

/** Minutes worked. Integer, non-negative. */
                             

const DAY_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

/** True when the string is a well-formed calendar day. */
export function isDay(value        )          {
  const m = DAY_RE.exec(value);
  if (!m) return false;
  const month = Number(m[2]);
  const day = Number(m[3]);
  return month >= 1 && month <= 12 && day >= 1 && day <= 31;
}

/** Parse a day, throwing on anything else. Named so the failure reads clearly. */
export function toDay(value        )      {
  if (!isDay(value)) throw new Error(`Not a calendar day: ${value}`);
  return value;
}

/** -1, 0 or 1. Sorts days chronologically without constructing a Date. */
export function compareDays(a     , b     )         {
  return a < b ? -1 : a > b ? 1 : 0;
}

/** Inclusive at both ends, because a season includes its last day. */
export function within(day     , start     , end     )          {
  return day >= start && day <= end;
}

/**
 * Read typed hours into whole minutes.
 *
 * Accepts "6.5", "6,5" and "6:30", all meaning the same thing, because a
 * vendor typing how long they stood in a field should not have to learn a
 * format. Returns null for anything else -- see parseCents for why null and
 * not zero.
 */
export function parseHoursToMinutes(input        )                 {
  const cleaned = input.trim().replace(/\s/g, '');
  if (cleaned === '') return null;

  const clock = /^(\d+):([0-5]\d)$/.exec(cleaned);
  if (clock) return Number(clock[1]) * 60 + Number(clock[2]);

  if (!/^\d*(?:[.,]\d+)?$/.test(cleaned)) return null;
  const hours = Number(cleaned.replace(',', '.'));
  if (!Number.isFinite(hours) || hours < 0) return null;
  return Math.round(hours * 60);
}

/** "6h 30m", "45m", "8h". Never "6.5 hours", which reads as a measurement. */
export function formatDuration(minutes         )         {
  const safe = Math.max(0, Math.round(minutes));
  const h = Math.floor(safe / 60);
  const m = safe % 60;
  if (h === 0) return `${m}m`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}m`;
}

/**
 * A season is a calendar year.
 *
 * Not a guess -- a decision, and one worth writing down because the code used
 * to have none. `seasonSummary` was called with no range at all, so "this
 * season" silently meant every show ever recorded, with no way to advance and
 * no way to look back at last year.
 *
 * The calendar year wins over the alternatives for two reasons that both come
 * from the brief. The payoff artifact is a summary "for tax", and tax years are
 * what a vendor's accountant already asks for. And it advances by itself: a
 * season that needs closing is a ritual to perform in January, on an app that
 * is opened a dozen weekends a year and forgotten in between. The one thing
 * this app cannot afford is a step you must remember.
 *
 * The engine takes any `{ from, to }`, so a trading year that runs April to
 * March remains one function away if a real vendor asks for it.
 */
                            

/** Which season a day belongs to. */
export function seasonOf(day     )         {
  return Number(day.slice(0, 4));
}

/** The range a season covers, for `seasonSummary`. */
export function seasonRange(season        )                         {
  return { from: `${season}-01-01`, to: `${season}-12-31` };
}

/**
 * Every season with a show in it, newest first.
 *
 * Built from the data rather than from a calendar: a vendor who books nothing
 * in 2027 should not be offered an empty 2027, and one who back-fills 2024
 * should find it waiting. `current` is included even with nothing in it, so a
 * new season is somewhere to add the first show rather than a gap.
 */
export function seasonsWithShows(days                , current        )           {
  const seasons = new Set        (days.map(seasonOf));
  seasons.add(current);
  return [...seasons].sort((a, b) => b - a);
}

/** The last day of filing season, `MM-DD`. Until then last season is the one being added up. */
const FILING_ENDS = '04-15';

/**
 * The season to open on, until one is picked.
 *
 * This one, with two exceptions at the turn of the year. A show that started
 * last season and is still running stays in front of the vendor standing at it.
 * And through 15 April a new season with nothing in it gives way to last
 * season's shows, which are what January is for. The first show booked in the
 * new season ends that.
 */
export function openingSeason(shows                                           , now     )         {
  const current = seasonOf(now);
  const last = shows.filter((s) => seasonOf(s.startsOn) === current - 1);
  if (last.some((s) => s.endsOn >= now)) return current - 1;
  const started = shows.some((s) => seasonOf(s.startsOn) === current);
  return now.slice(5) <= FILING_ENDS && !started && last.length > 0 ? current - 1 : current;
}
