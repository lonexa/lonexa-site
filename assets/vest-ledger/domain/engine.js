// The app's src/domain/engine.ts with type annotations stripped by
// scripts/vest-ledger-basis.mjs. Do not edit.
/**
 * The ledger engine. Pure TypeScript: no React, no SQLite, tested with
 * `node --test`. Every rule here is written out, with its irs.gov source, in
 * `rules.ts`.
 *
 * Units: prices and shares are integer ten-thousandths (see units.ts), money
 * is integer cents, rates are basis points.
 */

import { addDays, addYears, daysBetween, maxDate } from './dates.js';
import { valueCents } from './units.js';

                                      

                         
             
                 
                   
                        
                                                         
                      
                                                                                      
                    
 

                        
             
                 
                 
                                                                        
                              
                               
                                             
                       
                                                      
                        
                                                 
                      
                                                                  
                   
                                                                     
                     
     
                                                                             
                                                                     
     
                             
 

                            
                
                   
     
                                                                                
                                                                                
                                                         
     
                                  
 

                         
             
                   
                              
                  
                                                                                 
                    
                    
 

// ------------------------------------------------------------------ clocks

/** Shares received and kept: bought, or vested minus withheld. */
export function keptShares(lot       )         {
  return Math.max(0, lot.sharesE4 - (lot.kind === 'rsu' ? lot.withheldE4 : 0));
}

/**
 * First day an ESPP sale is a qualifying disposition (Pub 525: after both the
 * 2 years from grant and the 1 year from transfer). Null for RSUs, which have
 * no such test, and for an ESPP lot missing its offering date.
 */
export function qualifyingDate(lot       )                {
  if (lot.kind !== 'espp' || !lot.offeringDate) return null;
  return addDays(maxDate(addYears(lot.offeringDate, 2), addYears(lot.acquiredDate, 1)), 1);
}

/**
 * First day a sale is long term (i8949: held more than 1 year, counting from
 * the day after acquisition and including the sale day).
 */
export function longTermDate(acquiredDate        )         {
  return addDays(addYears(acquiredDate, 1), 1);
}

export function isQualifying(lot       , saleDate        )          {
  const q = qualifyingDate(lot);
  return q !== null && saleDate >= q;
}

// ------------------------------------------------------------ dispositions

                                                                     

                              
                
                        
                         
                   
                                                                 
                        
                                                                          
                        
                                                                            
                            
                                                                                    
                                  
                                                                                                                                           
                                 
                                                                
                    
 

/** Shown wherever an RSU sale has no 1099-B figure, so no adjustment can be worked out. */
export const NEEDS_BOX_1E = 'needs box 1e';

/**
 * The broker's usual 1099-B basis when none is typed. ESPP: the price paid.
 * RSU: null, because brokers differ. From the 2025 Form 1099-B, E*TRADE's basis
 * for RSUs with no purchase price already includes the income taxed at vest;
 * Fidelity's shows the purchase price only (both read 2026-12-28).
 */
export function defaultBrokerBasis(lot       , sharesE4        )                {
  return lot.kind === 'rsu' ? null : valueCents(lot.pricePaidE4, sharesE4);
}

/** The column (g) total of a sale, or null while any of its lines still needs box 1e. */
export function totalAdjustment(ds                                                 )                {
  let total = 0;
  for (const d of ds) {
    if (d.adjustmentCents === null) return null;
    total += d.adjustmentCents;
  }
  return total;
}

/**
 * The discount at grant, per share, for the qualifying-sale cap (Pub 525,
 * "Option granted at a discount"): the offering value minus the option price
 * figured as if bought on the offering date, which for a percentage plan is
 * the offering value times the discount.
 */
export function grantDiscountE4(lot       , plan                                         )         {
  const bps = lot.discountBps ?? plan?.discountBps ?? 0;
  return Math.round(((lot.offeringFmvE4 ?? 0) * bps) / 10_000);
}

                              
             
                                     
                   
                   
                      
                     
                                   
                                                                                     
                           
 

export function dispose(a             )              {
  const { lot, sharesE4, saleDate, salePriceE4 } = a;
  const fees = a.feesCents ?? 0;
  const proceeds = valueCents(salePriceE4, sharesE4) - fees;
  const paid = valueCents(lot.pricePaidE4, sharesE4);
  const term                   = saleDate >= longTermDate(lot.acquiredDate) ? 'long' : 'short';

  let kind                 ;
  let ordinary        ;
  let basis        ;
  if (lot.kind === 'rsu') {
    kind = 'rsu';
    ordinary = 0;
    basis = valueCents(lot.acquiredFmvE4, sharesE4);
  } else if (isQualifying(lot, saleDate)) {
    kind = 'qualifying';
    const perShareDiscount = a.grantDiscountE4 ?? grantDiscountE4(lot, a.plan);
    const capAtGrant = valueCents(perShareDiscount, sharesE4);
    const actualGain = valueCents(salePriceE4, sharesE4) - paid;
    ordinary = Math.max(0, Math.min(capAtGrant, actualGain));
    basis = paid + ordinary;
  } else {
    kind = 'disqualifying';
    ordinary = Math.max(0, valueCents(lot.acquiredFmvE4, sharesE4) - paid);
    basis = paid + ordinary;
  }
  const broker = a.brokerBasisCents ?? defaultBrokerBasis(lot, sharesE4);
  return {
    lotId: lot.id,
    kind,
    term,
    sharesE4,
    proceedsCents: proceeds,
    ordinaryCents: ordinary,
    correctBasisCents: basis,
    brokerBasisCents: broker,
    adjustmentCents: broker === null ? null : broker - basis,
    gainCents: proceeds - basis,
  };
}

/** Fees split across a sale's lots by shares; the last lot takes the rounding so the parts add up. */
export function splitFees(feesCents        , parts                   )           {
  const total = parts.reduce((s, p) => s + p, 0);
  if (total <= 0) return parts.map(() => 0);
  const out           = [];
  let given = 0;
  parts.forEach((p, i) => {
    const share = i === parts.length - 1 ? feesCents - given : Math.round((feesCents * p) / total);
    out.push(share);
    given += share;
  });
  return out;
}

export function disposeSale(sale        , lotById                    , planById                     )                {
  const fees = splitFees(
    sale.feesCents,
    sale.lots.map((l) => l.sharesE4),
  );
  const out                = [];
  sale.lots.forEach((sl, i) => {
    const lot = lotById.get(sl.lotId);
    if (!lot) return;
    out.push(
      dispose({
        lot,
        plan: planById.get(lot.planId),
        sharesE4: sl.sharesE4,
        saleDate: sale.saleDate,
        salePriceE4: sale.priceE4,
        feesCents: fees[i] ?? 0,
        brokerBasisCents: sl.brokerBasisCents,
      }),
    );
  });
  return out;
}

// ---------------------------------------------------------------- holdings

/** Shares still held in each lot after every sale. */
export function remainingByLot(lots                  , sales                   , exceptSaleId         )                      {
  const left = new Map(lots.map((l) => [l.id, keptShares(l)]));
  for (const s of sales) {
    if (s.id === exceptSaleId) continue;
    for (const sl of s.lots) left.set(sl.lotId, (left.get(sl.lotId) ?? 0) - sl.sharesE4);
  }
  return left;
}

/**
 * First in, first out: the oldest lots of the plan first. Returns what it
 * could place; `short` is the part it could not (more shares than are held).
 */
export function fifo(lots                  , remaining                     , wantE4        )                                                                    {
  const ordered = [...lots].sort((a, b) => (a.acquiredDate === b.acquiredDate ? a.id.localeCompare(b.id) : a.acquiredDate < b.acquiredDate ? -1 : 1));
  const picks                                        = [];
  let need = wantE4;
  for (const l of ordered) {
    if (need <= 0) break;
    const have = remaining.get(l.id) ?? 0;
    if (have <= 0) continue;
    const take = Math.min(have, need);
    picks.push({ lotId: l.id, sharesE4: take });
    need -= take;
  }
  return { picks, shortE4: Math.max(0, need) };
}

// ------------------------------------------------------------- what if

                             
                
                 
                                                                                                                 
                     
                                         
                                  
                            
                              
                                  
                     
                         
                                         
                            
                                                                                         
                                   
 

export function outlook(lot       , plan                    , heldE4        , today        , currentPriceE4               )             {
  const q = qualifyingDate(lot);
  const lt = longTermDate(lot.acquiredDate);
  const basis = lot.kind === 'rsu' ? valueCents(lot.acquiredFmvE4, heldE4) : valueCents(lot.pricePaidE4, heldE4) + Math.max(0, valueCents(lot.acquiredFmvE4, heldE4) - valueCents(lot.pricePaidE4, heldE4));
  const sell = (on        ) => (currentPriceE4 === null || heldE4 <= 0 ? null : dispose({ lot, plan, sharesE4: heldE4, saleDate: on, salePriceE4: currentPriceE4 }));
  const pending = q !== null && today < q;
  return {
    lotId: lot.id,
    heldE4,
    basisCents: basis,
    brokerBasisCents: defaultBrokerBasis(lot, heldE4),
    valueCents: currentPriceE4 === null ? null : valueCents(currentPriceE4, heldE4),
    qualifyingOn: q,
    daysToQualifying: q === null ? null : Math.max(0, daysBetween(today, q)),
    longTermOn: lt,
    daysToLongTerm: Math.max(0, daysBetween(today, lt)),
    today: sell(today),
    atQualifying: pending && q ? sell(q) : null,
  };
}

/**
 * Suggested ESPP price paid from the plan's terms: the discount off the
 * purchase value, or off the lower of the offering and purchase values with a
 * lookback. Rounded to the cent, as plans usually do; the user can overwrite it
 * with the price on Form 3922.
 */
export function suggestedPrice(plan                                          , offeringFmvE4               , acquiredFmvE4        )         {
  const base = plan.lookback && offeringFmvE4 !== null ? Math.min(offeringFmvE4, acquiredFmvE4) : acquiredFmvE4;
  const raw = (base * (10_000 - plan.discountBps)) / 10_000;
  return Math.round(raw / 100) * 100;
}

// --------------------------------------------------------------- the year

                              
               
                                                                                       
                            
                                  
                                     
                        
                                                                                                                                          
                     
                           
                            
                          
                         
                        
                                                                                       
                          
                                                                                                            
                         
                                                                                              
                                 
                                                          
                               
                                                                 
                                
                                                                               
                      
 

export function yearSummary(
  year        ,
  lots                  ,
  plans                   ,
  sales                   ,
  marginalBps        ,
  supplementalBps = 2200,
)              {
  const lotById = new Map(lots.map((l) => [l.id, l]));
  const planById = new Map(plans.map((p) => [p.id, p]));
  const dispositions                              = [];
  for (const s of sales) {
    if (!s.saleDate.startsWith(year)) continue;
    for (const d of disposeSale(s, lotById, planById)) {
      dispositions.push({ ...d, saleId: s.id, saleDate: s.saleDate, planId: lotById.get(d.lotId)?.planId ?? '' });
    }
  }
  const sum = (f                            , only                              ) => dispositions.filter((d) => !only || only(d)).reduce((t, d) => t + f(d), 0);

  const vests = lots
    .filter((l) => l.kind === 'rsu' && l.acquiredDate.startsWith(year))
    .map((l) => ({
      lotId: l.id,
      planId: l.planId,
      date: l.acquiredDate,
      incomeCents: valueCents(l.acquiredFmvE4, l.sharesE4),
      withheldValueCents: valueCents(l.acquiredFmvE4, l.withheldE4),
    }));
  const rsuIncome = vests.reduce((t, v) => t + v.incomeCents, 0);
  const at22 = Math.round((rsuIncome * supplementalBps) / 10_000);
  const atMarginal = Math.round((rsuIncome * marginalBps) / 10_000);

  const proceeds = sum((d) => d.proceedsCents);
  const reported = (d             ) => d.brokerBasisCents !== null;
  const broker = sum((d) => d.brokerBasisCents ?? 0);
  return {
    year,
    dispositions,
    esppOrdinaryCents: sum((d) => d.ordinaryCents),
    qualifyingOrdinaryCents: sum((d) => d.ordinaryCents, (d) => d.kind === 'qualifying'),
    disqualifyingOrdinaryCents: sum((d) => d.ordinaryCents, (d) => d.kind === 'disqualifying'),
    proceedsCents: proceeds,
    needsBox1e: dispositions.filter((d) => !reported(d)).length,
    brokerBasisCents: broker,
    correctBasisCents: sum((d) => d.correctBasisCents),
    adjustmentCents: sum((d) => d.adjustmentCents ?? 0),
    shortGainCents: sum((d) => d.gainCents, (d) => d.term === 'short'),
    longGainCents: sum((d) => d.gainCents, (d) => d.term === 'long'),
    brokerGainCents: sum((d) => d.proceedsCents, reported) - broker,
    vests,
    rsuIncomeCents: rsuIncome,
    rsuSharesWithheldCents: vests.reduce((t, v) => t + v.withheldValueCents, 0),
    rsuWithheldAt22Cents: at22,
    rsuTaxAtMarginalCents: atMarginal,
    rsuGapCents: atMarginal - at22,
  };
}

/** Years that have a sale or a vest, newest first, always including the given one. */
export function activeYears(lots                  , sales                   , current        )           {
  const ys = new Set        ([current]);
  for (const s of sales) ys.add(s.saleDate.slice(0, 4));
  for (const l of lots) if (l.kind === 'rsu') ys.add(l.acquiredDate.slice(0, 4));
  return [...ys].sort().reverse();
}

/**
 * The year the Year screen opens on, until one is picked, from the years it
 * shows (newest first): the newest with a sale. With nothing sold, the newest
 * with a vest that has happened, so in January the RSUs that vested last year
 * are there and not an empty new year.
 */
export function openingYear(years                   , lots                  , sales                   , current        )         {
  const sold = years.find((y) => sales.some((s) => s.saleDate.startsWith(y)));
  return sold ?? years.find((y) => y <= current && lots.some((l) => l.kind === 'rsu' && l.acquiredDate.startsWith(y))) ?? current;
}
