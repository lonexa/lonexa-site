// The app's src/domain/engine.ts with type annotations stripped by
// scripts/daycare-dollars-fsa-vs-credit.mjs. Do not edit.
/**
 * The arithmetic. Pure TypeScript: no React, no database, no clock (today is
 * always passed in), so `node --test` covers all of it.
 *
 * The one idea the administrator apps never show: a dependent care FSA pays
 * back only what has already come out of your paychecks. Elect $3,000, pay
 * $1,800 of care by December, and if only $1,385 has been deducted so far,
 * $1,385 is what can come back now. The rest waits for paychecks. That gap is
 * `waitingOnPaychecksCents`.
 */

import { addDays, addMonths, daysBetween, parts, yearOf } from './dates.js';
import { clamp0, sum } from './money.js';
import {
  CHILD_AGE_LIMIT,
  CREDIT_CAP_ONE_CENTS,
  CREDIT_CAP_TWO_CENTS,
  FSA_LIMIT_CENTS,
  FSA_LIMIT_FIRST_YEAR,
  FSA_LIMIT_MFS_CENTS,
  FSA_LIMIT_OLD_CENTS,
  FSA_LIMIT_OLD_MFS_CENTS,
  RATE,
} from './rules.js';

// ------------------------------------------------------------------ types
























































// ------------------------------------------------------------ providers

export const KIND_INFO                                                                                  = {
  center: { label: 'Daycare center', qualifies: true, why: 'Care so you can work counts.' },
  family: { label: 'Home daycare', qualifies: true, why: 'Care so you can work counts.' },
  nanny: { label: 'Nanny or sitter', qualifies: true, why: 'Counts while you work. Not for a night out.' },
  before_after: { label: 'Before/after school', qualifies: true, why: 'Before- and after-school care counts, even at the school.' },
  day_camp: { label: 'Day camp', qualifies: true, why: 'Day camps count, even sports or STEM camps.' },
  preschool: { label: 'Preschool', qualifies: true, why: 'Below kindergarten counts.' },
  overnight_camp: { label: 'Overnight camp', qualifies: false, why: 'Overnight camps never count.' },
  k12_tuition: { label: 'School tuition', qualifies: false, why: 'Kindergarten and school tuition never count.' },
  other: { label: 'Other', qualifies: null, why: 'You decide. It counts if it is care so you can work.' },
};

export function providerQualifies(p               )          {
  const fixed = KIND_INFO[p.kind].qualifies;
  return fixed ?? p.qualifies === true;
}

// ------------------------------------------------------------- children

/** The day a child turns 13, or null without a birth date. Feb 29 birthdays turn 13 on Mar 1 in a common year. */
export function thirteenthBirthday(birthDateISO               )                {
  if (!birthDateISO) return null;
  const [y, m, d] = parts(birthDateISO);
  const target = new Date(Date.UTC(y + CHILD_AGE_LIMIT, m - 1, d, 12));
  return target.toISOString().slice(0, 10);
}

// ---------------------------------------------------------- eligibility












/** Last day care can happen and still count against this plan. */
export function incurDeadline(plan                                           )         {
  return plan.graceEndISO && plan.graceEndISO > plan.endISO ? plan.graceEndISO : plan.endISO;
}

export function eligibility(
  pay                                                 ,
  plan                                                        ,
  provider                           ,
  child                        ,
  todayISO        ,
)              {
  const provided = pay.careToISO <= todayISO;
  const no = (why            )              => ({ eligible: false, why, provided, partlyTooOld: false });
  if (pay.careToISO < pay.careFromISO) return no('bad-dates');
  if (!provider || !providerQualifies(provider)) return no('provider');
  const thirteen = thirteenthBirthday(child?.birthDateISO ?? null);
  if (thirteen && pay.careFromISO >= thirteen) return no('too-old');
  if (pay.careFromISO < plan.startISO) return no('before-plan');
  if (pay.careFromISO > incurDeadline(plan)) return no('after-plan');
  return { eligible: true, why: null, provided, partlyTooOld: !!thirteen && pay.careToISO >= thirteen };
}

export const INELIGIBLE_TEXT                             = {
  provider: 'This kind of care does not count.',
  'too-old': 'Care after the 13th birthday does not count.',
  'before-plan': 'The care started before this plan year began.',
  'after-plan': 'The care is after the last day this plan covers.',
  'bad-dates': 'The care ends before it starts.',
};

/**
 * The part of a payment that counts. A period that runs past the 13th
 * birthday counts only for the days before it, pro rata by day.
 */
export function countableCents(pay              , child                        )         {
  const thirteen = thirteenthBirthday(child?.birthDateISO ?? null);
  if (!thirteen || pay.careToISO < thirteen) return pay.amountCents;
  if (pay.careFromISO >= thirteen) return 0;
  const total = daysBetween(pay.careFromISO, pay.careToISO) + 1;
  const before = daysBetween(pay.careFromISO, thirteen);
  return Math.round((pay.amountCents * before) / total);
}

// ------------------------------------------------------------ paychecks

/** Paydays from the first check through `untilISO`, never past the plan's end. */
export function paydays(first        , freq              , untilISO        , planEndISO        )           {
  const stop = untilISO < planEndISO ? untilISO : planEndISO;
  const out           = [];
  if (first > stop) return out;
  if (freq === 'weekly' || freq === 'biweekly') {
    const step = freq === 'weekly' ? 7 : 14;
    for (let d = first; d <= stop; d = addDays(d, step)) out.push(d);
    return out;
  }
  if (freq === 'monthly') {
    for (let i = 0; ; i++) {
      const d = addMonths(first, i);
      if (d > stop) break;
      out.push(d);
    }
    return out;
  }
  // Semimonthly: the first check's day and the day 15 days later, every month
  // (the 1st and 16th, the 15th and the 30th, clamped to month end).
  const second = addDays(first, 15);
  for (let i = 0; ; i++) {
    const a = addMonths(first, i);
    if (a > stop) break;
    out.push(a);
    const b = addMonths(second, i);
    if (b <= stop && b > a) out.push(b);
  }
  return out;
}

/** How much has come out of paychecks into the FSA by today. Never more than the election. */
export function deductedSoFar(plan           , todayISO        )                                                        {
  if (plan.deductedOverrideCents != null) {
    return { cents: Math.min(plan.deductedOverrideCents, plan.electionCents), checks: 0, estimated: false };
  }
  if (!plan.perCheckCents || !plan.payFrequency || !plan.firstCheckISO) {
    // No paycheck details: assume the election comes in evenly by day across the plan year.
    if (todayISO < plan.startISO) return { cents: 0, checks: 0, estimated: true };
    const span = daysBetween(plan.startISO, plan.endISO) + 1;
    const done = Math.min(span, daysBetween(plan.startISO, todayISO) + 1);
    return { cents: Math.round((plan.electionCents * done) / span), checks: 0, estimated: true };
  }
  const n = paydays(plan.firstCheckISO, plan.payFrequency, todayISO, plan.endISO).length;
  return { cents: Math.min(plan.electionCents, n * plan.perCheckCents), checks: n, estimated: true };
}

/** What the per-check deduction adds up to over the plan, to check it against the election. */
export function plannedDeductions(plan           )                {
  if (!plan.perCheckCents || !plan.payFrequency || !plan.firstCheckISO) return null;
  return paydays(plan.firstCheckISO, plan.payFrequency, plan.endISO, plan.endISO).length * plan.perCheckCents;
}

// -------------------------------------------------------------- summary



































export function planSummary(
  plan           ,
  payments                ,
  providers                 ,
  children              ,
  todayISO        ,
)              {
  const providerById = new Map(providers.map((p) => [p.id, p]));
  const childById = new Map(children.map((c) => [c.id, c]));
  const deducted = deductedSoFar(plan, todayISO);

  const notClaimedIds           = [];
  const noReceiptIds           = [];
  const ineligibleIds           = [];
  const futureCareIds           = [];
  const deniedIds           = [];
  const partlyTooOldIds           = [];

  let eligiblePaid = 0;
  let provided = 0;
  let reimbursed = 0;
  let pending = 0;
  let unclaimedRaw = 0;
  let paidBeforeToday = 0;

  // Oldest care first, so caps apply in the order the money was spent.
  const ordered = [...payments].sort((a, b) => a.careFromISO.localeCompare(b.careFromISO));
  for (const p of ordered) {
    const child = childById.get(p.childId);
    const e = eligibility(p, plan, providerById.get(p.providerId), child, todayISO);
    reimbursed += p.claim === 'reimbursed' ? p.reimbursedCents : 0;
    if (!e.eligible) {
      ineligibleIds.push(p.id);
      continue;
    }
    if (e.partlyTooOld) partlyTooOldIds.push(p.id);
    const counts = countableCents(p, child);
    eligiblePaid += counts;
    if (p.careFromISO <= todayISO) paidBeforeToday += counts;
    if (!p.hasReceipt) noReceiptIds.push(p.id);
    if (!e.provided) {
      futureCareIds.push(p.id);
      continue;
    }
    provided += counts;
    if (p.claim === 'none') {
      notClaimedIds.push(p.id);
      unclaimedRaw += counts;
    } else if (p.claim === 'claimed') {
      pending += counts;
    } else if (p.claim === 'denied') {
      deniedIds.push(p.id);
    }
  }

  const election = plan.electionCents;
  const counted = Math.min(eligiblePaid, election);
  const providedCounted = Math.min(provided, election);
  reimbursed = Math.min(reimbursed, election);
  const pendingCapped = Math.min(pending, clamp0(providedCounted - reimbursed));
  const unclaimed = Math.min(unclaimedRaw, clamp0(providedCounted - reimbursed - pendingCapped));

  const balance = clamp0(deducted.cents - reimbursed);
  const owed = clamp0(providedCounted - reimbursed);
  const claimableNow = Math.min(balance, owed);

  const deadline = incurDeadline(plan);
  const notYetSpent = clamp0(election - counted);

  // Pace: eligible care that has started so far, per day of the plan elapsed,
  // carried forward to the incur deadline. Rough on purpose; summer camps
  // make any pace lumpy, and the screen says so.
  let atRisk = 0;
  if (todayISO >= plan.startISO && todayISO < deadline && notYetSpent > 0) {
    const elapsed = daysBetween(plan.startISO, todayISO) + 1;
    const remaining = daysBetween(todayISO, deadline);
    const future = sum(ordered.filter((p) => p.careFromISO > todayISO && !ineligibleIds.includes(p.id)).map((p) => countableCents(p, childById.get(p.childId))));
    const projected = paidBeforeToday + future + Math.round((paidBeforeToday / elapsed) * remaining);
    atRisk = clamp0(election - projected);
    // A pace is a guess. A shortfall under $100 or 3% of the election is
    // noise from where month boundaries fall, not money about to be lost.
    if (atRisk < Math.max(10_000, Math.round(election * 0.03))) atRisk = 0;
  } else if (todayISO >= deadline) {
    atRisk = notYetSpent;
  }

  return {
    electionCents: election,
    deductedCents: deducted.cents,
    deductedEstimated: deducted.estimated,
    eligiblePaidCents: eligiblePaid,
    countedCents: counted,
    providedCountedCents: providedCounted,
    reimbursedCents: reimbursed,
    pendingCents: pendingCapped,
    unclaimedCents: unclaimed,
    claimableNowCents: claimableNow,
    waitingOnPaychecksCents: clamp0(owed - claimableNow),
    notYetSpentCents: notYetSpent,
    atRiskCents: atRisk,
    incurDeadlineISO: deadline,
    daysToIncurDeadline: daysBetween(todayISO, deadline),
    daysToClaimDeadline: daysBetween(todayISO, plan.claimDeadlineISO),
    notClaimedIds,
    noReceiptIds,
    ineligibleIds,
    futureCareIds,
    deniedIds,
    partlyTooOldIds,
  };
}

/** The plan year a care date belongs to: the earliest plan whose window (with grace) covers it. */
export function planFor                                                                                        (
  plans     ,
  careFromISO        ,
)           {
  const covering = plans
    .filter((p) => careFromISO >= p.startISO && careFromISO <= incurDeadline(p))
    .sort((a, b) => a.startISO.localeCompare(b.startISO));
  return covering[0] ?? null;
}

// ---------------------------------------------------------------- taxes

export function fsaLimitCents(taxYear        , filing        )         {
  const mfs = filing === 'mfs';
  if (taxYear >= FSA_LIMIT_FIRST_YEAR) return mfs ? FSA_LIMIT_MFS_CENTS : FSA_LIMIT_CENTS;
  return mfs ? FSA_LIMIT_OLD_MFS_CENTS : FSA_LIMIT_OLD_CENTS;
}

/**
 * 26 U.S.C. §21(a)(2) for tax years after 2025, in whole percentage points.
 * "Fraction thereof" means any part of a step counts as a whole step.
 */
export function creditRate(agiDollars        , filing        )         {
  const over1 = Math.max(0, agiDollars - RATE.firstThreshold);
  let rate = Math.max(RATE.middle, RATE.top - Math.ceil(over1 / RATE.firstStep));
  const joint = filing === 'mfj';
  const threshold = joint ? RATE.secondThreshold.joint : RATE.secondThreshold.other;
  const step = joint ? RATE.secondStep.joint : RATE.secondStep.other;
  const over2 = Math.max(0, agiDollars - threshold);
  rate = Math.max(RATE.floor, rate - Math.ceil(over2 / step));
  return rate;
}































export function creditEstimate(i             )                 {
  const limit = fsaLimitCents(i.taxYear, i.filing);
  const excess = clamp0(i.fsaCents - limit);
  const excluded = Math.min(i.fsaCents, limit);
  const cap = i.qualifyingChildren >= 2 ? CREDIT_CAP_TWO_CENTS : i.qualifyingChildren === 1 ? CREDIT_CAP_ONE_CENTS : 0;
  const room = clamp0(cap - excluded);
  let creditable = Math.min(room, clamp0(i.expensesCents - excluded));
  if (i.lowerEarnedCents != null) creditable = Math.min(creditable, i.lowerEarnedCents);
  const mfsBlocked = i.filing === 'mfs';
  const ratePct = i.agiCents != null ? creditRate(Math.floor(i.agiCents / 100), i.filing) : null;
  const creditCents = mfsBlocked ? 0 : ratePct != null ? Math.round((creditable * ratePct) / 100) : null;
  return {
    fsaLimitCents: limit,
    fsaExcessCents: excess,
    fsaExcludedCents: excluded,
    capCents: cap,
    roomCents: room,
    creditableCents: mfsBlocked ? 0 : creditable,
    ratePct,
    creditCents,
    mfsBlocked,
  };
}

/** Care per provider in one tax year: the Form 2441 Part I lines. Uses where care started, the way the ledger dates it. */
export function providerTotals(payments                , taxYear        )                      {
  const out = new Map                ();
  for (const p of payments) {
    if (yearOf(p.careFromISO) !== taxYear) continue;
    out.set(p.providerId, (out.get(p.providerId) ?? 0) + p.amountCents);
  }
  return out;
}

/** Children with care that counts in a tax year. */
export function qualifyingChildCount(
  payments                ,
  providers                 ,
  children              ,
  taxYear        ,
)         {
  const providerById = new Map(providers.map((p) => [p.id, p]));
  const childById = new Map(children.map((c) => [c.id, c]));
  const ids = new Set        ();
  for (const p of payments) {
    if (yearOf(p.careFromISO) !== taxYear) continue;
    const prov = providerById.get(p.providerId);
    if (!prov || !providerQualifies(prov)) continue;
    if (countableCents(p, childById.get(p.childId)) <= 0) continue;
    ids.add(p.childId);
  }
  return ids.size;
}

/** Countable care in a tax year (qualifying providers, under 13). */
export function taxYearExpenses(
  payments                ,
  providers                 ,
  children              ,
  taxYear        ,
)         {
  const providerById = new Map(providers.map((p) => [p.id, p]));
  const childById = new Map(children.map((c) => [c.id, c]));
  return sum(
    payments
      .filter((p) => yearOf(p.careFromISO) === taxYear)
      .filter((p) => {
        const prov = providerById.get(p.providerId);
        return !!prov && providerQualifies(prov);
      })
      .map((p) => countableCents(p, childById.get(p.childId))),
  );
}

/** "12-3456789" -> "••-•••6789"; an SSN-shaped "123-45-6789" -> "•••-••-6789". */
export function maskTaxId(raw        )         {
  const digits = raw.replace(/\D/g, '');
  if (digits.length < 4) return raw ? '•'.repeat(raw.length) : '';
  const last4 = digits.slice(-4);
  if (/^\d{3}-\d{2}-\d{4}$/.test(raw.trim())) return `•••-••-${last4}`;
  return `••-•••${last4}`;
}
