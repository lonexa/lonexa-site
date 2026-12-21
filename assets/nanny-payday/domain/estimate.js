// The app's src/domain/estimate.ts with type annotations stripped by
// scripts/nanny-payday-calculator.mjs. Do not edit.
/** The free "what would it cost?" answer, before anyone is hired. Pure. */
import { workGross,               } from './pay.js';
import { FUTA_NET_PER_100K, FUTA_QUARTER_TEST, FUTA_WAGE_CAP, MEDICARE_PER_100K, SS_PER_100K, taxYear } from './rules.js';
import { of100k } from './tax.js';


























export function estimate(q     )                {
  const rules = taxYear(q.year);
  if (!rules || q.minutes <= 0 || q.weeks <= 0 || q.amount <= 0) return null;
  const at = (rate        )         => {
    const week = workGross({ weeks: [q.minutes], rate, overtime: q.overtime, typedOvertime: 0, otherPay: 0 }).gross;
    const year = week * q.weeks;
    const underLimit = year < rules.ficaThreshold;
    const share = underLimit ? 0 : of100k(Math.min(year, rules.ssBase), SS_PER_100K) + of100k(year, MEDICARE_PER_100K);
    const taken = q.familyPays ? 0 : share;
    // Thirteen weeks to a quarter, or all of them if there are fewer.
    const futa = week * Math.min(13, q.weeks) >= FUTA_QUARTER_TEST ? of100k(Math.min(year, FUTA_WAGE_CAP), FUTA_NET_PER_100K) : 0;
    const covered = q.familyPays ? share : 0;
    const yearCost = year + share + covered + futa;
    return { rate, weekGross: week, weekTakeHome: Math.round((year - taken) / q.weeks), yearGross: year, yearTakeHome: year - taken, employer: share, covered, futa, yearCost, weekCost: Math.round(yearCost / q.weeks), underLimit };
  };
  if (q.by === 'rate') return at(q.amount);
  // The lowest whole-cent hourly rate that takes home at least what they asked for.
  let [lo, hi] = [1, 100_000];
  if (at(hi).weekTakeHome < q.amount) return null;
  while (lo < hi) {
    const mid = Math.floor((lo + hi) / 2);
    if (at(mid).weekTakeHome >= q.amount) hi = mid;
    else lo = mid + 1;
  }
  return at(lo);
}
