// The app's src/domain/engine.ts with type annotations stripped by
// scripts/repair-count-days.mjs. Do not edit.
/**
 * The count. Pure: no React, no database, no clock (today is passed in).
 *
 * It counts the way each state's page says to and stops there. "Reached" means
 * a number on the page has been reached, never that a car is a lemon.
 *
 * Choices, all on the cautious side (a lower count, an earlier date):
 * - A visit counts as an attempt once the car is back, not at drop-off.
 * - Two visits that share a day count that day once.
 * - A visit with no defect on it (an oil change) counts for nothing.
 * - A defect marked fixed no longer reaches the attempts line, because every
 *   state's wording needs the defect to still be there.
 */
import { addDays, addMonths, daysBetween, fmtDate, isHoliday, weekday } from './dates.js';
import { grouped } from './numbers.js';
import { ruleFor, stateName,                                         } from './states.js';

/** none · danger (could kill or badly injure) · brakes (brakes or steering failed completely) */
                                                  

                        
             
                
                
                      
                             
                             
                 
                                                       
                                
                               
 

                           
             
               
                 
                 
 

                          
             
                 
                                                   
                         
                            
                      
                                          
                  
 

/** Where a span ends for one car: a date, an odometer reading, or neither. */
                        
                      
                          
                 
 

const least = (xs                               )                => {
  const ys = xs.filter((x)              => typeof x === 'number');
  return ys.length ? Math.min(...ys) : null;
};

export function limitOf(span      , car       )        {
  const months = least([span.months, span.warranty ? car.warrantyMonths : null]);
  const miles = least([span.miles, span.warranty ? car.warrantyMiles : null]);
  return {
    date: months === null ? null : addMonths(car.deliveredOn, months),
    odometer: miles === null ? null : car.odometerAtDelivery + miles,
    later: !!span.later,
  };
}

/** Is this moment inside the limit? An odometer nobody wrote down is not held against the visit. */
export function inside(limit       , date        , odometer               )          {
  const byDate = limit.date === null || date <= limit.date;
  if (limit.later) return byDate || (odometer !== null && limit.odometer !== null && odometer <= limit.odometer);
  return byDate && (limit.odometer === null || odometer === null || odometer <= limit.odometer);
}

const counts = (day        , kind         )          => {
  if (kind === 'calendar') return true;
  if (isHoliday(day)) return false;
  const w = weekday(day);
  return kind === 'business-sat' ? w !== 0 : w !== 0 && w !== 6;
};

/** Every day of a visit, drop-off and pick-up included; up to today while the car is still there. */
export function visitDays(v                                     , today        , pickupDayFree = false)           {
  const end = v.dateOut ? (pickupDayFree ? addDays(v.dateOut, -1) : v.dateOut) : today;
  const out           = [];
  for (let d = v.dateIn; d <= end; d = addDays(d, 1)) out.push(d);
  return out;
}

/** The most days that fall in any one stretch of `months`. */
function busiest(days          , months        )         {
  const sorted = [...days].sort();
  return sorted.reduce((best, start, i) => {
    const end = addMonths(start, months);
    return Math.max(best, sorted.slice(i).filter((d) => d < end).length);
  }, 0);
}

                              
             
               
                 
                 
                                                                            
                   
                                                                  
                      
                                                                                
                       
                                                           
                      
                                             
                
               
                   
 

                         
                                                                                           
                           
               
                  
                          
                           
 

                         
                                                                                                                            
                                    
                         
                    
                         
                                                                                                  
               
                           
                       
                
                            
                        
                        
                            
                   
 

export function carStatus(car       , defects            , visits           , today        )         {
  const found = ruleFor(car.state);
  const mode                 = !car.isNew ? 'used' : found ? 'lines' : 'unread';
  const rule = mode === 'lines' ? found : null;
  const sorted = [...visits].filter((v) => v.dateIn <= today).sort((a, b) => a.dateIn.localeCompare(b.dateIn));
  const within = (span                         ) => {
    if (!span) return () => true;
    const limit = limitOf(span, car);
    return (v         ) => inside(limit, v.dateIn, v.odometerIn);
  };

  const inSpan = within(rule?.span);
  const inFirst = within(rule?.firstWithin);
  /** Defects whose first attempt fell where the state says it has to. */
  const live = new Set(defects.filter((d) => sorted.some((v) => v.defectIds.includes(d.id) && inFirst(v))).map((d) => d.id));

  // ---- days out of service
  const daySpan = rule?.daysSpan ?? rule?.span ?? null;
  const dayLimit = daySpan ? limitOf(daySpan, car) : null;
  const daysFor = (defectId               )           => {
    const set = new Set        ();
    for (const v of sorted) {
      const ours = defectId ? v.defectIds.includes(defectId) && live.has(defectId) : v.defectIds.some((x) => live.has(x));
      if (!ours || (rule?.loanerDaysFree && v.loaner)) continue;
      for (const d of visitDays(v, today, rule?.pickupDayFree)) {
        if (dayLimit && !inside(dayLimit, d, v.odometerIn)) continue;
        if (counts(d, rule?.dayKind ?? 'calendar')) set.add(d);
      }
    }
    return [...set];
  };
  const size = (days          ) => (rule?.daysWithinMonths ? busiest(days, rule.daysWithinMonths) : days.length);

  // ---- attempts
  const counted                = defects.map((d) => {
    const mine = sorted.filter((v) => v.defectIds.includes(d.id));
    const done = mine.filter((v) => v.dateOut !== null);
    const countIn = (ok                         ) => {
      if (!live.has(d.id)) return 0;
      const hits = done.filter(ok);
      const first = hits[0];
      const m = rule?.attemptsWithinMonthsOfFirst;
      return m && first ? hits.filter((v) => v.dateIn <= addMonths(first.dateIn, m)).length : hits.length;
    };
    const lines                                                      = [];
    if (rule) {
      lines.push({ count: countIn(inSpan), limit: rule.attempts, safety: false });
      const s = rule.safety;
      if (s && (d.safety === 'brakes' || (d.safety === 'danger' && s.what === 'danger'))) {
        lines.push({ count: countIn(s.span ? within(s.span) : inSpan), limit: s.attempts, safety: true });
      }
    }
    // Show whichever line is nearer.
    const line = lines.sort((a, b) => a.limit - a.count - (b.limit - b.count) || a.limit - b.limit)[0];
    return {
      ...d,
      attempts: line ? line.count : done.length,
      allAttempts: done.length,
      limit: line ? line.limit : null,
      safetyLine: line?.safety ?? false,
      open: mine.some((v) => v.dateOut === null),
      days: size(daysFor(d.id)),
      reached: !!line && !d.fixed && line.count >= line.limit,
    };
  });

  const days = rule?.daysPerDefect ? Math.max(0, ...counted.map((d) => d.days)) : size(daysFor(null));
  const total = sorted.filter((v) => v.dateOut !== null && v.defectIds.some((x) => live.has(x)) && inSpan(v)).length;
  const daysReached = !!rule && days >= rule.days;
  const totalReached = !!rule?.total && total >= rule.total;

  // ---- the window
  const shown = rule?.span ?? rule?.firstWithin ?? null;
  let window                = null;
  if (shown) {
    const limit = limitOf(shown, car);
    const odometer = Math.max(car.odometerAtDelivery, car.odometerNow ?? 0, ...sorted.map((v) => v.odometerIn ?? 0));
    window = {
      kind: rule?.span ? 'visits' : 'first',
      limit,
      closed: !inside(limit, today, odometer),
      daysLeft: limit.date === null ? null : Math.max(0, daysBetween(today, limit.date)),
      milesLeft: limit.odometer === null ? null : Math.max(0, limit.odometer - odometer),
    };
  }

  return {
    mode,
    rule,
    stateName: stateName(car.state),
    defects: counted,
    days,
    daysLimit: rule?.days ?? null,
    daysReached,
    total,
    totalLimit: rule?.total ?? null,
    totalReached,
    window,
    openVisit: [...sorted].reverse().find((v) => v.dateOut === null) ?? null,
    reached: daysReached || totalReached || counted.some((d) => d.reached),
  };
}

/** One more visit reaches a line. */
export function oneShort(s        )          {
  return !s.reached && s.defects.some((d) => !d.fixed && d.limit !== null && d.attempts > 0 && d.limit - d.attempts === 1);
}

                           
                
               
                                                                  
                       
 

/** What the state's page says comes next. States a rule; never says a car is a lemon. */
export function nextStep(s        , noticeSent         )           {
  const keep = 'Ask for a copy of the repair order at every visit, with the dates and mileage in and out, and your words for the problem.';
  if (s.mode === 'used') return { title: 'Keep the record', body: `The numbers in this app are for cars bought new. ${s.stateName} may still cover yours while the first owner’s period or the factory warranty is running: ask the state. ${keep}`, wantsNotice: false };
  if (s.mode === 'unread') return { title: 'Ask the state for its numbers', body: `${s.stateName}’s official page could not be read for this app, so no number is shown. ${keep}`, wantsNotice: false };
  const write = !noticeSent && !!s.rule?.notice;
  if (s.reached) {
    if (write) return { title: 'Put it in writing', body: `A count has reached a number on ${s.stateName}’s page. ${s.rule .notice}`, wantsNotice: true };
    return { title: 'Take the packet to the state', body: `A count has reached a number on ${s.stateName}’s page. Whether the law covers your car is for the state’s program, an arbitrator or a lawyer to say. Bring the repair orders.`, wantsNotice: false };
  }
  if (oneShort(s) && write) return { title: 'Before the next visit', body: `One more visit for the same defect reaches ${s.stateName}’s number. ${s.rule .notice}`, wantsNotice: true };
  return { title: 'Keep every repair order', body: keep, wantsNotice: false };
}

const plural = (n        , one        , many = `${one}s`) => `${grouped(n)} ${n === 1 ? one : many}`;

export function dayWord(rule                  )         {
  return !rule || rule.dayKind === 'calendar' ? 'days' : 'business days';
}

/** "Until Mar 2, 2027 or 12,014 mi, whichever comes first" */
export function limitText(l       )         {
  const miles = l.odometer === null ? null : `${grouped(l.odometer)} mi on the odometer`;
  if (l.date && miles) return `${fmtDate(l.date)} or ${miles}, whichever comes ${l.later ? 'later' : 'first'}`;
  return l.date ? fmtDate(l.date) : (miles ?? 'the end of the factory warranty');
}

/** A span in words: "24 months or 18,000 miles, or the factory warranty if that ends sooner". */
export function spanText(span      )         {
  const parts = [span.months === null ? null : plural(span.months, 'month'), span.miles === null ? null : plural(span.miles, 'mile')].filter(Boolean);
  if (parts.length === 0) return 'the factory warranty';
  const base = parts.length === 2 ? `${parts.join(' or ')}, whichever comes ${span.later ? 'later' : 'first'}` : parts[0] ;
  return span.warranty ? `${base}, or the factory warranty if that ends sooner` : base;
}

/** The state's lines in plain sentences, for the Rules screen and the packet. */
export function ruleLines(r           )           {
  const out = [`${plural(r.attempts, 'repair visit')} for the same defect.`];
  if (r.safety) {
    const what = r.safety.what === 'brakes' ? 'a brake or steering failure' : 'a defect likely to cause death or serious injury';
    out.push(`${plural(r.safety.attempts, 'visit')} for ${what}${r.safety.span ? `, within ${spanText(r.safety.span)}` : ''}.`);
  }
  if (r.total) out.push(`${plural(r.total, 'visit')} for any mix of defects.`);
  const kind = r.dayKind === 'business' ? ' business' : r.dayKind === 'business-sat' ? ' business days (every day but Sundays and holidays)' : '';
  const dayText = r.dayKind === 'business-sat' ? `${r.days}${kind}` : `${r.days}${kind} days`;
  out.push(`${dayText} out of service in all${r.daysPerDefect ? ', for the same defect' : ''}${r.daysWithinMonths ? `, in any ${r.daysWithinMonths} months` : ''}.`);
  if (r.span) out.push(`Counted within ${spanText(r.span)}, from delivery.`);
  if (r.daysSpan) out.push(`Days count within ${spanText(r.daysSpan)}.`);
  if (r.firstWithin) out.push(`The first visit for the defect must fall within ${spanText(r.firstWithin)}.`);
  if (r.attemptsWithinMonthsOfFirst) out.push(`The visits must fall within ${r.attemptsWithinMonthsOfFirst} months of the first one.`);
  if (r.pickupDayFree) out.push('A day you had the car for most of the day is not counted, so the pick-up day is left out.');
  if (r.loanerDaysFree) out.push('Days with a comparable loaner from the dealer are not counted.');
  if (r.finalTry) out.push('The manufacturer gets a final try after that.');
  return out;
}
