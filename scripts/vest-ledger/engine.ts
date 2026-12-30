/**
 * The ledger engine. Pure TypeScript: no React, no SQLite, tested with
 * `node --test`. Every rule here is written out, with its irs.gov source, in
 * `rules.ts`.
 *
 * Units: prices and shares are integer ten-thousandths (see units.ts), money
 * is integer cents, rates are basis points.
 */

import { addDays, addYears, daysBetween, maxDate } from './dates.ts';
import { valueCents } from './units.ts';

export type PlanKind = 'espp' | 'rsu';

export interface PlanIn {
  id: string;
  kind: PlanKind;
  employer: string;
  ticker: string | null;
  /** ESPP discount, e.g. 1500 = 15%. 0 for RSU plans. */
  discountBps: number;
  /** ESPP price is the discount off the lower of the offering and purchase values. */
  lookback: boolean;
}

export interface LotIn {
  id: string;
  planId: string;
  kind: PlanKind;
  /** ESPP only: the offering (grant) date and value per share on it. */
  offeringDate: string | null;
  offeringFmvE4: number | null;
  /** ESPP purchase date or RSU vest date. */
  acquiredDate: string;
  /** Value per share on the purchase or vest date. */
  acquiredFmvE4: number;
  /** ESPP price paid per share. 0 for an RSU. */
  pricePaidE4: number;
  /** Shares bought, or shares vested before any were withheld. */
  sharesE4: number;
  /** RSU shares withheld (sold or kept back) for tax. 0 for ESPP. */
  withheldE4: number;
  /**
   * ESPP: the plan's discount when this lot was bought, so a later change to
   * the plan never rewrites an old lot. Null falls back to the plan.
   */
  discountBps: number | null;
}

export interface SaleLotIn {
  lotId: string;
  sharesE4: number;
  /**
   * What Form 1099-B box 1e shows for these shares. Null = nothing typed, which
   * is not the same as a typed 0: an ESPP then uses the price paid x shares, an
   * RSU waits for the figure (see `defaultBrokerBasis`).
   */
  brokerBasisCents: number | null;
}

export interface SaleIn {
  id: string;
  saleDate: string;
  /** Sale price per share. */
  priceE4: number;
  /** Commission and fees for the whole sale, split across its lots by shares. */
  feesCents: number;
  lots: SaleLotIn[];
}

// ------------------------------------------------------------------ clocks

/** Shares received and kept: bought, or vested minus withheld. */
export function keptShares(lot: LotIn): number {
  return Math.max(0, lot.sharesE4 - (lot.kind === 'rsu' ? lot.withheldE4 : 0));
}

/**
 * First day an ESPP sale is a qualifying disposition (Pub 525: after both the
 * 2 years from grant and the 1 year from transfer). Null for RSUs, which have
 * no such test, and for an ESPP lot missing its offering date.
 */
export function qualifyingDate(lot: LotIn): string | null {
  if (lot.kind !== 'espp' || !lot.offeringDate) return null;
  return addDays(maxDate(addYears(lot.offeringDate, 2), addYears(lot.acquiredDate, 1)), 1);
}

/**
 * First day a sale is long term (i8949: held more than 1 year, counting from
 * the day after acquisition and including the sale day).
 */
export function longTermDate(acquiredDate: string): string {
  return addDays(addYears(acquiredDate, 1), 1);
}

export function isQualifying(lot: LotIn, saleDate: string): boolean {
  const q = qualifyingDate(lot);
  return q !== null && saleDate >= q;
}

// ------------------------------------------------------------ dispositions

export type DispositionKind = 'qualifying' | 'disqualifying' | 'rsu';

export interface Disposition {
  lotId: string;
  kind: DispositionKind;
  term: 'short' | 'long';
  sharesE4: number;
  /** Sale price x shares, minus this lot's share of the fees. */
  proceedsCents: number;
  /** Taxed as pay because of this sale. RSU: 0 (it was taxed at vest). */
  ordinaryCents: number;
  /** Price paid plus the ordinary income (ESPP), or value at vest (RSU). */
  correctBasisCents: number;
  /** What the 1099-B reports. Null = an RSU sale whose box 1e hasn't been typed. */
  brokerBasisCents: number | null;
  /** Form 8949 column (g): reported basis minus correct basis. Negative when the broker's basis is too low. Null with brokerBasisCents. */
  adjustmentCents: number | null;
  /** Capital gain or loss: proceeds minus the correct basis. */
  gainCents: number;
}

/** Shown wherever an RSU sale has no 1099-B figure, so no adjustment can be worked out. */
export const NEEDS_BOX_1E = 'needs box 1e';

/**
 * The broker's usual 1099-B basis when none is typed. ESPP: the price paid.
 * RSU: null, because brokers differ. From the 2025 Form 1099-B, E*TRADE's basis
 * for RSUs with no purchase price already includes the income taxed at vest;
 * Fidelity's shows the purchase price only (both read 2026-12-28).
 */
export function defaultBrokerBasis(lot: LotIn, sharesE4: number): number | null {
  return lot.kind === 'rsu' ? null : valueCents(lot.pricePaidE4, sharesE4);
}

/** The column (g) total of a sale, or null while any of its lines still needs box 1e. */
export function totalAdjustment(ds: readonly Pick<Disposition, 'adjustmentCents'>[]): number | null {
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
export function grantDiscountE4(lot: LotIn, plan: Pick<PlanIn, 'discountBps'> | undefined): number {
  const bps = lot.discountBps ?? plan?.discountBps ?? 0;
  return Math.round(((lot.offeringFmvE4 ?? 0) * bps) / 10_000);
}

export interface DisposeArgs {
  lot: LotIn;
  plan?: Pick<PlanIn, 'discountBps'>;
  sharesE4: number;
  saleDate: string;
  salePriceE4: number;
  feesCents?: number;
  brokerBasisCents?: number | null;
  /** Override the per-share discount at grant (a plan with a fixed option price). */
  grantDiscountE4?: number;
}

export function dispose(a: DisposeArgs): Disposition {
  const { lot, sharesE4, saleDate, salePriceE4 } = a;
  const fees = a.feesCents ?? 0;
  const proceeds = valueCents(salePriceE4, sharesE4) - fees;
  const paid = valueCents(lot.pricePaidE4, sharesE4);
  const term: 'short' | 'long' = saleDate >= longTermDate(lot.acquiredDate) ? 'long' : 'short';

  let kind: DispositionKind;
  let ordinary: number;
  let basis: number;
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
export function splitFees(feesCents: number, parts: readonly number[]): number[] {
  const total = parts.reduce((s, p) => s + p, 0);
  if (total <= 0) return parts.map(() => 0);
  const out: number[] = [];
  let given = 0;
  parts.forEach((p, i) => {
    const share = i === parts.length - 1 ? feesCents - given : Math.round((feesCents * p) / total);
    out.push(share);
    given += share;
  });
  return out;
}

export function disposeSale(sale: SaleIn, lotById: Map<string, LotIn>, planById: Map<string, PlanIn>): Disposition[] {
  const fees = splitFees(
    sale.feesCents,
    sale.lots.map((l) => l.sharesE4),
  );
  const out: Disposition[] = [];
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
export function remainingByLot(lots: readonly LotIn[], sales: readonly SaleIn[], exceptSaleId?: string): Map<string, number> {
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
export function fifo(lots: readonly LotIn[], remaining: Map<string, number>, wantE4: number): { picks: { lotId: string; sharesE4: number }[]; shortE4: number } {
  const ordered = [...lots].sort((a, b) => (a.acquiredDate === b.acquiredDate ? a.id.localeCompare(b.id) : a.acquiredDate < b.acquiredDate ? -1 : 1));
  const picks: { lotId: string; sharesE4: number }[] = [];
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

export interface LotOutlook {
  lotId: string;
  heldE4: number;
  /** Real basis of the shares held: value at purchase (what a disqualifying sale would use) or value at vest. */
  basisCents: number;
  /** Null for an RSU: brokers differ. */
  brokerBasisCents: number | null;
  valueCents: number | null;
  qualifyingOn: string | null;
  daysToQualifying: number | null;
  longTermOn: string;
  daysToLongTerm: number;
  /** A sale today at the typed price. */
  today: Disposition | null;
  /** ESPP not yet qualifying: the same sale on the qualifying date at the same price. */
  atQualifying: Disposition | null;
}

export function outlook(lot: LotIn, plan: PlanIn | undefined, heldE4: number, today: string, currentPriceE4: number | null): LotOutlook {
  const q = qualifyingDate(lot);
  const lt = longTermDate(lot.acquiredDate);
  const basis = lot.kind === 'rsu' ? valueCents(lot.acquiredFmvE4, heldE4) : valueCents(lot.pricePaidE4, heldE4) + Math.max(0, valueCents(lot.acquiredFmvE4, heldE4) - valueCents(lot.pricePaidE4, heldE4));
  const sell = (on: string) => (currentPriceE4 === null || heldE4 <= 0 ? null : dispose({ lot, plan, sharesE4: heldE4, saleDate: on, salePriceE4: currentPriceE4 }));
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
export function suggestedPrice(plan: Pick<PlanIn, 'discountBps' | 'lookback'>, offeringFmvE4: number | null, acquiredFmvE4: number): number {
  const base = plan.lookback && offeringFmvE4 !== null ? Math.min(offeringFmvE4, acquiredFmvE4) : acquiredFmvE4;
  const raw = (base * (10_000 - plan.discountBps)) / 10_000;
  return Math.round(raw / 100) * 100;
}

// --------------------------------------------------------------- the year

export interface YearSummary {
  year: string;
  dispositions: (Disposition & { saleId: string; saleDate: string; planId: string })[];
  esppOrdinaryCents: number;
  qualifyingOrdinaryCents: number;
  disqualifyingOrdinaryCents: number;
  proceedsCents: number;
  /** RSU lines with no box 1e typed. They count in proceeds, corrected basis and gains, and in none of the three broker figures below. */
  needsBox1e: number;
  brokerBasisCents: number;
  correctBasisCents: number;
  adjustmentCents: number;
  shortGainCents: number;
  longGainCents: number;
  /** Gain the 1099-B alone would show, and how much of it was already taxed as pay. */
  brokerGainCents: number;
  vests: { lotId: string; planId: string; date: string; incomeCents: number; withheldValueCents: number }[];
  rsuIncomeCents: number;
  /** Value of the shares withheld at vest (every tax the employer took, not only federal). */
  rsuSharesWithheldCents: number;
  /** Federal withholding at the 22% supplemental rate. */
  rsuWithheldAt22Cents: number;
  /** Federal tax on the vest income at the rate the user set. */
  rsuTaxAtMarginalCents: number;
  /** Tax at the user's rate minus the 22% withheld. Positive = more is due. */
  rsuGapCents: number;
}

export function yearSummary(
  year: string,
  lots: readonly LotIn[],
  plans: readonly PlanIn[],
  sales: readonly SaleIn[],
  marginalBps: number,
  supplementalBps = 2200,
): YearSummary {
  const lotById = new Map(lots.map((l) => [l.id, l]));
  const planById = new Map(plans.map((p) => [p.id, p]));
  const dispositions: YearSummary['dispositions'] = [];
  for (const s of sales) {
    if (!s.saleDate.startsWith(year)) continue;
    for (const d of disposeSale(s, lotById, planById)) {
      dispositions.push({ ...d, saleId: s.id, saleDate: s.saleDate, planId: lotById.get(d.lotId)?.planId ?? '' });
    }
  }
  const sum = (f: (d: Disposition) => number, only?: (d: Disposition) => boolean) => dispositions.filter((d) => !only || only(d)).reduce((t, d) => t + f(d), 0);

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
  const reported = (d: Disposition) => d.brokerBasisCents !== null;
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
export function activeYears(lots: readonly LotIn[], sales: readonly SaleIn[], current: string): string[] {
  const ys = new Set<string>([current]);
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
export function openingYear(years: readonly string[], lots: readonly LotIn[], sales: readonly SaleIn[], current: string): string {
  const sold = years.find((y) => sales.some((s) => s.saleDate.startsWith(y)));
  return sold ?? years.find((y) => y <= current && lots.some((l) => l.kind === 'rsu' && l.acquiredDate.startsWith(y))) ?? current;
}
