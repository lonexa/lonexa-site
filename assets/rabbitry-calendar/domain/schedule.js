// The app's src/domain/schedule.ts with type annotations stripped by
// scripts/rabbitry-calendar-gestation.mjs. Do not edit.
/**
 * From a breeding date to every date that follows it.
 *
 * The whole product rests on this file being right. A nest box put in late
 * costs a litter, and one put in early becomes a toilet, so the rules are
 * small, explicit and tested at their edges:
 *
 * - From the breeding: palpate, nest box in, due, late check.
 * - From the kindling: nest box out, wean.
 * - A negative palpation cancels everything after it. The doe is open again.
 * - A missed or lost breeding has nothing left to do.
 * - Once she kindles, every breeding-anchored step is behind her.
 * - A step the breeder switched off in Settings is never planned.
 */
import { addDays, daysBetween,          } from './dates.js';
import { DEFAULT_RULES, STEP_KINDS,                                          } from './rules.js';

                                                           
                                                                

                               
             
                
                 
              
                         
                              
                          
                   
 

                              
             
                    
                        
                           
                       
 

                              
                                                                           
             
                    
                
                          
                 
                 
          
                
 

const BRED_STEPS                      = STEP_KINDS.filter((k) => DEFAULT_RULES[k].anchor === 'bred');
const KINDLED_STEPS                      = STEP_KINDS.filter((k) => DEFAULT_RULES[k].anchor === 'kindled');

/** Every step for one breeding, done or not, in date order. */
export function planPairing(p              , litter                    , offsets         )                {
  if (p.outcome === 'missed' || p.outcome === 'lost') return [];

  const out                = [];
  const kindled = p.outcome === 'kindled';
  const negative = p.palpation === 'negative';

  for (const step of BRED_STEPS) {
    const setting = offsets[step];
    if (!setting.enabled) continue;
    // A negative palpation leaves only the palpation itself on the record.
    if (negative && step !== 'palpate') continue;
    out.push({
      id: `${p.id}:${step}`,
      pairingId: p.id,
      doeId: p.doeId,
      litterId: litter?.id ?? null,
      step,
      anchor: 'bred',
      on: addDays(p.bredOn, setting.dayOffset),
      done: kindled || bredStepDone(step, p),
    });
  }

  if (kindled && litter?.kindledOn) {
    for (const step of KINDLED_STEPS) {
      const setting = offsets[step];
      if (!setting.enabled) continue;
      out.push({
        id: `${p.id}:${step}`,
        pairingId: p.id,
        doeId: p.doeId,
        litterId: litter.id,
        step,
        anchor: 'kindled',
        on: addDays(litter.kindledOn, setting.dayOffset),
        done: step === 'box_out' ? litter.nestBoxOutOn !== null : litter.weanedOn !== null,
      });
    }
  }

  return out.sort(byDate);
}

function bredStepDone(step          , p              )          {
  switch (step) {
    case 'palpate':
      return p.palpatedOn !== null;
    case 'nest_box':
      return p.nestBoxInOn !== null;
    default:
      return false;
  }
}

function byDate(a             , b             )         {
  if (a.on !== b.on) return a.on < b.on ? -1 : 1;
  return STEP_KINDS.indexOf(a.step) - STEP_KINDS.indexOf(b.step);
}

/** Every breeding's steps, flattened and sorted. */
export function planAll(
  pairings                         ,
  litters                        ,
  offsets         ,
)                {
  const byPairing = new Map(litters.map((l) => [l.pairingId, l]));
  return pairings.flatMap((p) => planPairing(p, byPairing.get(p.id) ?? null, offsets)).sort(byDate);
}

                         
                                          
                      
                       
                                                 
                          
                                                                   
                       
 

/**
 * What needs doing, from `on` forward.
 *
 * `horizon` is inclusive: 7 means today plus the next seven days, so a nest
 * box due next Tuesday is on this Tuesday's list.
 */
export function agenda(steps                        , on     , horizon = 7)         {
  const result         = { late: [], today: [], thisWeek: [], later: [] };
  const seenLater = new Set        ();
  for (const s of steps) {
    if (s.done) continue;
    const d = daysBetween(on, s.on);
    if (d < 0) result.late.push(s);
    else if (d === 0) result.today.push(s);
    else if (d <= horizon) result.thisWeek.push(s);
    else if (!seenLater.has(s.doeId)) {
      seenLater.add(s.doeId);
      result.later.push(s);
    }
  }
  // A doe with something this week does not also need a "later" line.
  const soon = new Set([...result.late, ...result.today, ...result.thisWeek].map((s) => s.doeId));
  result.later = result.later.filter((s) => !soon.has(s.doeId));
  return result;
}

/** The open steps worth a phone notification: today or later, not done. */
export function upcoming(steps                        , on     )                {
  return steps.filter((s) => !s.done && daysBetween(on, s.on) >= 0);
}

/** A doe with an open breeding cannot be paired again until it resolves. */
export function openPairingFor(doeId        , pairings                         )                      {
  return pairings.find((p) => p.doeId === doeId && p.outcome === 'pending' && p.palpation !== 'negative') ?? null;
}

/** Day N of her pregnancy, counting the breeding as day 0. */
export function gestationDay(p              , on     )         {
  return daysBetween(p.bredOn, on);
}
