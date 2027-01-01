// The app's src/domain/engine.ts with type annotations stripped by
// scripts/trainee-hours-fieldwork-log.mjs. Do not edit.
import {
  ADJUSTMENTS_CONFIRMED,
  CONCENTRATED_MULTIPLIER,
  RULES,
                      
                     
                 
} from './rules.js';

/**
 * The fieldwork engine. Pure arithmetic over logged sessions: no React, no
 * database, no clock. Every quantity is integer minutes so a boundary like
 * "exactly 130 hours" or "exactly 5%" is exact, never a float that lands a
 * hair either side.
 */

                                   
             
                                                                                                                           
                 
                  
                                                                                               
                      
                                                             
                 
                                                              
                      
                                                                                                              
                             
                       
                                                                                                                               
                      
 

/** "2026-12" from "2026-12-31". */
export function monthOf(onDate        )         {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(onDate)) throw new Error(`Not a calendar date: ${onDate}`);
  return onDate.slice(0, 7);
}

                              
                       
                            
                             
                            
                       
                   
                       
                             
                            
                              
                   
 

export function totals(sessions                             )              {
  const t              = {
    totalMinutes: 0,
    supervisedMinutes: 0,
    independentMinutes: 0,
    individualMinutes: 0,
    groupMinutes: 0,
    contacts: 0,
    observations: 0,
    observationMinutes: 0,
    restrictedMinutes: 0,
    unrestrictedMinutes: 0,
    sessions: sessions.length,
  };
  for (const s of sessions) {
    const m = Math.max(0, Math.round(s.minutes));
    t.totalMinutes += m;
    if (s.supervised) {
      t.supervisedMinutes += m;
      if (!s.continues) t.contacts += 1;
      if (s.group) t.groupMinutes += m;
      else t.individualMinutes += m;
    } else {
      t.independentMinutes += m;
    }
    if (s.restricted) t.restrictedMinutes += m;
    else t.unrestrictedMinutes += m;
    const obs = Math.max(0, Math.round(s.observationMinutes));
    if (obs > 0) {
      t.observations += 1;
      t.observationMinutes += obs;
    }
  }
  return t;
}

                                                                                                                   

                        
              
                                                                                         
                                        
                                                                 
                  
 

                          
                     
                      
                        
                      
                  
                  
                    
                                                                            
                         
                                                                                                                       
                                   
                                                                                               
                             
 

/** "12 h 30 min", "45 min", "130 h", "1,200 h", "0 h". */
export function hm(minutes        )         {
  const m = Math.max(0, Math.round(minutes));
  const h = Math.floor(m / 60);
  const r = m % 60;
  // Thousands by hand: Intl is not dependable across Hermes builds.
  const hs = String(h).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  if (m === 0) return '0 h';
  if (h === 0) return `${r} min`;
  if (r === 0) return `${hs} h`;
  return `${hs} h ${r} min`;
}

/**
 * Short form for a stat figure: "81.5 h", "45 min", "1,200 h". Tenths are
 * rounded down, like pct(), so 129 h 59 min reads 129.9 h and never looks
 * like it reached a 130 h line it didn't. Screens put the exact hm() beside it.
 */
export function hShort(minutes        )         {
  const m = Math.max(0, Math.round(minutes));
  if (m === 0) return '0 h';
  if (m < 60) return `${m} min`;
  const tenths = Math.floor((m * 10) / 60);
  const whole = String(Math.floor(tenths / 10)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const frac = tenths % 10;
  return frac ? `${whole}.${frac} h` : `${whole} h`;
}

/** 1 decimal, e.g. "4.8%". 0% for an empty month. */
export function pct(part        , whole        )         {
  if (whole <= 0) return '0%';
  const tenths = Math.floor((part * 1000) / whole) / 10;
  return `${tenths.toFixed(1).replace(/\.0$/, '')}%`;
}

function permilleLabel(p        )         {
  return `${(p / 10).toString()}%`;
}

/** supervised/total >= permille/1000, in integers. */
export function meetsSupervision(supervised        , total        , permille        )          {
  if (total <= 0) return false;
  return supervised * 1000 >= permille * total;
}

/** Smallest extra supervised minutes x with (s+x)/(t+x) >= p. */
export function extraSupervisedNeeded(supervised        , total        , permille        )         {
  if (meetsSupervision(supervised, total, permille)) return 0;
  // (s + x) * 1000 >= p * (t + x)  =>  x >= (p*t - 1000*s) / (1000 - p)
  return Math.ceil((permille * total - 1000 * supervised) / (1000 - permille));
}

/** Most independent minutes that keep the supervision share at or above p. */
function maxIndependentFor(supervised        , permille        )         {
  // s*1000 >= p*(s+i)  =>  i <= s*(1000-p)/p
  return Math.floor((supervised * (1000 - permille)) / permille);
}

/**
 * `waiting` is how many imported lines of this month still lack a fact the rules
 * need. They are in none of the sums, so with even one the month can't be
 * judged: it never passes and counts 0 until they are fixed or deleted.
 */
export function evaluate(sessions                             , ruleSet           , type               , waiting = 0)          {
  const rules = RULES[ruleSet][type];
  const t = totals(sessions);
  const checks          = [];

  const minH = rules.monthMinMinutes;
  checks.push(
    t.totalMinutes >= minH
      ? { id: 'min-hours', status: 'pass', message: `${hm(t.totalMinutes)} logged; at least ${hm(minH)} needed.` }
      : {
          id: 'min-hours',
          status: 'fail',
          message: `Only ${hm(t.totalMinutes)} logged. A month needs at least ${hm(minH)}, or none of it counts. ${hm(minH - t.totalMinutes)} to go.`,
        },
  );

  const maxH = rules.monthMaxMinutes;
  checks.push(
    t.totalMinutes <= maxH
      ? { id: 'max-hours', status: 'pass', message: `Under the ${hm(maxH)} monthly cap.` }
      : {
          id: 'max-hours',
          status: 'fail',
          message: `${hm(t.totalMinutes - maxH)} over the ${hm(maxH)} monthly cap. Hours above ${hm(maxH)} can't be counted.`,
        },
  );

  const p = rules.supervisionPermille;
  if (meetsSupervision(t.supervisedMinutes, t.totalMinutes, p)) {
    checks.push({
      id: 'supervision',
      status: 'pass',
      message: `${pct(t.supervisedMinutes, t.totalMinutes)} supervised; ${permilleLabel(p)} needed.`,
    });
  } else {
    const extra = t.totalMinutes > 0 ? extraSupervisedNeeded(t.supervisedMinutes, t.totalMinutes, p) : 0;
    checks.push({
      id: 'supervision',
      status: 'fail',
      message:
        t.totalMinutes === 0
          ? `No hours logged, so no supervision. ${permilleLabel(p)} of hours must be supervised.`
          : `Only ${pct(t.supervisedMinutes, t.totalMinutes)} of hours were supervised; ${permilleLabel(p)} is needed. Add ${hm(extra)} more supervised time.`,
    });
  }

  if (rules.minContacts === null) {
    checks.push({
      id: 'contacts',
      status: 'unchecked',
      message: `${t.contacts} supervisor contact${t.contacts === 1 ? '' : 's'}. Not checked: no ${ruleSet} minimum confirmed.`,
    });
  } else if (rules.minContacts === 0) {
    checks.push({ id: 'contacts', status: 'pass', message: `${t.contacts} supervisor contact${t.contacts === 1 ? '' : 's'}; no minimum under ${ruleSet}.` });
  } else if (t.contacts >= rules.minContacts) {
    checks.push({ id: 'contacts', status: 'pass', message: `${t.contacts} supervisor contacts; ${rules.minContacts} needed.` });
  } else {
    checks.push({
      id: 'contacts',
      status: 'fail',
      message: `Only ${t.contacts} of ${rules.minContacts} supervisor contacts this month. ${rules.minContacts - t.contacts} more needed.`,
    });
  }

  if (rules.minObservationMinutes !== null) {
    const need = rules.minObservationMinutes;
    checks.push(
      t.observationMinutes >= need
        ? { id: 'observation', status: 'pass', message: `${hm(t.observationMinutes)} observed with a client; ${hm(need)} needed.` }
        : {
            id: 'observation',
            status: 'fail',
            message: `Only ${hm(t.observationMinutes)} of observation with a client; ${hm(need)} is needed. ${hm(need - t.observationMinutes)} more.`,
          },
    );
  } else if (rules.minObservations !== null) {
    const need = rules.minObservations;
    checks.push(
      t.observations >= need
        ? { id: 'observation', status: 'pass', message: `${t.observations} observation${t.observations === 1 ? '' : 's'} with a client; ${need} needed.` }
        : {
            id: 'observation',
            status: 'fail',
            message: `No supervisor observation of you with a client this month. Without one, none of the month counts.`,
          },
    );
  }

  const groupOk = t.groupMinutes * 1000 <= rules.groupMaxPermille * t.supervisedMinutes;
  checks.push(
    groupOk
      ? { id: 'group', status: 'pass', message: `Group supervision ${hm(t.groupMinutes)}, within half of supervised time.` }
      : {
          id: 'group',
          status: 'fail',
          message: `Group supervision (${hm(t.groupMinutes)}) is more than individual (${hm(t.individualMinutes)}). Group can be at most half of supervised time.`,
        },
  );

  if (waiting > 0) {
    checks.push({
      id: 'details',
      status: 'fail',
      message: `${waiting} imported line${waiting === 1 ? ' needs' : 's need'} details and ${waiting === 1 ? 'is' : 'are'} not in these numbers, so the month can’t be judged yet.`,
    });
  }

  const failures = checks.filter((c) => c.status === 'fail');
  const passes = failures.length === 0;
  const { countedMinutes, countedSupervisedMinutes, countedNote } =
    waiting > 0
      ? { countedMinutes: 0, countedSupervisedMinutes: 0, countedNote: 'Counted as 0 until every imported line of this month has its details.' }
      : counted(t, rules, failures, passes);

  return { ruleSet, type, rules, totals: t, passes, checks, failures, countedMinutes, countedSupervisedMinutes, countedNote };
}

/**
 * How many of the month's minutes count.
 *
 * 2022 follows the Handbook's adjustment table (see rules.ts). 2027 has no
 * published table, so a month that misses anything counts 0 there. Concentrated
 * hours can't be adjusted under either rule set.
 */
function counted(
  t             ,
  rules                ,
  failures         ,
  passes         ,
)                                                                                           {
  if (passes) return { countedMinutes: t.totalMinutes, countedSupervisedMinutes: t.supervisedMinutes, countedNote: null };
  const failed = new Set(failures.map((f) => f.id));

  if (rules.ruleSet === '2027' && rules.type === 'concentrated') {
    return { countedMinutes: 0, countedSupervisedMinutes: 0, countedNote: 'Concentrated hours may not be prorated or adjusted, so this month counts 0.' };
  }
  if (!ADJUSTMENTS_CONFIRMED[rules.ruleSet]) {
    return {
      countedMinutes: 0,
      countedSupervisedMinutes: 0,
      countedNote: 'Counted as 0 here. The BACB has not published how a 2027 month that misses a rule can be adjusted.',
    };
  }
  if (failed.has('observation') || failed.has('min-hours')) {
    return { countedMinutes: 0, countedSupervisedMinutes: 0, countedNote: 'No hours from this month are eligible (BACB Handbook adjustment table).' };
  }
  if (rules.type === 'concentrated') {
    return { countedMinutes: 0, countedSupervisedMinutes: 0, countedNote: 'Concentrated hours may not be prorated or adjusted, so this month counts 0.' };
  }

  // Adjust in the Handbook's order of effect: trim group, cap, restore the
  // supervision share by trimming independent hours, then prorate contacts.
  let individual = t.individualMinutes;
  let group = t.groupMinutes;
  let independent = t.independentMinutes;
  if (failed.has('group')) group = Math.min(group, individual);
  let supervised = individual + group;
  if (independent + supervised > rules.monthMaxMinutes) {
    independent = Math.max(0, rules.monthMaxMinutes - supervised);
    if (supervised > rules.monthMaxMinutes) supervised = rules.monthMaxMinutes;
  }
  if (!meetsSupervision(supervised, independent + supervised, rules.supervisionPermille)) {
    independent = Math.min(independent, maxIndependentFor(supervised, rules.supervisionPermille));
  }
  let total = independent + supervised;
  if (failed.has('contacts') && rules.minContacts) {
    const met = Math.min(t.contacts, rules.minContacts);
    total = Math.floor((total * met) / rules.minContacts);
    supervised = Math.min(total, Math.floor((supervised * met) / rules.minContacts));
  }
  if (total < rules.monthMinMinutes) {
    return { countedMinutes: 0, countedSupervisedMinutes: 0, countedNote: `After adjusting, under ${hm(rules.monthMinMinutes)}, so nothing counts.` };
  }
  return {
    countedMinutes: total,
    countedSupervisedMinutes: supervised,
    countedNote: `About ${hm(total)} can count after adjusting with your supervisor (BACB Handbook adjustment table).`,
  };
}

                              
                
                       
                               
                                                              
                  
                 
                 
 

/**
 * One report per (calendar month, supervisor): each M-FVF is checked on its own (Handbook p.16).
 * `waiting` holds, by month, the imported lines that need details. They hold up every supervisor's
 * report for the month, because the monthly cap covers all of them together.
 */
export function monthReports(sessions                             , type               , waiting                              = new Map())                {
  const groups = new Map                            ();
  for (const s of sessions) {
    const key = `${monthOf(s.onDate)}|${s.supervisorId}`;
    const list = groups.get(key);
    if (list) list.push(s);
    else groups.set(key, [s]);
  }
  return [...groups.entries()]
    .map(([key, list]) => {
      const [month = '', supervisorId = ''] = key.split('|');
      const held = waiting.get(month) ?? 0;
      return { month, supervisorId, sessions: list, waiting: held, v2022: evaluate(list, '2022', type, held), v2027: evaluate(list, '2027', type, held) };
    })
    .sort((a, b) => (a.month === b.month ? a.supervisorId.localeCompare(b.supervisorId) : a.month.localeCompare(b.month)));
}

/**
 * The month's cap is per calendar month across every supervisor (Handbook
 * p.16, "per calendar month"), so a trainee with two supervisors can be under
 * each form's cap and still over the month's.
 */
export function monthCapAcrossSupervisors(sessions                             , month        , ruleSet           , type               )        {
  const total = sessions.filter((s) => monthOf(s.onDate) === month).reduce((n, s) => n + Math.max(0, Math.round(s.minutes)), 0);
  const cap = RULES[ruleSet][type].monthMaxMinutes;
  return total <= cap
    ? { id: 'max-hours', status: 'pass', message: `${hm(total)} across all supervisors, under ${hm(cap)}.` }
    : { id: 'max-hours', status: 'fail', message: `${hm(total)} across all supervisors is ${hm(total - cap)} over the ${hm(cap)} monthly cap.` };
}

                           
                     
                      
                      
                         
                        
                                                                               
                      
                        
                      
                                                                                                                                     
                        
                         
                                    
                   
                              
                                    
                          
 

export function progress(reports                        , ruleSet           , type               )           {
  const rules = RULES[ruleSet][type];
  let countedMinutes = 0;
  let loggedMinutes = 0;
  let monthsCounted = 0;
  let monthsShort = 0;
  let monthsWaiting = 0;
  let waitingMinutes = 0;
  let unrestrictedMinutes = 0;
  for (const r of reports) {
    const v = ruleSet === '2022' ? r.v2022 : r.v2027;
    countedMinutes += v.countedMinutes;
    loggedMinutes += v.totals.totalMinutes;
    unrestrictedMinutes += v.totals.unrestrictedMinutes;
    if (r.waiting > 0) {
      monthsWaiting += 1;
      waitingMinutes += v.totals.totalMinutes;
    } else if (v.passes) monthsCounted += 1;
    else monthsShort += 1;
  }
  const targetMinutes = rules.totalHours * 60;
  const unrestrictedNeededMinutes = Math.ceil((targetMinutes * rules.unrestrictedMinPermille) / 1000);
  return {
    ruleSet,
    type,
    targetHours: rules.totalHours,
    countedMinutes,
    loggedMinutes,
    lostMinutes: loggedMinutes - countedMinutes - waitingMinutes,
    monthsCounted,
    monthsShort,
    monthsWaiting,
    waitingMinutes,
    fraction: Math.min(1, countedMinutes / targetMinutes),
    unrestrictedMinutes,
    unrestrictedNeededMinutes,
    unrestrictedOk: loggedMinutes > 0 && unrestrictedMinutes * 1000 >= rules.unrestrictedMinPermille * loggedMinutes,
  };
}

/** Mixed fieldwork: concentrated x 1.33 + supervised, measured against 2,000 (sources: CONCENTRATED_MULTIPLIER in rules.ts). */
export function combinedHours(ruleSet           , supervisedHours        , concentratedHours        )                                       {
  const combined = supervisedHours + concentratedHours * CONCENTRATED_MULTIPLIER[ruleSet];
  return { combined, meets: combined >= RULES[ruleSet].supervised.totalHours };
}

/** Last day of the 5-year window, counted by calendar month from the start month (Handbook p.16: May 1, 2020 -> April 30, 2025). */
export function windowEnd(startDate        , years = 5)         {
  const y = Number(startDate.slice(0, 4));
  const m = Number(startDate.slice(5, 7));
  const endYear = y + years;
  const endMonth = m - 1; // the month before the start month, `years` later
  const yy = endMonth === 0 ? endYear - 1 : endYear;
  const mm = endMonth === 0 ? 12 : endMonth;
  const last = new Date(Date.UTC(yy, mm, 0)).getUTCDate();
  return `${yy}-${String(mm).padStart(2, '0')}-${String(last).padStart(2, '0')}`;
}

/** "December 2026". */
export function monthLabel(month        )         {
  const names = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const m = Number(month.slice(5, 7));
  return `${names[m - 1] ?? month} ${month.slice(0, 4)}`;
}

export function shiftMonth(month        , delta        )         {
  const y = Number(month.slice(0, 4));
  const m = Number(month.slice(5, 7)) - 1 + delta;
  const yy = y + Math.floor(m / 12);
  const mm = ((m % 12) + 12) % 12;
  return `${yy}-${String(mm + 1).padStart(2, '0')}`;
}

/** Local calendar date today, YYYY-MM-DD. Not toISOString(), which is UTC and flips the day in the evening in the US. */
export function localToday(now       = new Date())         {
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}
