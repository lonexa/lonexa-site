// The app's src/domain/schedule.ts with type annotations stripped by
// scripts/tubkeeper-water-change.mjs. Do not edit.
/**
 * When the water is due to change, the filter is due for a rinse, and the next
 * test is due. Pure date arithmetic over what the owner has logged.
 *
 * ## The drain date is the point
 *
 * Owners drain on a calendar guess ("every three months"), but what wears the
 * water out is people in it. Jacuzzi's formula: "divide the number of gallons
 * in your hot tub by three, then divide that result by the average number of
 * daily users". A 400 gallon tub with two soakers a day lasts about 67 days; the
 * same tub with one soaker a week lasts the better part of three years by the
 * formula, which nobody should take literally. So the owner's own interval is
 * the ceiling, and the formula can only bring the date forward.
 *
 * Days are local calendar dates, `YYYY-MM-DD`. A drain logged at 11pm happened
 * on that evening's date, wherever the phone is.
 */

                         

const DAY_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const MS_PER_DAY = 86_400_000;

export function isDay(value        )          {
  return DAY_RE.test(value);
}

export function today(now       = new Date())      {
  return dayOf(now);
}

export function dayOf(date      )      {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** Local calendar day of an ISO timestamp. */
export function dayOfIso(iso        )      {
  return dayOf(new Date(iso));
}

/** Noon UTC of a day, so adding days never trips over a clock change. */
function anchor(day     )         {
  const [y, m, d] = day.split('-').map(Number);
  return Date.UTC(y , m  - 1, d , 12);
}

export function addDays(day     , days        )      {
  const t = new Date(anchor(day) + Math.round(days) * MS_PER_DAY);
  return `${t.getUTCFullYear()}-${String(t.getUTCMonth() + 1).padStart(2, '0')}-${String(t.getUTCDate()).padStart(2, '0')}`;
}

export function daysBetween(from     , to     )         {
  return Math.round((anchor(to) - anchor(from)) / MS_PER_DAY);
}

// ---------------------------------------------------------------------------

                       
            
                  
 

/** Fewer days of soaks than this and the average is not trusted. */
export const MIN_USAGE_WINDOW = 7;
/** Soaks older than this do not count towards the average. */
export const USAGE_WINDOW = 30;

/**
 * Average soakers per day, from logged soaks.
 *
 * Over the last 30 days, or since the last drain if that is sooner, because
 * fresh water starts the count again. Null when the window is under a week:
 * three days of logs make a bad average, and the owner's own estimate is better.
 * Also null when no soak has ever been logged: that is an owner who does not
 * log soaks, not a tub nobody uses.
 */
export function averageDailyBathers(soaks                 , on     , since            )                {
  if (soaks.length === 0) return null;
  const windowStart = addDays(on, -(USAGE_WINDOW - 1));
  const start = since && since > windowStart ? since : windowStart;
  const days = daysBetween(start, on) + 1;
  if (days < MIN_USAGE_WINDOW) return null;
  const total = soaks
    .filter((s) => s.date >= start && s.date <= on)
    .reduce((sum, s) => sum + Math.max(0, s.bathers), 0);
  return total / days;
}

/** Jacuzzi's formula: gallons ÷ 3 ÷ daily bathers, in days. */
export function formulaDays(gallons        , dailyBathers        )                {
  if (!(gallons > 0) || !(dailyBathers > 0)) return null;
  return gallons / 3 / dailyBathers;
}

                            
                                      
                   
                  
                                                        
                          
                                                                  
                       
                                    
                             
                                                                    
                       
                                   
 

export function drainPlan(args   
                  
                        
                         
                                
                  
          
 )            {
  const { gallons, lastDrain, soaks, estimatedDailyBathers, maxDays, on } = args;
  const measured = averageDailyBathers(soaks, on, lastDrain);
  const dailyBathers = measured ?? estimatedDailyBathers;
  const formula = formulaDays(gallons, dailyBathers);
  const useFormula = formula !== null && formula < maxDays;
  const intervalDays = Math.max(1, Math.floor(useFormula ? formula : maxDays));
  const due = lastDrain ? addDays(lastDrain, intervalDays) : null;
  return {
    last: lastDrain,
    due,
    daysLeft: due ? daysBetween(on, due) : null,
    dailyBathers,
    bathersFrom: measured === null ? 'estimate' : 'soaks',
    formulaDays: formula,
    intervalDays,
    limitedBy: useFormula ? 'formula' : 'maximum',
  };
}

                                                                                          

                      
               
                   
                  
                          
                    
 

/**
 * A chore on a fixed interval.
 *
 * Never-tested water is due a test now. A filter job never logged has no date
 * at all: a new owner's first screen should not open on three overdue chores
 * for a filter they rinsed last week and simply have not told the app about.
 */
export function dueEvery(chore       , last            , everyDays        , on     )      {
  if (!last && chore !== 'test') return { chore, last, due: null, daysLeft: null, everyDays };
  const due = last ? addDays(last, everyDays) : on;
  return { chore, last, due, daysLeft: daysBetween(on, due), everyDays };
}

export function describeDaysLeft(daysLeft               )         {
  if (daysLeft === null) return 'not logged yet';
  if (daysLeft < -1) return `${-daysLeft} days overdue`;
  if (daysLeft === -1) return 'a day overdue';
  if (daysLeft === 0) return 'due today';
  if (daysLeft === 1) return 'due tomorrow';
  return `in ${daysLeft} days`;
}
