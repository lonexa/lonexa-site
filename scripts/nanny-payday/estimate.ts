/** The free "what would it cost?" answer, before anyone is hired. Pure. */
import { workGross, type Overtime } from './pay.ts';
import { FUTA_NET_PER_100K, FUTA_QUARTER_TEST, FUTA_WAGE_CAP, MEDICARE_PER_100K, SS_PER_100K, taxYear } from './rules.ts';
import { of100k } from './tax.ts';

export interface Ask {
  year: number;
  /** An hourly rate, or the take-home pay they want each week. */
  by: 'rate' | 'takeHome';
  amount: number;
  minutes: number;
  weeks: number;
  overtime: Exclude<Overtime, 'typed'>;
  familyPays: boolean;
}

export interface Answer {
  rate: number;
  weekGross: number;
  weekTakeHome: number;
  yearGross: number;
  yearTakeHome: number;
  employer: number;
  covered: number;
  futa: number;
  yearCost: number;
  weekCost: number;
  underLimit: boolean;
}

export function estimate(q: Ask): Answer | null {
  const rules = taxYear(q.year);
  if (!rules || q.minutes <= 0 || q.weeks <= 0 || q.amount <= 0) return null;
  const at = (rate: number): Answer => {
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
