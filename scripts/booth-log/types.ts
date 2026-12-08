/**
 * The ledger engine's vocabulary. Interfaces and unions only, no functions.
 *
 * **These are not database tables.** The engine is handed plain objects by a
 * mapping function in `src/db/queries.ts`, so the app's schema can use the
 * app's own nouns and a second app on this engine can use entirely different
 * ones. Nothing here imports drizzle, React, React Native or expo -- the whole
 * point is that `node --test` can run it, because hermesc is blocked on this
 * machine and there is no emulator.
 */
import type { Cents } from './money.ts';
import type { Day, Minutes } from './time.ts';

/** One market or fair, with what it cost to be there. */
export interface ShowInput {
  id: string;
  name: string;
  startsOn: Day;
  endsOn: Day;
  boothFeeCents: Cents;
  travelCents: Cents;
  minutes: Minutes;
}

/**
 * One sale, with price and cost as they were at the moment of sale.
 *
 * `unitCostCents` is a snapshot, not a lookup. See `sale` in
 * `src/db/schema.ts` for why the distinction is the whole ballgame.
 */
export interface SaleLine {
  id: string;
  showId: string;
  productId: string;
  productName: string;
  qty: number;
  unitPriceCents: Cents;
  unitCostCents: Cents;
  method: PaymentMethod;
}

export type PaymentMethod = 'cash' | 'card' | 'other';

/** What went to a show, and what came back. `qtyBack` null means not counted. */
export interface StockLine {
  showId: string;
  productId: string;
  productName: string;
  qtyOut: number;
  qtyBack: number | null;
}

/** Why a row was left out of a total. Reported, never silently dropped. */
export type ExclusionReason =
  | 'wrong-show'
  | 'non-positive-quantity'
  | 'negative-price'
  | 'negative-cost';

export interface Exclusion {
  saleId: string;
  reason: ExclusionReason;
}

/** One product's contribution to a show. */
export interface ProductLine {
  productId: string;
  productName: string;
  qty: number;
  grossCents: Cents;
  cogsCents: Cents;
  /** gross - cogs. Excludes booth fee and travel, which belong to no product. */
  marginCents: Cents;
}

/**
 * The per-show profit and loss. Every field is derived; nothing is stored.
 *
 * The four subtractions are kept as separate fields rather than collapsed into
 * `net`, because the screen has to show the whole derivation. BRIEF.md's
 * promise is "every number traceable to a tap", and a lone net figure is
 * exactly the thing a vendor cannot check.
 */
export interface ShowLedger {
  showId: string;
  showName: string;
  startsOn: Day;
  endsOn: Day;

  grossCents: Cents;
  cogsCents: Cents;
  boothFeeCents: Cents;
  travelCents: Cents;
  /** cogs + boothFee + travel. */
  costsCents: Cents;
  /** gross - costs. Negative is a real and common answer. */
  netCents: Cents;

  minutes: Minutes;
  /** null when no hours were recorded. Never Infinity, never NaN. */
  netPerHourCents: Cents | null;

  unitsSold: number;
  saleCount: number;
  byProduct: ProductLine[];
  byMethod: Record<PaymentMethod, Cents>;
  excluded: Exclusion[];
}

/** One product's count-out against what was recorded as sold. */
export interface ReconciliationLine {
  productId: string;
  productName: string;
  qtyOut: number;
  qtyBack: number | null;
  /** qtyOut - qtyBack, or null while the count-back has not happened. */
  expectedSold: number | null;
  recordedSold: number;
  /** expectedSold - recordedSold. Positive: stock gone with no sale recorded. */
  varianceUnits: number | null;
}

export type ReconciliationStatus = 'not-counted' | 'balanced' | 'short' | 'over';

export interface Reconciliation {
  lines: ReconciliationLine[];
  status: ReconciliationStatus;
  /** Sum of positive variances: units that left the table unaccounted for. */
  unaccountedUnits: number;
  /** Retail value of the unaccounted units, as a ceiling on what was missed. */
  unaccountedValueCents: Cents;
  counted: boolean;
}

/** A season: many shows, ranked, with the totals underneath. */
export interface SeasonLedger {
  from: Day;
  to: Day;
  shows: ShowLedger[];
  grossCents: Cents;
  cogsCents: Cents;
  boothFeeCents: Cents;
  travelCents: Cents;
  costsCents: Cents;
  netCents: Cents;
  minutes: Minutes;
  netPerHourCents: Cents | null;
  unitsSold: number;
  /** Highest and lowest net per hour, null when nothing is comparable. */
  bestShowId: string | null;
  worstShowId: string | null;
}
