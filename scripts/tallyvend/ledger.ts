/**
 * The route ledger: what each machine made, after product, card fees and the
 * site owner's cut.
 *
 * Pure: no React, no React Native, no database. Screens map rows into the
 * types below and read numbers back out. Tested with node --test.
 *
 * The decisions, in one place:
 *
 * - **Months are calendar months of the visit date.** A collection belongs to
 *   the month of the stop it was counted at. Site owners are paid by the month,
 *   so every commission is worked out per machine per month.
 * - **Product cost is what went in.** A restock line costs `qty × unit cost`
 *   at the price paid then. Units pulled as expired are shown as spoilage, but
 *   they are not subtracted a second time: the replacements loaded for them are
 *   already in the restock cost. (Counting both would charge a stale bag of
 *   chips twice.)
 * - **Card fees** are the reader's share of card sales: `card × rate`, rounded
 *   once per machine-month.
 * - **Commission kinds**, as site contracts write them:
 *   - `pct_gross`: a share of everything the machine took in, cash plus card.
 *   - `pct_net`: a share of sales after card fees.
 *   - `flat_monthly`: rent for the site, per calendar month, from the month of
 *     the site's first visit through the month asked about. It is split evenly
 *     across the machines standing there that month (leftover cents go to the
 *     first machines in route order), so the machines add back up to the rent.
 *   - `none`.
 * - **Profit** = cash + card − card fees − product cost − commission.
 * - All money is integer cents; rates are basis points (1250 = 12.50%).
 */
import { roundCents } from './money.ts';

export type CommissionKind = 'pct_gross' | 'pct_net' | 'flat_monthly' | 'none';

export interface Terms {
  kind: CommissionKind;
  /** Basis points, for the two percent kinds. */
  bps: number;
  /** Cents per month, for flat rent. */
  flatCents: number;
  /** The card reader's cut of card sales, basis points. */
  cardFeeBps: number;
}

export interface LineIn {
  productId: string;
  qty: number;
  spoiled: number;
  unitCostCents: number;
  unitPriceCents: number;
}

export interface VisitIn {
  id: string;
  machineId: string;
  /** YYYY-MM-DD */
  on: string;
  cashCents: number;
  cardCents: number;
  meterCents: number | null;
  /** Tie-break for two stops on one day (ISO time the row was created). */
  createdAt?: string;
  lines: LineIn[];
}

export interface MachineIn {
  id: string;
  locationId: string;
  label: string;
  routeOrder: number;
  meterStartCents: number | null;
  /** YYYY-MM-DD the machine was added; it shares a site's rent from that month (or its first visit, if earlier). */
  addedOn: string;
}

export interface LocationIn {
  id: string;
  name: string;
  terms: Terms;
}

/** One machine in one calendar month. */
export interface MachineMonth {
  machineId: string;
  locationId: string;
  /** YYYY-MM */
  month: string;
  visits: number;
  cashCents: number;
  cardCents: number;
  grossCents: number;
  cardFeeCents: number;
  productCostCents: number;
  spoiledCostCents: number;
  /** What the commission was worked out on: gross, gross after card fees, or 0 for rent and none. */
  basisCents: number;
  commissionCents: number;
  profitCents: number;
}

export type Totals = Omit<MachineMonth, 'machineId' | 'locationId' | 'month' | 'basisCents'>;

// ------------------------------------------------------------------ months

/** "2026-12-16" -> "2026-12". */
export function monthOf(date: string): string {
  return date.slice(0, 7);
}

/** The month after "2026-12" is "2027-01". */
export function nextMonth(month: string): string {
  const y = Number(month.slice(0, 4));
  const m = Number(month.slice(5, 7));
  return m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, '0')}`;
}

/** Every month from `from` to `to`, both included; empty if `from` is later. */
export function monthsBetween(from: string, to: string): string[] {
  const out: string[] = [];
  for (let m = from; m <= to && out.length < 1200; m = nextMonth(m)) out.push(m);
  return out;
}

/** "2026-12" -> "December 2026". */
export function monthLabel(month: string): string {
  const names = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const m = Number(month.slice(5, 7));
  return `${names[m - 1] ?? month} ${month.slice(0, 4)}`;
}

/** Whole days from a to b (YYYY-MM-DD), counted on the calendar, not the clock. */
export function daysBetween(a: string, b: string): number {
  const t = (s: string) => Date.UTC(Number(s.slice(0, 4)), Number(s.slice(5, 7)) - 1, Number(s.slice(8, 10)));
  return Math.round((t(b) - t(a)) / 86_400_000);
}

// ------------------------------------------------------------------- money

/** Basis points of an amount, rounded once to a whole cent. */
export function shareOf(cents: number, bps: number): number {
  return roundCents((cents * bps) / 10_000);
}

/** Split `total` cents into `n` parts that add back up exactly; earlier parts take the leftover cents. */
export function splitEvenly(total: number, n: number): number[] {
  if (n <= 0) return [];
  const base = Math.trunc(total / n);
  let left = total - base * n;
  return Array.from({ length: n }, () => {
    if (left > 0) {
      left -= 1;
      return base + 1;
    }
    return base;
  });
}

export function lineCost(l: LineIn): number {
  return l.qty * l.unitCostCents;
}

export function lineSpoiledCost(l: LineIn): number {
  return l.spoiled * l.unitCostCents;
}

// ------------------------------------------------------------------ ledger

/** Visits in a stable order: by date, then by when they were entered. */
export function sortVisits<V extends VisitIn>(visits: readonly V[]): V[] {
  return [...visits].sort((a, b) => (a.on === b.on ? (a.createdAt ?? '').localeCompare(b.createdAt ?? '') : a.on.localeCompare(b.on)));
}

/**
 * Every machine-month for one site, from the month of its first visit through
 * `untilMonth`. Months with no visits still appear when the site charges rent,
 * because rent is owed whether or not anyone came by.
 */
export function locationLedger(loc: LocationIn, machines: readonly MachineIn[], visits: readonly VisitIn[], untilMonth: string): MachineMonth[] {
  const here = [...machines].filter((m) => m.locationId === loc.id).sort((a, b) => a.routeOrder - b.routeOrder || a.id.localeCompare(b.id));
  const ids = new Set(here.map((m) => m.id));
  const mine = visits.filter((v) => ids.has(v.machineId));
  if (mine.length === 0) return [];

  const firstMonth = mine.reduce((min, v) => (monthOf(v.on) < min ? monthOf(v.on) : min), monthOf(mine[0]!.on));
  const lastVisitMonth = mine.reduce((max, v) => (monthOf(v.on) > max ? monthOf(v.on) : max), firstMonth);
  const months = loc.terms.kind === 'flat_monthly' ? monthsBetween(firstMonth, untilMonth > lastVisitMonth ? untilMonth : lastVisitMonth) : [];

  // Per machine-month sums of the raw numbers.
  const key = (machineId: string, month: string) => `${machineId}|${month}`;
  const sums = new Map<string, { visits: number; cash: number; card: number; cost: number; spoiled: number }>();
  for (const v of mine) {
    const k = key(v.machineId, monthOf(v.on));
    const s = sums.get(k) ?? { visits: 0, cash: 0, card: 0, cost: 0, spoiled: 0 };
    s.visits += 1;
    s.cash += v.cashCents;
    s.card += v.cardCents;
    for (const l of v.lines) {
      s.cost += lineCost(l);
      s.spoiled += lineSpoiledCost(l);
    }
    sums.set(k, s);
  }

  // When each machine starts sharing the site's rent.
  const firstVisit = new Map<string, string>();
  for (const v of mine) {
    const m = monthOf(v.on);
    const seen = firstVisit.get(v.machineId);
    if (!seen || m < seen) firstVisit.set(v.machineId, m);
  }
  const activeFrom = (m: MachineIn) => {
    const added = monthOf(m.addedOn);
    const fv = firstVisit.get(m.id);
    return fv && fv < added ? fv : added;
  };

  // Rent shares per machine-month.
  const rent = new Map<string, number>();
  for (const month of months) {
    const standing = here.filter((m) => activeFrom(m) <= month);
    const parts = splitEvenly(loc.terms.flatCents, standing.length);
    standing.forEach((m, i) => rent.set(key(m.id, month), parts[i] ?? 0));
  }

  const keys = new Set([...sums.keys(), ...rent.keys()]);
  const rows: MachineMonth[] = [];
  for (const k of keys) {
    const [machineId, month] = k.split('|') as [string, string];
    const s = sums.get(k) ?? { visits: 0, cash: 0, card: 0, cost: 0, spoiled: 0 };
    const gross = s.cash + s.card;
    const cardFee = shareOf(s.card, loc.terms.cardFeeBps);
    let basis = 0;
    let commission = 0;
    if (loc.terms.kind === 'pct_gross') {
      basis = gross;
      commission = shareOf(basis, loc.terms.bps);
    } else if (loc.terms.kind === 'pct_net') {
      basis = gross - cardFee;
      commission = shareOf(basis, loc.terms.bps);
    } else if (loc.terms.kind === 'flat_monthly') {
      commission = rent.get(k) ?? 0;
    }
    rows.push({
      machineId,
      locationId: loc.id,
      month,
      visits: s.visits,
      cashCents: s.cash,
      cardCents: s.card,
      grossCents: gross,
      cardFeeCents: cardFee,
      productCostCents: s.cost,
      spoiledCostCents: s.spoiled,
      basisCents: basis,
      commissionCents: commission,
      profitCents: gross - cardFee - s.cost - commission,
    });
  }
  const order = new Map(here.map((m, i) => [m.id, i]));
  return rows.sort((a, b) => a.month.localeCompare(b.month) || (order.get(a.machineId) ?? 0) - (order.get(b.machineId) ?? 0));
}

/** The whole route's ledger: every site's machine-months. */
export function routeLedger(locations: readonly LocationIn[], machines: readonly MachineIn[], visits: readonly VisitIn[], untilMonth: string): MachineMonth[] {
  return locations.flatMap((l) => locationLedger(l, machines, visits, untilMonth));
}

export const ZERO: Totals = {
  visits: 0,
  cashCents: 0,
  cardCents: 0,
  grossCents: 0,
  cardFeeCents: 0,
  productCostCents: 0,
  spoiledCostCents: 0,
  commissionCents: 0,
  profitCents: 0,
};

/** Add up any slice of the ledger. */
export function sum(rows: readonly MachineMonth[]): Totals {
  const t = { ...ZERO };
  for (const r of rows) {
    t.visits += r.visits;
    t.cashCents += r.cashCents;
    t.cardCents += r.cardCents;
    t.grossCents += r.grossCents;
    t.cardFeeCents += r.cardFeeCents;
    t.productCostCents += r.productCostCents;
    t.spoiledCostCents += r.spoiledCostCents;
    t.commissionCents += r.commissionCents;
    t.profitCents += r.profitCents;
  }
  return t;
}

// ------------------------------------------------------------------- rates

/** "12.5", "12,5 %" -> 1250 basis points. Empty -> 0. Not a percentage from 0 to 100 -> NaN. */
export function parsePercent(input: string): number {
  const s = input.trim().replace('%', '').replace(',', '.').trim();
  if (s === '') return 0;
  if (!/^\d*\.?\d+$|^\d+\.$/.test(s)) return Number.NaN;
  const n = Number(s);
  if (!Number.isFinite(n) || n < 0 || n > 100) return Number.NaN;
  return Math.round(n * 100);
}

/** 1250 -> "12.5%". */
export function formatPercent(bps: number): string {
  const n = bps / 100;
  return `${Number.isInteger(n) ? n : Number(n.toFixed(2))}%`;
}

/** 1250 -> "12.5" for an edit field. */
export function bpsToInput(bps: number): string {
  if (!bps) return '';
  const n = bps / 100;
  return String(Number.isInteger(n) ? n : Number(n.toFixed(2)));
}

/** The contract, in words, for a statement or a list row. */
export function describeTerms(t: Terms, money: (cents: number) => string): string {
  switch (t.kind) {
    case 'pct_gross':
      return `${formatPercent(t.bps)} of gross sales`;
    case 'pct_net':
      return `${formatPercent(t.bps)} of sales after card fees`;
    case 'flat_monthly':
      return `${money(t.flatCents)} a month`;
    default:
      return 'No commission';
  }
}
