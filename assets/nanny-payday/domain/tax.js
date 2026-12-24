// The app's src/domain/tax.ts with type annotations stripped by
// scripts/nanny-payday-calculator.mjs. Do not edit.
/**
 * The household's year. Pure, and the only place tax is worked out.
 *
 * A check stores what was really taken out on the day. This file compares that
 * with what the year turned out to owe, so a late start, an edited check or
 * taxes the family chose to cover all land in the right box.
 */
import { FUTA_FULL_PER_100K, FUTA_NET_PER_100K, FUTA_QUARTER_TEST, FUTA_WAGE_CAP, MEDICARE_PER_100K, SS_PER_100K, taxYear,              } from './rules.js';

/** Who counts: 'all' taxes, 'under18' (FUTA only), or close 'family' (neither). */


























/** Pay from this year that happened before the app. */



























export const of100k = (cents        , rate        ) => Math.round((cents * rate) / 100_000);
export const yearOf = (iso        ) => Number(iso.slice(0, 4));
export const quarterOf = (iso        ) => Math.floor((Number(iso.slice(5, 7)) - 1) / 3);
const QUARTER_END = ['03-31', '06-30', '09-30', '12-31'];
/** Less than this is rounding in figures typed from elsewhere, not a missed tax. */
const CLOSE = 100;



























const byDay = (a      , b      ) => a.paidOn.localeCompare(b.paidOn) || a.createdAt.localeCompare(b.createdAt);

/** What of an `Earlier` row had been paid by a day: whole quarters, with the taxes shared out by wages. */
function earlierBy(e         , through        )          {
  const q = [e.q1, e.q2, e.q3, e.q4];
  const all = q.reduce((a, b) => a + b, 0);
  // Only quarter totals are known, so a quarter counts once its first month is over.
  const in_ = q.map((v, i) => (through >= `${e.year}-${String(i * 3 + 1).padStart(2, '0')}-31` || through >= `${e.year}-${QUARTER_END[i]}` ? v : 0))                                    ;
  const got = in_.reduce((a, b) => a + b, 0);
  const part = (v        ) => (all === 0 ? 0 : Math.round((v * got) / all));
  return { ...e, q1: in_[0], q2: in_[1], q3: in_[2], q4: in_[3], premium: part(e.premium), ss: part(e.ss), medicare: part(e.medicare), fed: part(e.fed), state: part(e.state) };
}

export function personYear(person        , checks        , earlier           , rules         )             {
  const rows = [
    ...earlier.map((e) => ({ gross: e.q1 + e.q2 + e.q3 + e.q4, ss: e.ss, medicare: e.medicare, fed: e.fed, state: e.state, premium: e.premium, familyPays: e.familyPays, coverage: e.coverage, typed: true })),
    ...[...checks].sort(byDay).map((c) => ({ ...c, typed: false })),
  ];
  // Under 18 at any time in the year takes the whole year out of social security and Medicare.
  const minor = rows.some((r) => r.coverage === 'under18');
  const out             = { person, checks: checks.length, wages: 0, countedWages: 0, crossed: false, counting: false, ssWages: 0, ssDue: 0, medicareDue: 0, ssTaken: 0, medicareTaken: 0, ssShort: 0, medicareShort: 0, futaWages: 0, fed: 0, state: 0, premium: 0 };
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
export function quarterWages(book      , year        )                                   {
  const q                                   = [0, 0, 0, 0];
  for (const c of book.checks) if (yearOf(c.paidOn) === year && c.coverage !== 'family') q[quarterOf(c.paidOn)                 ] += c.gross;
  for (const e of book.earlier) if (e.year === year && e.coverage !== 'family') [e.q1, e.q2, e.q3, e.q4].forEach((v, i) => (q[i                 ] += v));
  return q;
}





















/** The year so far, or as it stood at the end of a given day. Null for a year the app has no figures for. */
export function householdYear(book      , year        , through = `${year}-12-31`)                       {
  const rules = taxYear(year);
  if (!rules) return null;
  const checks = book.checks.filter((c) => yearOf(c.paidOn) === year && c.paidOn <= through);
  const earlier = book.earlier.filter((e) => e.year === year).map((e) => earlierBy(e, through));
  const people = book.people
    .map((p) => personYear(p, checks.filter((c) => c.personId === p.id), earlier.filter((e) => e.personId === p.id), rules))
    .filter((p) => p.wages > 0);
  const best = (b      , y        ) => Math.max(...quarterWages(b, y));
  const bestQuarter = best({ ...book, checks, earlier }, year);
  const last = best(book, year - 1) >= FUTA_QUARTER_TEST || book.priorFutaYear === year - 1;
  const futaMet = bestQuarter >= FUTA_QUARTER_TEST || last;
  const sum = (f                           ) => people.reduce((a, p) => a + f(p), 0);
  const futaWages = futaMet ? sum((p) => p.futaWages) : 0;
  const futa = of100k(futaWages, book.fullCredit ? FUTA_NET_PER_100K : FUTA_FULL_PER_100K);
  const fica = sum((p) => (p.counting ? p.ssDue + p.medicareDue : 0));
  const fed = sum((p) => p.fed);
  return { year, rules, people, futaMet, futaFromLastYear: last && bestQuarter < FUTA_QUARTER_TEST, bestQuarter, futaWages, futa, employeeFica: fica, employerFica: fica, fed, state: sum((p) => p.state), wages: sum((p) => p.wages), irs: 2 * fica + fed + futa };
}

// ------------------------------------------------------------- one paycheck






























/**
 * Whether a difference left by earlier checks is settled without being asked.
 * Small ones and money owed back are. Anything over a tenth of the check waits
 * for a yes: crossing the limit late could otherwise empty a whole paycheck.
 */
export const settlesItself = (missed        , gross        )          => missed <= gross / 10;

/** What to take out of one check, given every check before it. */
export function withhold(book      , d       )              {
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
export function withholdAgain(book      , d       , saved                                                                                                                        )              {
  const w = withhold(book, d);
  const changed = (['paidOn', 'gross', 'fed', 'state', 'familyPays', 'coverage']         ).some((k) => d[k] !== saved[k]) || d.catchUp !== (saved.catchUp !== 0);
  if (changed || !taxYear(yearOf(d.paidOn))) return w;
  const { ss, medicare, catchUp } = saved;
  return { ...w, ss, medicare, catchUp, waiting: w.waiting && ss + medicare === 0, net: d.gross - d.fed - d.state - ss - medicare, problem: null };
}











/** What this one check adds to the IRS bill. The check must be in the book. */
export function setAside(book      , id        )           {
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
