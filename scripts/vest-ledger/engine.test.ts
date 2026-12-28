import { test } from 'node:test';
import assert from 'node:assert/strict';

import { activeYears, defaultBrokerBasis, dispose, disposeSale, fifo, keptShares, longTermDate, outlook, qualifyingDate, remainingByLot, splitFees, suggestedPrice, totalAdjustment, yearSummary, type LotIn, type PlanIn, type SaleIn } from './engine.ts';
import { addYears, daysBetween, isIsoDate, spanText } from './dates.ts';
import { formMoney, money, parseBps, parseCents, parseE4, price, shares, valueCents } from './units.ts';

const $ = (d: number) => Math.round(d * 10_000); // dollars -> e4
const sh = (n: number) => Math.round(n * 10_000); // shares -> e4

const espp: PlanIn = { id: 'p1', kind: 'espp', employer: 'ACME', ticker: 'ACME', discountBps: 1500, lookback: true };
const rsuPlan: PlanIn = { id: 'p2', kind: 'rsu', employer: 'ACME', ticker: 'ACME', discountBps: 0, lookback: false };

function esppLot(over: Partial<LotIn> = {}): LotIn {
  return {
    id: 'l1',
    planId: 'p1',
    kind: 'espp',
    offeringDate: '2025-11-30',
    offeringFmvE4: $(100),
    acquiredDate: '2026-05-31',
    acquiredFmvE4: $(118.4),
    pricePaidE4: $(85),
    sharesE4: sh(42),
    withheldE4: 0,
    discountBps: null,
    ...over,
  };
}

// --------------------------------------------------------------- the brief

test("the brief's ACME lot: qualifying date, disqualifying income and basis", () => {
  const lot = esppLot();
  assert.equal(qualifyingDate(lot), '2027-12-01');
  const d = dispose({ lot, plan: espp, sharesE4: sh(42), saleDate: '2026-12-17', salePriceE4: $(120) });
  assert.equal(d.kind, 'disqualifying');
  assert.equal(d.ordinaryCents, 140_280); // $1,402.80
  assert.equal(d.correctBasisCents, 497_280); // $4,972.80
  assert.equal(d.brokerBasisCents, 357_000); // $3,570.00
  assert.equal(d.adjustmentCents, -140_280); // column (g), in parentheses
  assert.equal(d.term, 'short');
});

// ---------------------------------------------------- Pub 525 examples 10/11

// Willow Corporation: option price $20 when the stock was $22 (granted), $23 at
// exercise 18 months later, sold 14 months after that for $30. 100 shares.
const willow = (over: Partial<LotIn> = {}): LotIn =>
  esppLot({ offeringDate: '2023-01-10', offeringFmvE4: $(22), acquiredDate: '2024-07-10', acquiredFmvE4: $(23), pricePaidE4: $(20), sharesE4: sh(100), ...over });

test('Pub 525 example 10: qualifying sale, wages are the discount at grant ($200), capital gain $800', () => {
  const lot = willow();
  const d = dispose({ lot, sharesE4: sh(100), saleDate: '2025-09-10', salePriceE4: $(30), grantDiscountE4: $(2) });
  assert.equal(d.kind, 'qualifying');
  assert.equal(d.ordinaryCents, 20_000);
  assert.equal(d.proceedsCents, 300_000);
  assert.equal(d.correctBasisCents, 220_000);
  assert.equal(d.gainCents, 80_000);
  assert.equal(d.term, 'long');
});

test('Pub 525 example 11: sold 6 months after exercise, wages $300, capital gain $700', () => {
  const lot = willow();
  const d = dispose({ lot, sharesE4: sh(100), saleDate: '2025-01-10', salePriceE4: $(30), grantDiscountE4: $(2) });
  assert.equal(d.kind, 'disqualifying');
  assert.equal(d.ordinaryCents, 30_000);
  assert.equal(d.gainCents, 70_000);
  assert.equal(d.term, 'short');
});

// ------------------------------------------------------------------ clocks

test('qualifying date is one day after the later of grant + 2y and purchase + 1y', () => {
  // purchase + 1y is later here
  assert.equal(qualifyingDate(esppLot({ offeringDate: '2026-01-01', acquiredDate: '2027-06-30' })), '2028-07-01');
  // grant + 2y is later here
  assert.equal(qualifyingDate(esppLot({ offeringDate: '2026-01-01', acquiredDate: '2026-06-30' })), '2028-01-02');
});

test('a sale ON the second anniversary of the grant is still disqualifying; the next day qualifies', () => {
  const lot = esppLot({ offeringDate: '2025-01-15', acquiredDate: '2025-07-15' });
  assert.equal(dispose({ lot, plan: espp, sharesE4: sh(1), saleDate: '2027-01-15', salePriceE4: $(150) }).kind, 'disqualifying');
  assert.equal(dispose({ lot, plan: espp, sharesE4: sh(1), saleDate: '2027-01-16', salePriceE4: $(150) }).kind, 'qualifying');
});

test('29 February rolls forward, never back', () => {
  assert.equal(addYears('2024-02-29', 1), '2025-03-01');
  assert.equal(addYears('2024-02-29', 4), '2028-02-29');
  assert.equal(longTermDate('2024-02-29'), '2025-03-02');
});

test('long term starts the day after the first anniversary', () => {
  assert.equal(longTermDate('2026-03-15'), '2027-03-16');
  const lot = esppLot({ acquiredDate: '2026-03-15' });
  assert.equal(dispose({ lot, sharesE4: sh(1), saleDate: '2027-03-15', salePriceE4: $(100) }).term, 'short');
  assert.equal(dispose({ lot, sharesE4: sh(1), saleDate: '2027-03-16', salePriceE4: $(100) }).term, 'long');
});

test('RSUs have no qualifying date', () => {
  assert.equal(qualifyingDate({ ...esppLot(), kind: 'rsu', offeringDate: null }), null);
});

// ---------------------------------------------------- qualifying sale caps

test('qualifying sale: wages capped by the actual gain when the price fell', () => {
  // grant value $100, 15% -> discount at grant $15/share; paid $85, sold $90 -> gain $5/share
  const lot = esppLot({ offeringDate: '2023-01-01', acquiredDate: '2023-06-30' });
  const d = dispose({ lot, plan: espp, sharesE4: sh(10), saleDate: '2026-01-02', salePriceE4: $(90) });
  assert.equal(d.kind, 'qualifying');
  assert.equal(d.ordinaryCents, 5_000);
  assert.equal(d.correctBasisCents, 90_000);
  assert.equal(d.gainCents, 0);
});

test('qualifying sale at a loss: no wages, a capital loss', () => {
  const lot = esppLot({ offeringDate: '2023-01-01', acquiredDate: '2023-06-30' });
  const d = dispose({ lot, plan: espp, sharesE4: sh(10), saleDate: '2026-01-02', salePriceE4: $(70) });
  assert.equal(d.ordinaryCents, 0);
  assert.equal(d.correctBasisCents, 85_000);
  assert.equal(d.gainCents, -15_000);
  assert.equal(d.adjustmentCents, 0);
});

test('qualifying sale with a big gain: wages are only the discount at grant', () => {
  const lot = esppLot({ offeringDate: '2023-01-01', acquiredDate: '2023-06-30' });
  const d = dispose({ lot, plan: espp, sharesE4: sh(10), saleDate: '2026-01-02', salePriceE4: $(200) });
  assert.equal(d.ordinaryCents, 15_000);
  assert.equal(d.gainCents, 200_000 - 85_000 - 15_000);
});

test("a lot's own discount wins over a later change to the plan", () => {
  const lot = esppLot({ offeringDate: '2023-01-01', acquiredDate: '2023-06-30', discountBps: 1000 });
  const d = dispose({ lot, plan: espp, sharesE4: sh(10), saleDate: '2026-01-02', salePriceE4: $(200) });
  assert.equal(d.ordinaryCents, 10_000);
});

test('disqualifying sale below the purchase value: full spread is still wages, the rest a capital loss', () => {
  const lot = esppLot();
  const d = dispose({ lot, plan: espp, sharesE4: sh(42), saleDate: '2026-08-01', salePriceE4: $(100) });
  assert.equal(d.ordinaryCents, 140_280);
  assert.equal(d.gainCents, 420_000 - 497_280);
});

// --------------------------------------------------------------------- RSU

test('RSU: basis is value at vest x shares sold, nothing more is wages', () => {
  const lot: LotIn = { ...esppLot(), id: 'r1', planId: 'p2', kind: 'rsu', offeringDate: null, offeringFmvE4: null, acquiredFmvE4: $(152.37), pricePaidE4: 0, sharesE4: sh(40), withheldE4: sh(13) };
  assert.equal(keptShares(lot), sh(27));
  const d = dispose({ lot, sharesE4: sh(27), saleDate: '2026-12-01', salePriceE4: $(160) });
  assert.equal(d.kind, 'rsu');
  assert.equal(d.ordinaryCents, 0);
  assert.equal(d.correctBasisCents, 411_399); // 152.37 x 27 = 4,113.99
  assert.equal(d.gainCents, 20_601);
  // A broker that already reports the vest value needs no fix.
  assert.equal(dispose({ lot, sharesE4: sh(27), saleDate: '2026-12-01', salePriceE4: $(160), brokerBasisCents: 411_399 }).adjustmentCents, 0);
});

test('RSU: a blank box 1e gives no adjustment, a typed 0 a full one, a typed full basis none', () => {
  const lot: LotIn = { ...esppLot(), id: 'r1', planId: 'p2', kind: 'rsu', offeringDate: null, offeringFmvE4: null, acquiredFmvE4: $(152.37), pricePaidE4: 0, sharesE4: sh(27) };
  const sell = (brokerBasisCents?: number | null) => dispose({ lot, sharesE4: sh(27), saleDate: '2026-12-01', salePriceE4: $(160), brokerBasisCents });
  for (const blank of [sell(), sell(null)]) {
    assert.equal(blank.brokerBasisCents, null);
    assert.equal(blank.adjustmentCents, null);
    assert.equal(blank.correctBasisCents, 411_399);
    assert.equal(blank.gainCents, 20_601);
  }
  const zero = sell(0);
  assert.deepEqual([zero.brokerBasisCents, zero.adjustmentCents, zero.correctBasisCents, zero.gainCents], [0, -411_399, 411_399, 20_601]);
  const full = sell(411_399);
  assert.deepEqual([full.brokerBasisCents, full.adjustmentCents, full.correctBasisCents, full.gainCents], [411_399, 0, 411_399, 20_601]);
  assert.equal(defaultBrokerBasis(lot, sh(27)), null);
  assert.equal(totalAdjustment([zero, full]), -411_399);
  assert.equal(totalAdjustment([zero, sell(null)]), null);
  assert.equal(outlook(lot, undefined, sh(27), '2026-12-17', $(160)).brokerBasisCents, null);
});

test('ESPP: a blank box 1e is still the price paid, and a typed 0 is still 0', () => {
  const sell = (brokerBasisCents: number | null) => dispose({ lot: esppLot(), plan: espp, sharesE4: sh(42), saleDate: '2026-12-17', salePriceE4: $(120), brokerBasisCents });
  assert.deepEqual([sell(null).brokerBasisCents, sell(null).adjustmentCents], [357_000, -140_280]);
  assert.deepEqual([sell(0).brokerBasisCents, sell(0).adjustmentCents], [0, -497_280]);
  assert.equal(defaultBrokerBasis(esppLot(), sh(42)), 357_000);
});

// ----------------------------------------------------------- fees and FIFO

test('fees split by shares and always add back up', () => {
  assert.deepEqual(splitFees(1000, [1, 1, 1]), [333, 333, 334]);
  assert.deepEqual(splitFees(0, [5, 5]), [0, 0]);
  assert.deepEqual(splitFees(500, [0]), [0]);
  const parts = splitFees(1999, [sh(3.3333), sh(10), sh(0.5)]);
  assert.equal(parts.reduce((a, b) => a + b, 0), 1999);
});

test('fees reduce proceeds, not basis', () => {
  const d = dispose({ lot: esppLot(), plan: espp, sharesE4: sh(42), saleDate: '2026-12-17', salePriceE4: $(120), feesCents: 495 });
  assert.equal(d.proceedsCents, 504_000 - 495);
  assert.equal(d.correctBasisCents, 497_280);
});

test('FIFO takes the oldest lots first and reports a shortfall', () => {
  const a = esppLot({ id: 'a', acquiredDate: '2025-05-31', sharesE4: sh(10) });
  const b = esppLot({ id: 'b', acquiredDate: '2025-11-30', sharesE4: sh(10) });
  const c = esppLot({ id: 'c', acquiredDate: '2026-05-31', sharesE4: sh(10) });
  const left = remainingByLot([a, b, c], [{ id: 's0', saleDate: '2026-01-01', priceE4: $(1), feesCents: 0, lots: [{ lotId: 'a', sharesE4: sh(4), brokerBasisCents: null }] }]);
  assert.equal(left.get('a'), sh(6));
  const r = fifo([c, b, a], left, sh(12.5));
  assert.deepEqual(r.picks, [
    { lotId: 'a', sharesE4: sh(6) },
    { lotId: 'b', sharesE4: sh(6.5) },
  ]);
  assert.equal(r.shortE4, 0);
  assert.equal(fifo([a], left, sh(7)).shortE4, sh(1));
});

test('remaining ignores the sale being edited', () => {
  const a = esppLot({ id: 'a', sharesE4: sh(10) });
  const s: SaleIn = { id: 's1', saleDate: '2026-12-01', priceE4: $(120), feesCents: 0, lots: [{ lotId: 'a', sharesE4: sh(10), brokerBasisCents: null }] };
  assert.equal(remainingByLot([a], [s]).get('a'), 0);
  assert.equal(remainingByLot([a], [s], 's1').get('a'), sh(10));
});

// -------------------------------------------------------------- outlook

test('outlook: countdown, value and the cost of selling before it qualifies', () => {
  const lot = esppLot();
  const o = outlook(lot, espp, sh(42), '2026-12-17', $(120));
  assert.equal(o.qualifyingOn, '2027-12-01');
  assert.equal(o.daysToQualifying, daysBetween('2026-12-17', '2027-12-01'));
  assert.equal(o.valueCents, 504_000);
  assert.equal(o.basisCents, 497_280);
  assert.equal(o.brokerBasisCents, 357_000);
  assert.equal(o.today?.kind, 'disqualifying');
  assert.equal(o.today?.ordinaryCents, 140_280);
  // at the same price on the qualifying date: min($15 x 42, $35 x 42) = $630
  assert.equal(o.atQualifying?.kind, 'qualifying');
  assert.equal(o.atQualifying?.ordinaryCents, 63_000);
});

test('outlook without a typed price still gives the clocks', () => {
  const o = outlook(esppLot(), espp, sh(42), '2026-12-17', null);
  assert.equal(o.today, null);
  assert.equal(o.valueCents, null);
  assert.equal(o.daysToLongTerm, daysBetween('2026-12-17', '2027-06-01'));
});

test('outlook after the qualifying date has nothing left to wait for', () => {
  const o = outlook(esppLot(), espp, sh(42), '2028-01-01', $(120));
  assert.equal(o.daysToQualifying, 0);
  assert.equal(o.atQualifying, null);
  assert.equal(o.today?.kind, 'qualifying');
});

test('suggested price: 15% off, with and without the lookback', () => {
  assert.equal(suggestedPrice({ discountBps: 1500, lookback: true }, $(100), $(118.4)), $(85));
  assert.equal(suggestedPrice({ discountBps: 1500, lookback: true }, $(120), $(100)), $(85));
  assert.equal(suggestedPrice({ discountBps: 1500, lookback: false }, $(100), $(118.4)), $(100.64));
});

// ----------------------------------------------------------------- year

test('year: wages from sales, 8949 totals and the RSU withholding gap', () => {
  const l1 = esppLot();
  const r1: LotIn = { ...esppLot(), id: 'r1', planId: 'p2', kind: 'rsu', offeringDate: null, offeringFmvE4: null, acquiredDate: '2026-03-15', acquiredFmvE4: $(150), pricePaidE4: 0, sharesE4: sh(100), withheldE4: sh(37) };
  const r0: LotIn = { ...r1, id: 'r0', acquiredDate: '2025-12-15' };
  const sales: SaleIn[] = [
    { id: 's1', saleDate: '2026-12-01', priceE4: $(120), feesCents: 0, lots: [{ lotId: 'l1', sharesE4: sh(42), brokerBasisCents: null }] },
    { id: 's2', saleDate: '2026-06-01', priceE4: $(140), feesCents: 0, lots: [{ lotId: 'r1', sharesE4: sh(63), brokerBasisCents: 0 }] },
    { id: 's3', saleDate: '2025-06-01', priceE4: $(140), feesCents: 0, lots: [{ lotId: 'r1', sharesE4: sh(1), brokerBasisCents: 0 }] },
  ];
  const y = yearSummary('2026', [l1, r1, r0], [espp, rsuPlan], sales, 3500);
  assert.equal(y.dispositions.length, 2);
  assert.equal(y.esppOrdinaryCents, 140_280);
  assert.equal(y.disqualifyingOrdinaryCents, 140_280);
  assert.equal(y.qualifyingOrdinaryCents, 0);
  assert.equal(y.brokerBasisCents, 357_000);
  assert.equal(y.correctBasisCents, 497_280 + 945_000);
  assert.equal(y.adjustmentCents, -(140_280 + 945_000));
  assert.equal(y.shortGainCents, 504_000 - 497_280 + (882_000 - 945_000));
  assert.equal(y.rsuIncomeCents, 1_500_000);
  assert.equal(y.rsuSharesWithheldCents, 555_000);
  assert.equal(y.rsuWithheldAt22Cents, 330_000);
  assert.equal(y.rsuTaxAtMarginalCents, 525_000);
  assert.equal(y.rsuGapCents, 195_000);
  assert.deepEqual(activeYears([l1, r1, r0], sales, '2026'), ['2026', '2025']);
});

test('year: RSU lines with a blank box 1e are counted as waiting, not as a 0 basis', () => {
  const rsu: LotIn = { ...esppLot(), id: 'r1', planId: 'p2', kind: 'rsu', offeringDate: null, offeringFmvE4: null, acquiredDate: '2026-03-15', acquiredFmvE4: $(150), pricePaidE4: 0, sharesE4: sh(100) };
  const sale = (id: string, lotId: string, brokerBasisCents: number | null): SaleIn => ({ id, saleDate: '2026-12-01', priceE4: $(160), feesCents: 0, lots: [{ lotId, sharesE4: sh(10), brokerBasisCents }] });
  const year = (...sales: SaleIn[]) => yearSummary('2026', [esppLot(), rsu], [espp, rsuPlan], sales, 3200);
  const only = year(sale('a', 'r1', null));
  assert.deepEqual([only.needsBox1e, only.brokerBasisCents, only.adjustmentCents, only.brokerGainCents], [1, 0, 0, 0]);
  assert.deepEqual([only.proceedsCents, only.correctBasisCents, only.shortGainCents], [160_000, 150_000, 10_000]);
  const mixed = year(sale('a', 'r1', null), sale('b', 'r1', 0), sale('c', 'l1', null));
  assert.equal(mixed.needsBox1e, 1);
  assert.equal(mixed.brokerBasisCents, 85_000);
  assert.equal(mixed.adjustmentCents, -(150_000 + 33_400));
  assert.equal(mixed.brokerGainCents, 160_000 + 160_000 - 85_000);
  assert.equal(mixed.correctBasisCents, 150_000 * 2 + 118_400);
  assert.equal(year(sale('b', 'r1', 0)).needsBox1e, 0);
});

test('sale across two lots gives one disposition each, fees shared', () => {
  const a = esppLot({ id: 'a', sharesE4: sh(10) });
  const b = esppLot({ id: 'b', acquiredDate: '2026-11-30', offeringDate: '2026-06-01', acquiredFmvE4: $(110), pricePaidE4: $(85), sharesE4: sh(10) });
  const ds = disposeSale(
    { id: 's', saleDate: '2026-12-15', priceE4: $(115), feesCents: 100, lots: [{ lotId: 'a', sharesE4: sh(10), brokerBasisCents: null }, { lotId: 'b', sharesE4: sh(10), brokerBasisCents: null }] },
    new Map([['a', a], ['b', b]]),
    new Map([['p1', espp]]),
  );
  assert.equal(ds.length, 2);
  assert.equal(ds[0]!.proceedsCents + ds[1]!.proceedsCents, 230_000 - 100);
  assert.equal(ds[1]!.ordinaryCents, 25_000);
});

// ----------------------------------------------------------------- units

test('parsing and formatting', () => {
  assert.equal(parseE4('118.40'), $(118.4));
  assert.equal(parseE4('$1,118.4'), $(1118.4));
  assert.equal(parseE4('85.3145'), 853_145);
  assert.equal(parseE4('85.31456'), null);
  assert.equal(parseE4('-3'), null);
  assert.equal(parseE4(''), null);
  assert.equal(parseCents('4.95'), 495);
  assert.equal(parseCents('4.955'), null);
  assert.equal(parseBps('15'), 1500);
  assert.equal(parseBps('12.5%'), 1250);
  assert.equal(parseBps('101'), null);
  assert.equal(money(140_280), '$1,402.80');
  assert.equal(money(-5), '-$0.05');
  assert.equal(formMoney(-140_280), '(1,402.80)');
  assert.equal(price(853_145), '$85.3145');
  assert.equal(price(850_000), '$85.00');
  assert.equal(price(851_000), '$85.10');
  assert.equal(shares(421_250), '42.125');
  assert.equal(shares(420_000), '42');
  assert.equal(valueCents(853_145, 421_250), Math.round(85.3145 * 42.125 * 100));
  assert.equal(isIsoDate('2026-02-29'), false);
  assert.equal(isIsoDate('2028-02-29'), true);
  assert.equal(spanText(400), '1 yr 35 days');
  assert.equal(spanText(1), '1 day');
});
