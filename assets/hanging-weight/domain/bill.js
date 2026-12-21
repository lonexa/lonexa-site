// The app's src/domain/bill.ts with type annotations stripped by
// scripts/hanging-weight-calculator.mjs. Do not edit.
/**
 * One share's bill, worked out from the animal's hanging weight. Pure: no
 * React, no database. Cents and hundredths of a pound throughout.
 */
import { lb, money } from './numbers.js';
import { fractionText, WHOLE } from './shares.js';

/** Who pays the processor, and so whether its charges belong on the bill. */
                                                            

                           
                                                                    
                            
                  
                       
                    
                                   
                        
                           
                     
                      
 

                          
                
                                                                             
                               
                                                                                
                           
                
                    
 

                            
                 
                                         
 

                       
                
              
                
 

                       
                                                                                                       
                                      
                         
                
                                                                   
                       
                                                                                                    
                             
                   
                   
               
                                                   
                         
                            
                                                 
                                        
 

const part = (n        , units        ) => Math.round((n * units) / WHOLE);
const byWeight = (lb100        , rate        ) => Math.round((lb100 * rate) / 100);

/** The weight to bill from: the real one, or the live weight times the farmer's own percentage. */
export function weightFor(a          )                                              {
  if (a.hangingLb !== null) return { basis: 'hanging', lb: a.hangingLb };
  if (a.liveLb !== null) return { basis: 'guess', lb: Math.round((a.liveLb * a.hangingPct) / 100) };
  return { basis: 'none', lb: null };
}

export function tally(payments                      )                                                       {
  let deposits = 0;
  let rest = 0;
  for (const p of payments) {
    if (p.kind === 'deposit') deposits += p.amount;
    else rest += p.kind === 'refund' ? -p.amount : p.amount;
  }
  return { deposits, payments: rest, paid: deposits + rest };
}

export function billFor(a          , s         , payments                       = [])       {
  const w = weightFor(a);
  const shareLb = w.lb === null ? null : part(w.lb, s.units);
  const rate = s.ownPricePerLb ?? a.pricePerLb;
  const size = fractionText(s.units);
  const lines         = [];
  let waitingFor                     = null;

  if (s.flatPrice !== null) lines.push({ label: 'Agreed price', how: `for the ${size === 'whole' ? 'whole animal' : `${size} share`}`, cents: s.flatPrice });
  else if (rate === null) waitingFor = 'price';
  else if (shareLb === null) waitingFor = 'weight';
  else lines.push({ label: 'Meat', how: `${lb(shareLb)} hanging × ${money(rate)}`, cents: byWeight(shareLb, rate) });

  const fees         = [];
  let feesKnown = true;
  if (a.killFee) fees.push({ label: 'Kill fee', how: size === 'whole' ? '' : `${size} of ${money(a.killFee)}`, cents: part(a.killFee, s.units) });
  if (a.cutWrapPerLb) {
    if (shareLb === null) feesKnown = false;
    else fees.push({ label: 'Cut and wrap', how: `${lb(shareLb)} × ${money(a.cutWrapPerLb)}`, cents: byWeight(shareLb, a.cutWrapPerLb) });
  }
  if (a.otherFees) fees.push({ label: 'Other processor charges', how: size === 'whole' ? '' : `${size} of ${money(a.otherFees)}`, cents: part(a.otherFees, s.units) });

  if (a.processorPaidBy === 'farm') {
    lines.push(...fees);
    if (!feesKnown && waitingFor === null) waitingFor = 'weight';
  }
  if (s.extra) lines.push({ label: s.extraNote || 'Extra', how: '', cents: s.extra });

  const sum = (ls        ) => ls.reduce((n, l) => n + l.cents, 0);
  const total = waitingFor === null ? sum(lines) : null;
  const t = tally(payments);
  return {
    basis: w.basis,
    shareLb,
    lines,
    total,
    toProcessor: a.processorPaidBy === 'buyer' && feesKnown && fees.length > 0 ? sum(fees) : null,
    ...t,
    balance: total === null ? null : total - t.paid,
    takeHomeLb: shareLb === null ? null : Math.round((shareLb * a.takeHomePct) / 100),
    waitingFor,
  };
}
