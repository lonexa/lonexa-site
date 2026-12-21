/**
 * One share's bill, worked out from the animal's hanging weight. Pure: no
 * React, no database. Cents and hundredths of a pound throughout.
 */
import { lb, money } from './numbers.ts';
import { fractionText, WHOLE } from './shares.ts';

/** Who pays the processor, and so whether its charges belong on the bill. */
export type ProcessorPaidBy = 'farm' | 'buyer' | 'included';

export interface AnimalIn {
  /** Price per hanging pound, in cents; null until it's decided. */
  pricePerLb: number | null;
  killFee: number;
  cutWrapPerLb: number;
  otherFees: number;
  processorPaidBy: ProcessorPaidBy;
  liveLb: number | null;
  hangingLb: number | null;
  hangingPct: number;
  takeHomePct: number;
}

export interface ShareIn {
  units: number;
  /** This buyer's own price per pound, when it differs from the animal's. */
  ownPricePerLb: number | null;
  /** An agreed price for the share whatever it weighs. Wins over both rates. */
  flatPrice: number | null;
  extra: number;
  extraNote: string;
}

export interface PaymentIn {
  amount: number;
  kind: 'deposit' | 'payment' | 'refund';
}

export interface Line {
  label: string;
  how: string;
  cents: number;
}

export interface Bill {
  /** 'hanging' once the processor has weighed it, 'guess' from a live weight, 'none' before either. */
  basis: 'hanging' | 'guess' | 'none';
  shareLb: number | null;
  lines: Line[];
  /** Null while something the total depends on isn't known yet. */
  total: number | null;
  /** What this buyer pays the processor themselves; null when that doesn't apply or isn't known. */
  toProcessor: number | null;
  deposits: number;
  payments: number;
  paid: number;
  /** Negative when the buyer has paid too much. */
  balance: number | null;
  takeHomeLb: number | null;
  /** What is missing before there is a total. */
  waitingFor: 'weight' | 'price' | null;
}

const part = (n: number, units: number) => Math.round((n * units) / WHOLE);
const byWeight = (lb100: number, rate: number) => Math.round((lb100 * rate) / 100);

/** The weight to bill from: the real one, or the live weight times the farmer's own percentage. */
export function weightFor(a: AnimalIn): { basis: Bill['basis']; lb: number | null } {
  if (a.hangingLb !== null) return { basis: 'hanging', lb: a.hangingLb };
  if (a.liveLb !== null) return { basis: 'guess', lb: Math.round((a.liveLb * a.hangingPct) / 100) };
  return { basis: 'none', lb: null };
}

export function tally(payments: readonly PaymentIn[]): { deposits: number; payments: number; paid: number } {
  let deposits = 0;
  let rest = 0;
  for (const p of payments) {
    if (p.kind === 'deposit') deposits += p.amount;
    else rest += p.kind === 'refund' ? -p.amount : p.amount;
  }
  return { deposits, payments: rest, paid: deposits + rest };
}

export function billFor(a: AnimalIn, s: ShareIn, payments: readonly PaymentIn[] = []): Bill {
  const w = weightFor(a);
  const shareLb = w.lb === null ? null : part(w.lb, s.units);
  const rate = s.ownPricePerLb ?? a.pricePerLb;
  const size = fractionText(s.units);
  const lines: Line[] = [];
  let waitingFor: Bill['waitingFor'] = null;

  if (s.flatPrice !== null) lines.push({ label: 'Agreed price', how: `for the ${size === 'whole' ? 'whole animal' : `${size} share`}`, cents: s.flatPrice });
  else if (rate === null) waitingFor = 'price';
  else if (shareLb === null) waitingFor = 'weight';
  else lines.push({ label: 'Meat', how: `${lb(shareLb)} hanging × ${money(rate)}`, cents: byWeight(shareLb, rate) });

  const fees: Line[] = [];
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

  const sum = (ls: Line[]) => ls.reduce((n, l) => n + l.cents, 0);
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
