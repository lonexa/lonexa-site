/**
 * The household's year. Pure, and the only place tax is worked out.
 *
 * A check stores what was really taken out on the day. This file compares that
 * with what the year turned out to owe, so a late start, an edited check or
 * taxes the family chose to cover all land in the right box.
 */
import { FUTA_FULL_PER_100K, FUTA_NET_PER_100K, FUTA_QUARTER_TEST, FUTA_WAGE_CAP, MEDICARE_PER_100K, SS_PER_100K, taxYear, type TaxYear } from './rules.ts';

/** Who counts: 'all' taxes, 'under18' (FUTA only), or close 'family' (neither). */
export type Coverage = 'all' | 'under18' | 'family';

export interface Person {
  id: string;
  name: string;
  /** The family thinks this person will pass the year's limit, so tax is taken from the first check. */
  expects: boolean;
}

export interface Paid {
  id: string;
  personId: string;
  paidOn: string;
  createdAt: string;
  gross: number;
  premium: number;
  /** Taken from their pay, catch-up included. */
  ss: number;
  medicare: number;
  fed: number;
  state: number;
  /** The family covers the employee's 7.65% on this check. */
  familyPays: boolean;
  coverage: Coverage;
}

/** Pay from this year that happened before the app. */
export interface Earlier {
  id: string;
  personId: string;
  year: number;
  q1: number;
  q2: number;
  q3: number;
  q4: number;
  premium: number;
  ss: number;
  medicare: number;
  fed: number;
  state: number;
  familyPays: boolean;
  coverage: Coverage;
}

export interface Book {
  people: Person[];
  checks: Paid[];
  earlier: Earlier[];
  /** State unemployment tax paid in full and on time, in a state with the full credit. */
  fullCredit: boolean;
  /** A year the family says had a $1,000 quarter before the app knew. */
  priorFutaYear: number | null;
}

export const of100k = (cents: number, rate: number) => Math.round((cents * rate) / 100_000);
export const yearOf = (iso: string) => Number(iso.slice(0, 4));
export const quarterOf = (iso: string) => Math.floor((Number(iso.slice(5, 7)) - 1) / 3);
const QUARTER_END = ['03-31', '06-30', '09-30', '12-31'];
/** Less than this is rounding in figures typed from elsewhere, not a missed tax. */
const CLOSE = 100;

export interface PersonYear {
  person: Person;
  checks: number;
  /** All cash wages. */
  wages: number;
  /** Cash wages that count toward social security and Medicare. */
  countedWages: number;
  /** Reached the year's limit. */
  crossed: boolean;
  /** Tax is being set aside: crossed, or expected to. */
  counting: boolean;
  ssWages: number;
  /** The employee's share, whoever paid it. The employer owes the same again. */
  ssDue: number;
  medicareDue: number;
  ssTaken: number;
  medicareTaken: number;
  /** The part of their share still to be taken from pay (negative: too much was taken). */
  ssShort: number;
  medicareShort: number;
  futaWages: number;
  fed: number;
  state: number;
  premium: number;
}

const byDay = (a: Paid, b: Paid) => a.paidOn.localeCompare(b.paidOn) || a.createdAt.localeCompare(b.createdAt);

/** What of an `Earlier` row had been paid by a day: whole quarters, with the taxes shared out by wages. */
function earlierBy(e: Earlier, through: string): Earlier {
  const q = [e.q1, e.q2, e.q3, e.q4];
  const all = q.reduce((a, b) => a + b, 0);
  // Only quarter totals are known, so a quarter counts once its first month is over.
  const in_ = q.map((v, i) => (through >= `${e.year}-${String(i * 3 + 1).padStart(2, '0')}-31` || through >= `${e.year}-${QUARTER_END[i]}` ? v : 0)) as [number, number, number, number];
  const got = in_.reduce((a, b) => a + b, 0);
  const part = (v: number) => (all === 0 ? 0 : Math.round((v * got) / all));
  return { ...e, q1: in_[0], q2: in_[1], q3: in_[2], q4: in_[3], premium: part(e.premium), ss: part(e.ss), medicare: part(e.medicare), fed: part(e.fed), state: part(e.state) };
}

export function personYear(person: Person, checks: Paid[], earlier: Earlier[], rules: TaxYear): PersonYear {
  const rows = [
    ...earlier.map((e) => ({ gross: e.q1 + e.q2 + e.q3 + e.q4, ss: e.ss, medicare: e.medicare, fed: e.fed, state: e.state, premium: e.premium, familyPays: e.familyPays, coverage: e.coverage, typed: true })),
    ...[...checks].sort(byDay).map((c) => ({ ...c, typed: false })),
  ];
  // Under 18 at any time in the year takes the whole year out of social security and Medicare.
  const minor = rows.some((r) => r.coverage === 'under18');
  const out: PersonYear = { person, checks: checks.length, wages: 0, countedWages: 0, crossed: false, counting: false, ssWages: 0, ssDue: 0, medicareDue: 0, ssTaken: 0, medicareTaken: 0, ssShort: 0, medicareShort: 0, futaWages: 0, fed: 0, state: 0, premium: 0 };
  for (const r of rows) {
    out.wages += r.gross;
    out.fed += r.fed;
    out.state += r.state;
    out.premium += r.premium;
    out.ssTaken += r.ss;
    out.medicareTaken += r.medicare;
    if (r.coverage !== 'family') out.futaWages += r.gross;
    let ss = 0;
    let medicare = 0;
    if (r.coverage === 'all' && !minor) {
      const room = Math.min(r.gross, rules.ssBase - out.ssWages);
      ss = of100k(room, SS_PER_100K);
      medicare = of100k(r.gross, MEDICARE_PER_100K);
      if (r.typed && Math.abs(r.ss - ss) < CLOSE) ss = r.ss;
      if (r.typed && Math.abs(r.medicare - medicare) < CLOSE) medicare = r.medicare;
      out.ssWages += room;
      out.countedWages += r.gross;
    }
    out.ssDue += ss;
    out.medicareDue += medicare;
    if (!r.familyPays) {
      out.ssShort += ss;
      out.medicareShort += medicare;
    }
    out.ssShort -= r.ss;
    out.medicareShort -= r.medicare;
  }
  out.futaWages = Math.min(out.futaWages, FUTA_WAGE_CAP);
  out.crossed = out.countedWages >= rules.ficaThreshold;
  out.counting = out.crossed || (person.expects && out.countedWages > 0);
  return out;
}

/** Cash wages to everyone who counts for FUTA, by calendar quarter. */
export function quarterWages(book: Book, year: number): [number, number, number, number] {
  const q: [number, number, number, number] = [0, 0, 0, 0];
  for (const c of book.checks) if (yearOf(c.paidOn) === year && c.coverage !== 'family') q[quarterOf(c.paidOn) as 0 | 1 | 2 | 3] += c.gross;
  for (const e of book.earlier) if (e.year === year && e.coverage !== 'family') [e.q1, e.q2, e.q3, e.q4].forEach((v, i) => (q[i as 0 | 1 | 2 | 3] += v));
  return q;
}

export interface HouseholdYear {
  year: number;
  rules: TaxYear;
  people: PersonYear[];
  futaMet: boolean;
  /** Met by last year's pay, not this year's. */
  futaFromLastYear: boolean;
  bestQuarter: number;
  futaWages: number;
  futa: number;
  /** Both shares, for everyone being counted. */
  employeeFica: number;
  employerFica: number;
  fed: number;
  state: number;
  wages: number;
  /** Everything that goes to the IRS. */
  irs: number;
}

/** The year so far, or as it stood at the end of a given day. Null for a year the app has no figures for. */
export function householdYear(book: Book, year: number, through = `${year}-12-31`): HouseholdYear | null {
  const rules = taxYear(year);
  if (!rules) return null;
  const checks = book.checks.filter((c) => yearOf(c.paidOn) === year && c.paidOn <= through);
  const earlier = book.earlier.filter((e) => e.year === year).map((e) => earlierBy(e, through));
  const people = book.people
    .map((p) => personYear(p, checks.filter((c) => c.personId === p.id), earlier.filter((e) => e.personId === p.id), rules))
    .filter((p) => p.wages > 0);
  const best = (b: Book, y: number) => Math.max(...quarterWages(b, y));
  const bestQuarter = best({ ...book, checks, earlier }, year);
  const last = best(book, year - 1) >= FUTA_QUARTER_TEST || book.priorFutaYear === year - 1;
  const futaMet = bestQuarter >= FUTA_QUARTER_TEST || last;
  const sum = (f: (p: PersonYear) => number) => people.reduce((a, p) => a + f(p), 0);
  const futaWages = futaMet ? sum((p) => p.futaWages) : 0;
  const futa = of100k(futaWages, book.fullCredit ? FUTA_NET_PER_100K : FUTA_FULL_PER_100K);
  const fica = sum((p) => (p.counting ? p.ssDue + p.medicareDue : 0));
  const fed = sum((p) => p.fed);
  return { year, rules, people, futaMet, futaFromLastYear: last && bestQuarter < FUTA_QUARTER_TEST, bestQuarter, futaWages, futa, employeeFica: fica, employerFica: fica, fed, state: sum((p) => p.state), wages: sum((p) => p.wages), irs: 2 * fica + fed + futa };
}

// ------------------------------------------------------------- one paycheck

export interface Draft {
  id?: string;
  personId: string;
  paidOn: string;
  createdAt: string;
  gross: number;
  fed: number;
  state: number;
  familyPays: boolean;
  coverage: Coverage;
  /** Take (or give back) what earlier checks missed. */
  catchUp: boolean;
}

export interface Withholding {
  ss: number;
  medicare: number;
  /** In the two figures above. Negative: given back. */
  catchUp: number;
  /** What earlier checks missed, whether or not it is being taken now. */
  missed: number;
  net: number;
  /** This check is the one that passes the year's limit. */
  crosses: boolean;
  /** Under the limit and not expected to pass it, so nothing is taken. */
  waiting: boolean;
  problem: string | null;
}

/**
 * Whether a difference left by earlier checks is settled without being asked.
 * Small ones and money owed back are. Anything over a tenth of the check waits
 * for a yes: crossing the limit late could otherwise empty a whole paycheck.
 */
export const settlesItself = (missed: number, gross: number): boolean => missed <= gross / 10;

/** What to take out of one check, given every check before it. */
export function withhold(book: Book, d: Draft): Withholding {
  const none = { ss: 0, medicare: 0, catchUp: 0, missed: 0, crosses: false, waiting: false };
  const year = yearOf(d.paidOn);
  const rules = taxYear(year);
  const person = book.people.find((p) => p.id === d.personId);
  if (!rules || !person) return { ...none, net: 0, problem: 'The app has no tax figures for that year.' };
  const asPaid = { ...d, id: d.id ?? '', ss: 0, medicare: 0, premium: 0 };
  const mine = book.checks.filter((c) => c.personId === d.personId && yearOf(c.paidOn) === year && c.id !== d.id && byDay(c, asPaid) < 0);
  const earlier = book.earlier.filter((e) => e.personId === d.personId && e.year === year);
  const before = personYear(person, mine, earlier, rules);
  const after = personYear(person, [...mine, asPaid], earlier, rules);
  const crosses = after.crossed && !before.crossed;
  const spare = d.gross - d.fed - d.state;
  const tooMuch = spare < 0 ? 'The income tax you take out is more than the pay.' : null;
  if (after.countedWages === before.countedWages) return { ...none, net: spare, problem: tooMuch };
  if (d.familyPays || (!after.crossed && !person.expects)) return { ...none, crosses, waiting: !after.crossed && !person.expects, net: spare, problem: tooMuch };
  let ss = after.ssDue - before.ssDue;
  let medicare = after.medicareDue - before.medicareDue;
  const short = before.ssShort + before.medicareShort;
  const missed = Math.abs(short) >= CLOSE ? short : 0;
  let catchUp = 0;
  if (missed !== 0 && d.catchUp) {
    // Never more than is left of this check; the rest waits for the next one.
    const room = Math.max(0, spare - ss - medicare);
    const a = Math.min(before.ssShort, room);
    const b = Math.min(before.medicareShort, room - Math.max(0, a));
    ss += a;
    medicare += b;
    catchUp = a + b;
  }
  const net = spare - ss - medicare;
  return { ss, medicare, catchUp, missed, crosses, waiting: false, net, problem: net < 0 ? 'What you take out is more than the pay.' : null };
}

/**
 * A saved check, opened again. What it took is history, so it stays until
 * something that sets it is changed: the day, the pay, the income tax, who
 * covers it or the catch-up. Settings changed since then are for the next check.
 */
export function withholdAgain(book: Book, d: Draft, saved: Pick<Paid, 'paidOn' | 'gross' | 'fed' | 'state' | 'familyPays' | 'coverage' | 'ss' | 'medicare'> & { catchUp: number }): Withholding {
  const w = withhold(book, d);
  const changed = (['paidOn', 'gross', 'fed', 'state', 'familyPays', 'coverage'] as const).some((k) => d[k] !== saved[k]) || d.catchUp !== (saved.catchUp !== 0);
  if (changed || !taxYear(yearOf(d.paidOn))) return w;
  const { ss, medicare, catchUp } = saved;
  return { ...w, ss, medicare, catchUp, waiting: w.waiting && ss + medicare === 0, net: d.gross - d.fed - d.state - ss - medicare, problem: null };
}

export interface SetAside {
  /** Withheld from them for the IRS on this check. */
  fromPay: number;
  employer: number;
  /** Their share, when the family covers it. */
  covered: number;
  futa: number;
  irs: number;
}

/** What this one check adds to the IRS bill. The check must be in the book. */
export function setAside(book: Book, id: string): SetAside {
  const zero = { fromPay: 0, employer: 0, covered: 0, futa: 0, irs: 0 };
  const c = book.checks.find((x) => x.id === id);
  if (!c) return zero;
  const upTo = book.checks.filter((x) => byDay(x, c) <= 0);
  const year = yearOf(c.paidOn);
  const a = householdYear({ ...book, checks: upTo }, year);
  const b = householdYear({ ...book, checks: upTo.filter((x) => x.id !== id) }, year);
  if (!a || !b) return zero;
  const employer = a.employerFica - b.employerFica;
  const fromPay = c.ss + c.medicare + c.fed;
  const irs = a.irs - b.irs;
  const futa = a.futa - b.futa;
  return { fromPay, employer, futa, irs, covered: irs - fromPay - employer - futa };
}
