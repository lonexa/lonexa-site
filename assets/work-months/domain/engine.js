// The app's src/domain/engine.ts with type annotations stripped by
// scripts/work-months-counter.mjs. Do not edit.
/**
 * The work-rules engine. Pure TypeScript: no React, no React Native, no
 * database. Everything a screen shows about a month comes from here, and
 * every result carries ESTIMATE_NOTE because SSA, not this app, decides.
 *
 * Two clocks run side by side:
 *
 * - SSDI looks at the month the money was EARNED. SSA presumes that is the
 *   month it was paid unless the pay stub shows another pay period (POMS DI
 *   10505.005), so a paycheck's `earnedMonth` defaults to its paid month.
 * - SSI looks at the month the money was PAID, and that income changes the
 *   check two months later (POMS SI 02005.001).
 *
 * Money is integer cents throughout.
 */

import {
  EPE_MONTHS,
  GRACE_MONTHS,
  rulesFor,
  SSI_BUDGET_LAG_MONTHS,
  TWP_MONTHS,
  TWP_SELF_EMPLOYED_HOURS,
  TWP_WINDOW_MONTHS,
                 
} from './rules.js';

export const ESTIMATE_NOTE = 'Estimate, SSA decides.';

/** "YYYY-MM" */
                           
                                               
                                                       

                           
             
                                                     
                 
                                                                                        
                            
                   
                     
                                                                        
                                   
 

                            
               
                      
                      
 

/** What an SSA letter says about one month: it was, or was not, a trial work month. */
                           
               
                      
 

                          
                     
                 
                                                                                      
                             
                                                                                
                   
                                                                                     
                             
 

// ------------------------------------------------------------------ dates

export function localToday(d       = new Date())         {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function monthOf(date        )        {
  return date.slice(0, 7);
}

export function isMonth(s        )          {
  return /^\d{4}-(0[1-9]|1[0-2])$/.test(s);
}

export function isDate(s        )          {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const [y, m, d] = s.split('-').map(Number)                            ;
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

export function monthIndex(m       )         {
  const [y, mm] = m.split('-').map(Number)                    ;
  return y * 12 + (mm - 1);
}

export function fromIndex(i        )        {
  const y = Math.floor(i / 12);
  const mm = (i % 12) + 1;
  return `${y}-${String(mm).padStart(2, '0')}`;
}

export function shiftMonth(m       , n        )        {
  return fromIndex(monthIndex(m) + n);
}

export function yearOf(m       )         {
  return Number(m.slice(0, 4));
}

/** Inclusive list from `a` to `b`. Empty when b is before a. */
export function monthRange(a       , b       )          {
  const out          = [];
  for (let i = monthIndex(a); i <= monthIndex(b); i += 1) out.push(fromIndex(i));
  return out;
}

const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

/** "March 2027" */
export function monthLabel(m       )         {
  return `${MONTH_NAMES[Number(m.slice(5, 7)) - 1]} ${m.slice(0, 4)}`;
}

/** "Mar" */
export function monthShort(m       )         {
  return MONTH_NAMES[Number(m.slice(5, 7)) - 1] .slice(0, 3);
}

// ------------------------------------------------------------------ money

/**
 * "$1,270" or "$1,270.50".
 *
 * The commas are added by hand on purpose. On Android `toLocaleString()` builds a
 * new Java number formatter every time, and one timeline formats about a thousand
 * amounts: that was 58% of the app's CPU in the half minute after a 450-paycheck
 * restore.
 */
export function money(cents        )         {
  const neg = cents < 0;
  const abs = Math.abs(Math.round(cents));
  const dollars = String(Math.floor(abs / 100)).replace(/\B(?=(\d{3})+$)/g, ',');
  const rest = abs % 100;
  return `${neg ? '−' : ''}$${dollars}${rest ? `.${String(rest).padStart(2, '0')}` : ''}`;
}

/** "$1.3k", "$640", "–" for zero; for the grid's small cells. */
export function moneyShort(cents        )         {
  if (cents <= 0) return '–';
  const d = cents / 100;
  if (d >= 1000) return `$${(Math.round(d / 100) / 10).toFixed(1).replace(/\.0$/, '')}k`;
  return `$${Math.round(d)}`;
}

/** "1,234.56" or "$1234" to cents; null when it isn't a non-negative amount. */
export function parseMoney(s        )                {
  const t = s.replace(/[$,\s]/g, '');
  if (!/^\d+(\.\d{0,2})?$/.test(t)) return null;
  const [whole, frac = ''] = t.split('.')                     ;
  return Number(whole) * 100 + Number((frac + '00').slice(0, 2));
}

// ------------------------------------------------------------- SSDI month

                                 
               
                     
                            
                    
                       
 

/** Paychecks grouped by the month they were earned, with that month's SGA deductions. */
export function ssdiInputs(paychecks                     , deductions                      )                             {
  const out = new Map                       ();
  const get = (m       ) => {
    let v = out.get(m);
    if (!v) {
      v = { month: m, grossCents: 0, selfEmployedHours: 0, irweCents: 0, subsidyCents: 0 };
      out.set(m, v);
    }
    return v;
  };
  for (const p of paychecks) {
    const v = get(p.earnedMonth ?? monthOf(p.paidOn));
    v.grossCents += p.grossCents;
    v.selfEmployedHours += p.selfEmployedHours ?? 0;
  }
  for (const d of deductions) {
    if (d.kind === 'irwe') get(d.month).irweCents += d.amountCents;
    if (d.kind === 'subsidy') get(d.month).subsidyCents += d.amountCents;
  }
  return out;
}

                             
                   
                   
                                                                       
                      
                                
                                                       
                            
                        
                   
 

/**
 * One month on its own: is it a trial work month by the numbers, and is it
 * over SGA? Trial work uses GROSS pay (deductions never reduce it); SGA uses
 * gross less impairment-related work expenses and any employer subsidy.
 */
export function classifyMonth(input                , blind         )             {
  const { rules, stand_in } = rulesFor(yearOf(input.month));
  const byPay = input.grossCents > rules.twpCents;
  const byHours = input.selfEmployedHours > TWP_SELF_EMPLOYED_HOURS;
  const sgaLimitCents = blind ? rules.sgaBlindCents : rules.sgaCents;
  const sgaCountableCents = Math.max(0, input.grossCents - input.irweCents - input.subsidyCents);
  return {
    rules,
    standIn: stand_in,
    twpService: byPay || byHours,
    twpBy: byPay ? 'pay' : byHours ? 'hours' : null,
    sgaCountableCents,
    sgaLimitCents,
    overSga: sgaCountableCents > sgaLimitCents,
  };
}

// --------------------------------------------------------------- timeline

                   
                                                  
                                       
                              
                                                       
                                                              
                                                                              
                                                                       
             // benefits would have ended

export const PHASE_LABEL                        = {
  none: 'SSI only',
  before: 'Before benefits',
  twp: 'Trial work period',
  epe: 'Extended period of eligibility',
  grace: 'Grace period',
  suspended: 'Check stopped (over SGA)',
  extended: 'After the 36 months',
  ended: 'Benefits ended',
};

                                                  
               
                     
                    
                       
               
                                                                           
                            
                                                                        
                      
                                                                 
                           
                                                                
                           
                             
                   
                  
                                 
 

                           
                         
                                    
                                                          
                     
                                                                                          
                  
                       
                         
                                                          
                       
                          
                         
                      
                        
                                                                                                        
                                                        
                                 
 

                               
                                 
                                   
                                 
                   
                                                
                 
 

/**
 * Walk month by month from the earliest relevant month to `through` (or the
 * last month with pay, if later) and apply the SSDI work rules in order:
 * 9 trial work months inside any 60 → the extended period of eligibility
 * (36 months) → the first month over SGA starts a 3-month grace period →
 * later months over SGA lose that month's check until the 36 months end →
 * after that, a month over SGA ends benefits.
 */
export function buildTimeline(args              )           {
  const { profile } = args;
  const inputs = ssdiInputs(args.paychecks, args.deductions);
  const overrides = new Map(args.overrides.map((o) => [o.month, o.twpCounted]));
  const ssdi = profile.programs !== 'ssi';

  const dataMonths = [...inputs.keys(), ...overrides.keys()].sort();
  let start = shiftMonth(args.through, -(TWP_WINDOW_MONTHS - 1));
  if (dataMonths[0] && dataMonths[0] < start) start = dataMonths[0];
  if (profile.benefitStart && profile.benefitStart < start) start = profile.benefitStart;
  let end = args.through;
  const lastData = dataMonths[dataMonths.length - 1];
  if (lastData && lastData > end) end = lastData;

  const months                 = [];
  const twpMonths          = [];
  let twpEnd               = null;
  let epeEnd               = null;
  let cessation               = null;
  let graceEnd               = null;
  let ended               = null;
  /** Cessation after the 36 months: benefits end when the grace period does. */
  let endsAfterGrace = false;

  for (const m of monthRange(start, end)) {
    const input = inputs.get(m) ?? { month: m, grossCents: 0, selfEmployedHours: 0, irweCents: 0, subsidyCents: 0 };
    const cls = classifyMonth(input, profile.blind);
    const override = overrides.has(m) ? overrides.get(m)  : null;
    const v               = {
      ...cls,
      month: m,
      grossCents: input.grossCents,
      irweCents: input.irweCents,
      subsidyCents: input.subsidyCents,
      phase: 'none',
      checkPaid: null,
      twpCounted: false,
      twpNumber: null,
      override,
      graceNumber: null,
      headline: '',
      lines: [],
      estimate: ESTIMATE_NOTE,
    };

    if (!ssdi) {
      v.phase = 'none';
    } else if (profile.benefitStart && m < profile.benefitStart) {
      v.phase = 'before';
    } else if (twpEnd === null) {
      v.phase = 'twp';
      v.checkPaid = true;
      v.twpCounted = override ?? cls.twpService;
      if (v.twpCounted) {
        twpMonths.push(m);
        const from = shiftMonth(m, -(TWP_WINDOW_MONTHS - 1));
        v.twpNumber = twpMonths.filter((t) => t >= from).length;
        if (v.twpNumber >= TWP_MONTHS) {
          twpEnd = m;
          epeEnd = shiftMonth(m, EPE_MONTHS);
        }
      }
    } else if (ended !== null) {
      v.phase = 'ended';
      v.checkPaid = false;
    } else if (graceEnd !== null && m <= graceEnd) {
      v.phase = 'grace';
      v.checkPaid = true;
      v.graceNumber = monthIndex(m) - monthIndex(cessation ) + 1;
    } else if (endsAfterGrace) {
      ended = m;
      v.phase = 'ended';
      v.checkPaid = false;
    } else if (cessation === null) {
      if (cls.overSga) {
        cessation = m;
        graceEnd = shiftMonth(m, GRACE_MONTHS - 1);
        endsAfterGrace = m > epeEnd ;
        v.phase = 'grace';
        v.checkPaid = true;
        v.graceNumber = 1;
      } else {
        v.phase = m <= epeEnd  ? 'epe' : 'extended';
        v.checkPaid = true;
      }
    } else if (m <= epeEnd ) {
      v.phase = cls.overSga ? 'suspended' : 'epe';
      v.checkPaid = !cls.overSga;
    } else if (cls.overSga) {
      ended = m;
      v.phase = 'ended';
      v.checkPaid = false;
    } else {
      v.phase = 'extended';
      v.checkPaid = true;
    }

    describeMonth(v, epeEnd);
    months.push(v);
  }

  const byMonth = new Map(months.map((v) => [v.month, v]));
  const current = byMonth.get(args.through) ;
  const windowEnd = twpEnd ?? args.through;
  const windowStart = shiftMonth(windowEnd, -(TWP_WINDOW_MONTHS - 1));
  const inWindow = twpMonths.filter((t) => t >= windowStart && t <= windowEnd);
  const nextDropOut =
    twpEnd === null && inWindow.length > 0 ? { month: inWindow[0] , freeFrom: shiftMonth(inWindow[0] , TWP_WINDOW_MONTHS) } : null;

  return {
    months,
    byMonth,
    twpMonths,
    twpUsed: inWindow.length,
    twpEnd,
    epeStart: twpEnd ? shiftMonth(twpEnd, 1) : null,
    epeEnd,
    cessation,
    graceEnd,
    ended,
    current,
    nextDropOut,
    estimate: ESTIMATE_NOTE,
  };
}

/** The headline and plain-words lines for one month. */
function describeMonth(v              , epeEnd              )       {
  const r = v.rules;
  const limit = money(v.sgaLimitCents);
  const lines           = [];
  lines.push(`Gross pay earned in ${monthLabel(v.month)}: ${money(v.grossCents)}.`);
  if (v.irweCents || v.subsidyCents) {
    lines.push(
      `Counted for SGA after work expenses${v.subsidyCents ? ' and subsidy' : ''}: ${money(v.sgaCountableCents)}.`,
    );
  }
  if (v.standIn) lines.push(`No ${v.month.slice(0, 4)} amounts are loaded yet, so ${r.year}'s are used. Update the app.`);

  switch (v.phase) {
    case 'none':
      v.headline = 'SSDI work rules don’t apply (SSI only)';
      break;
    case 'before':
      v.headline = 'Before your SSDI benefits started';
      lines.push('Trial work months can’t start before the first month you are entitled to SSDI.');
      break;
    case 'twp':
      if (v.twpCounted) {
        v.headline = `Trial work month ${v.twpNumber} of ${TWP_MONTHS}`;
        if (v.override === true) lines.push('Counted because you said SSA counted it.');
        else if (v.twpBy === 'pay') lines.push(`Over the ${money(r.twpCents)} trial work amount for ${r.year}.`);
        else lines.push(`More than ${TWP_SELF_EMPLOYED_HOURS} hours of self-employment.`);
        if (v.twpNumber === TWP_MONTHS) {
          lines.push(`That completes the trial work period. The 36-month extended period of eligibility runs to ${monthLabel(epeEnd )}.`);
        }
      } else {
        v.headline = 'Not a trial work month';
        if (v.override === false) lines.push('Not counted because you said SSA didn’t count it.');
        else lines.push(`At or under the ${money(r.twpCents)} trial work amount for ${r.year}.`);
      }
      lines.push('During the trial work period your full SSDI check continues, however much you earn.');
      break;
    case 'epe':
      v.headline = `Under the ${limit} earnings limit (SGA): check due`;
      lines.push(`Extended period of eligibility, through ${monthLabel(epeEnd )}.`);
      break;
    case 'grace':
      v.headline = `Grace month ${v.graceNumber} of ${GRACE_MONTHS}: check still due`;
      if (v.graceNumber === 1) lines.push(`Over the ${limit} earnings limit (SGA) for the first time since the trial work period. SSA pays this month and the next 2.`);
      break;
    case 'suspended':
      v.headline = `Over the ${limit} earnings limit (SGA): no SSDI check this month`;
      lines.push(`Inside the 36 months, so the check restarts in any month you earn ${limit} or less, through ${monthLabel(epeEnd )}.`);
      break;
    case 'extended':
      v.headline = `Under the ${limit} earnings limit (SGA): check continues`;
      lines.push('The 36 months are over. A month over the limit now would end benefits.');
      break;
    case 'ended':
      v.headline = 'SSDI benefits would have ended';
      lines.push('If you stop working within 5 years you may be able to restart benefits without a new application (expedited reinstatement).');
      break;
  }
  v.lines = lines;
}

// ---------------------------------------------------------------------- SSI

                          
                      
                             
                    
                   
                                                                                          
                    
                                                     
                         
                                                              
                   
 

                              
                      
                    
                                 
                                                                                      
                               
                               
                              
                   
                       
                  
                                 
 

/**
 * The Red Book's order: student exclusion first, then the $20 general
 * exclusion (unearned income first, the rest against wages), then $65 of
 * wages, then IRWE, then half of what remains; blind work expenses come off
 * after the halving. The countable total comes off the federal benefit rate.
 * Individual living in their own household, no state supplement.
 */
export function ssiEstimate(a         )              {
  const general = a.incomeRules.generalExclCents;
  const countableUnearnedCents = Math.max(0, a.otherUnearnedCents - general);
  const generalOnEarnedCents = Math.max(0, general - a.otherUnearnedCents);
  const afterSeie = Math.max(0, a.earnedCents - a.seieCents);
  const afterExcl = Math.max(0, afterSeie - generalOnEarnedCents - a.incomeRules.earnedExclCents);
  const afterIrwe = Math.max(0, afterExcl - a.irweCents);
  const half = Math.floor(afterIrwe / 2);
  const countableEarnedCents = Math.max(0, half - a.bweCents);
  const totalCountableCents = countableUnearnedCents + countableEarnedCents;
  const paymentCents = Math.max(0, a.fbrCents - totalCountableCents);

  const lines = [`Wages paid: ${money(a.earnedCents)}.`];
  if (a.seieCents) lines.push(`Student exclusion: −${money(a.seieCents)}.`);
  if (a.otherUnearnedCents) lines.push(`Other income ${money(a.otherUnearnedCents)} − $20 = ${money(countableUnearnedCents)} counted.`);
  lines.push(
    `Wages − ${generalOnEarnedCents ? `${money(generalOnEarnedCents)} − ` : ''}$65${a.irweCents ? ` − ${money(a.irweCents)} work expenses` : ''}, then half: ${money(half)}.`,
  );
  if (a.bweCents) lines.push(`Blind work expenses: −${money(a.bweCents)}.`);
  lines.push(`${money(a.fbrCents)} federal rate − ${money(totalCountableCents)} counted = ${money(paymentCents)}.`);
  return {
    earnedCents: a.earnedCents,
    seieCents: a.seieCents,
    countableUnearnedCents,
    generalOnEarnedCents,
    countableEarnedCents,
    totalCountableCents,
    fbrCents: a.fbrCents,
    paymentCents,
    lines,
    estimate: ESTIMATE_NOTE,
  };
}

                                               
                                       
               
                                                          
                  
                   
                   
 

/**
 * SSI estimates for each month in `months`, by the month wages were PAID.
 * The student exclusion is used up month by month through each calendar year,
 * so every earlier month of that year is walked even if not asked for.
 */
export function ssiByMonth(
  paychecks                     ,
  deductions                      ,
  profile         ,
  months                  ,
)                       {
  const paid = new Map               ();
  for (const p of paychecks) {
    const m = monthOf(p.paidOn);
    paid.set(m, (paid.get(m) ?? 0) + p.grossCents);
  }
  const ded = new Map                                      ();
  for (const d of deductions) {
    const v = ded.get(d.month) ?? { irwe: 0, bwe: 0 };
    if (d.kind === 'irwe') v.irwe += d.amountCents;
    if (d.kind === 'bwe' && profile.blind) v.bwe += d.amountCents;
    ded.set(d.month, v);
  }

  const out = new Map                 ();
  const years = [...new Set(months.map(yearOf))].sort();
  const wanted = new Set(months);
  for (const year of years) {
    let seieLeft = rulesFor(year).rules.seieAnnualCents;
    for (const m of monthRange(`${year}-01`, `${year}-12`)) {
      const { rules: incomeRules, stand_in } = rulesFor(year);
      const earned = paid.get(m) ?? 0;
      let seie = 0;
      if (profile.student) {
        seie = Math.min(earned, incomeRules.seieMonthlyCents, seieLeft);
        seieLeft -= seie;
      }
      if (!wanted.has(m)) continue;
      const payMonth = shiftMonth(m, SSI_BUDGET_LAG_MONTHS);
      const pay = rulesFor(yearOf(payMonth));
      const d = ded.get(m) ?? { irwe: 0, bwe: 0 };
      const est = ssiEstimate({
        earnedCents: earned,
        otherUnearnedCents: profile.otherUnearnedCents,
        irweCents: d.irwe,
        bweCents: d.bwe,
        seieCents: seie,
        incomeRules,
        fbrCents: pay.rules.ssiFbrCents,
      });
      out.set(m, {
        ...est,
        month: m,
        payMonth,
        standIn: stand_in || pay.stand_in,
        headline: est.paymentCents > 0 ? `SSI about ${money(est.paymentCents)} for ${monthLabel(payMonth)}` : `SSI about $0 for ${monthLabel(payMonth)}`,
      });
      if (est.paymentCents === 0) {
        out.get(m) .lines.push('A $0 month doesn’t always end Medicaid: ask about Section 1619(b).');
      }
    }
  }
  return out;
}

// ------------------------------------------------------------------- jobs

/** Distinct employer names, case and spacing ignored, in first-seen order. */
export function employers(paychecks                                       )           {
  const seen = new Map                ();
  for (const p of paychecks) {
    const key = p.employer.trim().toLowerCase().replace(/\s+/g, ' ');
    if (key && !seen.has(key)) seen.set(key, p.employer.trim());
  }
  return [...seen.values()];
}
