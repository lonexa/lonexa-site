import { roundCents } from './money.ts';

/**
 * The cost of one item. This is the free version's whole answer.
 *
 *   unit cost      = pack price / units in the pack
 *   materials      = sum of (units used x unit cost)
 *   labour         = minutes / 60 x your hourly rate
 *   machine time   = minutes / 60 x your machine rate (blades, mats, power, wear)
 *   recipe cost    = materials + labour + machine time + other costs
 *   cost per item  = recipe cost / items the recipe makes
 *   suggested      = cost per item x (1 + markup %)
 *
 * Deterministic, no estimation. Pure: no React, so node --test covers it.
 */

export interface MaterialPrice {
  /** What the pack, roll or bundle cost, in cents. */
  packPriceCents: number;
  /** How many units are in it (12 sheets, 15 ft, 500 g, 100 blanks). */
  packQty: number;
}

/**
 * Cents per unit, left fractional: a $9.99 pack of 24 stickers is 41.625 cents
 * each, and rounding that to 42 here would add 9 cents to a 24-item batch.
 * Returns 0 for an empty or nonsensical pack rather than Infinity, because a
 * half-typed material must not break every product that uses it.
 */
export function unitCost(m: MaterialPrice): number {
  if (!(m.packQty > 0) || !(m.packPriceCents >= 0)) return 0;
  return m.packPriceCents / m.packQty;
}

export interface Part extends MaterialPrice {
  /** Units of this material the recipe uses. */
  qty: number;
}

export interface Recipe {
  parts: readonly Part[];
  labourMinutes: number;
  machineMinutes: number;
  /** Packaging, a share of a blade, a shipping label: anything per recipe that is not a material. */
  otherCents: number;
  /** How many finished items one run of this recipe makes. At least 1. */
  makes: number;
}

export interface Rates {
  /** What your time is worth per hour, in cents. */
  labourPerHourCents: number;
  /** What an hour of the machine costs you, in cents. */
  machinePerHourCents: number;
}

export interface CostBreakdown {
  /** Per item, fractional cents. Display through formatMoney, which rounds. */
  materials: number;
  labour: number;
  machine: number;
  other: number;
  /** Rounded to a whole cent, once, after the parts are added. */
  perItem: number;
  /** The whole recipe (all `makes` items), rounded once. */
  perRun: number;
}

export function costOf(recipe: Recipe, rates: Rates): CostBreakdown {
  const makes = recipe.makes >= 1 ? recipe.makes : 1;
  const materialsRun = recipe.parts.reduce((sum, p) => sum + (p.qty > 0 ? p.qty * unitCost(p) : 0), 0);
  const labourRun = (Math.max(0, recipe.labourMinutes) / 60) * Math.max(0, rates.labourPerHourCents);
  const machineRun = (Math.max(0, recipe.machineMinutes) / 60) * Math.max(0, rates.machinePerHourCents);
  const otherRun = Math.max(0, recipe.otherCents);
  const run = materialsRun + labourRun + machineRun + otherRun;
  return {
    materials: materialsRun / makes,
    labour: labourRun / makes,
    machine: machineRun / makes,
    other: otherRun / makes,
    perItem: roundCents(run / makes),
    perRun: roundCents(run),
  };
}

/**
 * Cost x (1 + markup). Markup is on cost, the way most craft-pricing guides
 * and spreadsheets state it: 100% markup doubles the cost. (Margin is the other
 * way round, profit / price; see marginPct.)
 */
export function suggestedPrice(costPerItemCents: number, markupPct: number): number {
  return roundCents(costPerItemCents * (1 + Math.max(0, markupPct) / 100));
}

/** Profit as a share of the price. null when the price is zero or unset. */
export function marginPct(priceCents: number, costCents: number): number | null {
  if (!(priceCents > 0)) return null;
  return ((priceCents - costCents) / priceCents) * 100;
}

/** The markup a price represents over cost. null when cost is zero. */
export function markupOf(priceCents: number, costCents: number): number | null {
  if (!(costCents > 0)) return null;
  return ((priceCents - costCents) / costCents) * 100;
}
