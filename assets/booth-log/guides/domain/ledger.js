// Booth Log src/domain/ledger.ts with type annotations stripped by
// scripts/booth-log-guides.mjs. Do not edit; edit the app and re-run it.
/**
 * The arithmetic Booth Log exists to do.
 *
 *     gross     = sum of qty x price, at the price actually charged
 *     cogs      = sum of qty x cost,  at the cost frozen when it sold
 *     costs     = cogs + booth fee + travel
 *     net       = gross - costs
 *     net/hour  = net x 60 / minutes worked
 *
 * That is the whole engine. It is not complicated, and that is the point: a
 * vendor can check it by hand, which is what makes the answer trustworthy
 * enough to plan a season around.
 */
import { divideCents, sumCents } from './money.js';
                                        
import { compareDays, within } from './time.js';
                                     
             
            
                
              
                 
                     
                       
           
               
            
             
            
                    

const METHODS                  = ['cash', 'card', 'other'];

function emptyByMethod()                               {
  return { cash: 0, card: 0, other: 0 };
}

/**
 * Settle one show: turn its sales into a profit and loss.
 *
 * Sales that cannot be counted come back in `excluded` with a reason rather
 * than being dropped. A vendor whose gross looks low needs to know that three
 * rows were skipped and why; a total that quietly disagrees with the list it
 * came from is worse than no total at all.
 */
export function settleShow(show           , sales                     )             {
  const excluded              = [];
  const counted             = [];

  for (const sale of sales) {
    if (sale.showId !== show.id) {
      excluded.push({ saleId: sale.id, reason: 'wrong-show' });
      continue;
    }
    if (!Number.isFinite(sale.qty) || sale.qty <= 0) {
      excluded.push({ saleId: sale.id, reason: 'non-positive-quantity' });
      continue;
    }
    if (sale.unitPriceCents < 0) {
      excluded.push({ saleId: sale.id, reason: 'negative-price' });
      continue;
    }
    if (sale.unitCostCents < 0) {
      excluded.push({ saleId: sale.id, reason: 'negative-cost' });
      continue;
    }
    counted.push(sale);
  }

  const grossCents = sumCents(counted.map((s) => s.qty * s.unitPriceCents));
  const cogsCents = sumCents(counted.map((s) => s.qty * s.unitCostCents));
  const costsCents = cogsCents + show.boothFeeCents + show.travelCents;
  const netCents = grossCents - costsCents;

  const byMethod = emptyByMethod();
  for (const s of counted) byMethod[s.method] += s.qty * s.unitPriceCents;

  return {
    showId: show.id,
    showName: show.name,
    startsOn: show.startsOn,
    endsOn: show.endsOn,
    grossCents,
    cogsCents,
    boothFeeCents: show.boothFeeCents,
    travelCents: show.travelCents,
    costsCents,
    netCents,
    minutes: show.minutes,
    netPerHourCents: netPerHour(netCents, show.minutes),
    unitsSold: counted.reduce((n, s) => n + s.qty, 0),
    saleCount: counted.length,
    byProduct: groupByProduct(counted),
    byMethod,
    excluded,
  };
}

/**
 * Net per hour, or null when no hours were recorded.
 *
 * Zero minutes is the default state of a show nobody has settled yet, so this
 * runs on zero constantly. Dividing anyway yields Infinity, or NaN when net is
 * also zero, and both render as garbage beside a real currency figure.
 */
export function netPerHour(netCents       , minutes        )               {
  if (!Number.isFinite(minutes) || minutes <= 0) return null;
  return divideCents(netCents * 60, minutes);
}

function groupByProduct(sales                     )                {
  const byId = new Map                     ();
  for (const s of sales) {
    const gross = s.qty * s.unitPriceCents;
    const cogs = s.qty * s.unitCostCents;
    const found = byId.get(s.productId);
    if (found) {
      found.qty += s.qty;
      found.grossCents += gross;
      found.cogsCents += cogs;
      found.marginCents += gross - cogs;
    } else {
      byId.set(s.productId, {
        productId: s.productId,
        productName: s.productName,
        qty: s.qty,
        grossCents: gross,
        cogsCents: cogs,
        marginCents: gross - cogs,
      });
    }
  }
  return [...byId.values()].sort((a, b) => b.marginCents - a.marginCents);
}

/**
 * Compare what was packed against what was rung up.
 *
 * This is the check a spreadsheet cannot do while the vendor is still at the
 * table. It reports the variance and stops: a gap means either a sale nobody
 * recorded or a miscount, and the app has no way to tell which. Saying so is
 * the honest output; guessing would put a number next to a word like
 * "shrinkage" that the vendor would then believe.
 *
 * Products not yet counted back in are `null`, never zero -- otherwise every
 * show that has not been packed down reports its whole stock as missing.
 */
export function reconcileStock(
  stock                      ,
  sales                     ,
  priceLookup                             = new Map(),
)                 {
  const soldByProduct = new Map                ();
  for (const s of sales) {
    if (!Number.isFinite(s.qty) || s.qty <= 0) continue;
    soldByProduct.set(s.productId, (soldByProduct.get(s.productId) ?? 0) + s.qty);
  }

  const lines                       = stock.map((line) => {
    const recordedSold = soldByProduct.get(line.productId) ?? 0;
    const expectedSold = line.qtyBack === null ? null : line.qtyOut - line.qtyBack;
    return {
      productId: line.productId,
      productName: line.productName,
      qtyOut: line.qtyOut,
      qtyBack: line.qtyBack,
      expectedSold,
      recordedSold,
      varianceUnits: expectedSold === null ? null : expectedSold - recordedSold,
    };
  });

  const counted = lines.length > 0 && lines.every((l) => l.qtyBack !== null);
  let unaccountedUnits = 0;
  let unaccountedValueCents = 0;
  let anyOver = false;

  for (const l of lines) {
    if (l.varianceUnits === null) continue;
    if (l.varianceUnits > 0) {
      unaccountedUnits += l.varianceUnits;
      unaccountedValueCents += l.varianceUnits * (priceLookup.get(l.productId) ?? 0);
    } else if (l.varianceUnits < 0) {
      anyOver = true;
    }
  }

  let status                      ;
  if (!counted) status = 'not-counted';
  else if (unaccountedUnits > 0) status = 'short';
  else if (anyOver) status = 'over';
  else status = 'balanced';

  return { lines, status, unaccountedUnits, unaccountedValueCents, counted };
}

/**
 * How many more of one product would cover what the show already cost.
 *
 * The number a vendor wants at 10am, while the day is still open. Returns null
 * when the margin is zero or negative: no quantity of a thing sold at or below
 * cost ever covers a booth fee, and showing Infinity there would be worse than
 * showing nothing.
 */
export function breakEven(
  ledger                                                                                ,
  unitPriceCents       ,
  unitCostCents       ,
)                                                        {
  const marginCents = unitPriceCents - unitCostCents;
  if (marginCents <= 0) return null;
  const shortfall =
    ledger.boothFeeCents + ledger.travelCents + ledger.cogsCents - ledger.grossCents;
  if (shortfall <= 0) return { unitsRemaining: 0, marginCents };
  return { unitsRemaining: Math.ceil(shortfall / marginCents), marginCents };
}

/**
 * Roll several settled shows into a season, ranked by net per hour.
 *
 * Ranking is by net per hour rather than by net, because that is the question
 * the app is for: a show clearing $300 across two days is worse than one
 * clearing $200 in an afternoon, and only the hourly figure says so. Shows
 * with no hours recorded still count toward the totals but cannot be ranked,
 * so they are neither best nor worst rather than being treated as zero.
 */
export function seasonSummary(
  ledgers                       ,
  range                         ,
)               {
  const inRange = range
    ? ledgers.filter((l) => within(l.startsOn, range.from, range.to))
    : [...ledgers];

  const shows = [...inRange].sort((a, b) => compareDays(b.startsOn, a.startsOn));

  const grossCents = sumCents(shows.map((s) => s.grossCents));
  const cogsCents = sumCents(shows.map((s) => s.cogsCents));
  const boothFeeCents = sumCents(shows.map((s) => s.boothFeeCents));
  const travelCents = sumCents(shows.map((s) => s.travelCents));
  const costsCents = cogsCents + boothFeeCents + travelCents;
  const minutes = shows.reduce((n, s) => n + s.minutes, 0);
  const netCents = grossCents - costsCents;

  const ranked = rankShows(shows);
  const days = shows.map((s) => s.startsOn).sort(compareDays);

  return {
    from: range?.from ?? days[0] ?? '',
    to: range?.to ?? days[days.length - 1] ?? '',
    shows,
    grossCents,
    cogsCents,
    boothFeeCents,
    travelCents,
    costsCents,
    netCents,
    minutes,
    netPerHourCents: netPerHour(netCents, minutes),
    unitsSold: shows.reduce((n, s) => n + s.unitsSold, 0),
    bestShowId: ranked[0]?.showId ?? null,
    worstShowId: ranked.length > 1 ? (ranked[ranked.length - 1]?.showId ?? null) : null,
  };
}

/**
 * Shows ordered best first by net per hour.
 *
 * Only shows with hours recorded are ranked. The rest are not comparable, and
 * sorting them in as if they earned nothing would put a show nobody has
 * settled yet at the bottom of the vendor's league table.
 */
export function rankShows(ledgers                       )               {
  return ledgers
    .filter((l) => l.netPerHourCents !== null)
    .sort((a, b) => (b.netPerHourCents ?? 0) - (a.netPerHourCents ?? 0));
}

/** Every payment method, in display order. Exported so screens do not re-list it. */
export function paymentMethods()                  {
  return [...METHODS];
}
