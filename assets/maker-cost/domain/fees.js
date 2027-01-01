// The app's src/domain/fees.ts with type annotations stripped by
// scripts/maker-cost-crochet.mjs. Do not edit.
import { language, t } from '../i18n/index.js';
import { centsToInput, formatQty, roundCents } from './money.js';

/**
 * Where the item sells, what that place takes, and what is left. (Pro.)
 *
 * Every default rate below is a published US rate, cited and dated. Rates
 * change, so each one is also editable in Pricing, and the app shows the source
 * and the date next to the number rather than claiming it is current.
 *
 * Sources, all checked 2026-12-07:
 *
 * [ETSY-FEES] Etsy Help, "Fees & Payments Policy"
 *   https://help.etsy.com/hc/en-us/articles/360035902374-Fees-Payments-Policy
 *   - "The listing fee is a flat rate charge of $0.20 USD per listing." A
 *     multi-quantity listing renews (another $0.20) each time one sells, so
 *     every sale carries one listing fee.
 *   - Transaction fee 6.5%: "applies to the total cost of the item, along with
 *     shipping and gift wrap".
 *   - Payment processing: "a fixed amount plus a percentage" by country, on
 *     "the item's total sale price, including its shipping fees, and any
 *     applicable sales tax".
 * [ETSY-PAYMENTS] US Etsy Payments rate 3% + $0.25. Etsy's own rate table
 *   (etsy.com/legal/fees) refused automated fetches on 2026-12-07; the rate is
 *   the one every 2026 guide checked reports (e.g. Printful, "How much does
 *   Etsy take per sale", and checkoutpage.com's Etsy fee calculator).
 * [ETSY-OFFSITE] Offsite Ads: 15% of the order (12% for shops past $10,000 a
 *   year), at most $100 per order, charged only on a sale that came from an
 *   Etsy ad elsewhere. Same secondary sources as above; off by default.
 * [SQUARE-FEES] Square Support, "What are Square's fees?", US Free plan
 *   https://squareup.com/help/us/en/article/5068-what-are-square-s-fees
 *   - "Tap, dip, or swipe: 2.6% + 15¢"
 *   - "Online or invoices: 3.3% + 30¢"
 *
 * Sales tax is left out: the buyer pays it and it passes through. The small
 * processing fee Etsy charges on the tax itself is not modelled, so the net
 * shown for a taxed Etsy order is a few cents high. Pricing says so.
 *
 * Pure: no React, so node --test covers it.
 */

export const FEES_CHECKED = '2026-12-07';

                                                                               

export const CHANNELS                                            = [
  { id: 'etsy', label: 'Etsy' },
  { id: 'square', label: 'Square (in person)' },
  { id: 'square-online', label: 'Square (online)' },
  { id: 'booth', label: 'Craft booth' },
  { id: 'custom', label: 'My own fees' },
];

/**
 * The places to sell, in the phone's language. In Portuguese the seller's own
 * fees come first: most sell on Elo7, Shopee or Mercado Livre, not Etsy.
 */
export function channels()                                   {
  const all = CHANNELS.map((c) => ({ id: c.id, label: t(c.label) }));
  if (language() !== 'pt') return all;
  const first = (id         ) => (id === 'custom' ? 0 : id === 'booth' ? 1 : 2);
  return all.sort((a, b) => first(a.id) - first(b.id));
}

/** One place's name. Empty when there is none. */
export function channelLabel(id               )         {
  const c = CHANNELS.find((x) => x.id === id);
  return c ? t(c.label) : '';
}

/** "3% + 25¢", or "3% + 0,25" where there is no cent sign. */
function rate(r              )         {
  return language() === 'pt' ? `${formatQty(r.pct)}% + ${centsToInput(r.fixedCents)}` : `${r.pct}% + ${r.fixedCents}¢`;
}

/** A percentage of the order plus a fixed amount per order, in cents. */
                               
              
                     
 

export const ETSY = {
  listingCents: 20, // [ETSY-FEES]
  transactionPct: 6.5, // [ETSY-FEES]
  processing: { pct: 3, fixedCents: 25 }                , // [ETSY-PAYMENTS]
  offsiteAdsPct: 15, // [ETSY-OFFSITE]
  offsiteAdsCapCents: 10_000, // [ETSY-OFFSITE]
  source: 'help.etsy.com, Fees & Payments Policy',
}         ;

export const SQUARE_IN_PERSON               = { pct: 2.6, fixedCents: 15 }; // [SQUARE-FEES]
export const SQUARE_ONLINE               = { pct: 3.3, fixedCents: 30 }; // [SQUARE-FEES]
export const SQUARE_SOURCE = 'squareup.com/help, What are Square’s fees? (US Free plan)';

                              
                                                    
                         
                                                                   
                        
                                                                                                 
                             
                                                                                                             
                            
                                                               
                       
 

export const DEFAULT_FEE_SETTINGS              = {
  etsyOffsiteAd: false,
  boothFeeCents: 0,
  boothExpectedSales: 0,
  boothCardSharePct: 100,
  custom: { pct: 0, fixedCents: 0 },
};

                       
                                    
                     
                                                                                 
                               
                                                        
                            
                                              
                        
 

                          
                
                
 

                            
                                                                    
                     
                  
                    
                                                                                      
                   
                                                            
                               
 

function pctOf(cents        , pct        )         {
  return (cents * pct) / 100;
}

/** Each fee is rounded to the cent on its own, as the marketplaces bill them. */
export function feesFor(channel         , orderCents        , s             )            {
  const order = Math.max(0, orderCents);
  switch (channel) {
    case 'etsy': {
      const lines            = [
        { label: t('Listing fee'), cents: ETSY.listingCents },
        { label: t('Transaction fee {n}%', { n: formatQty(ETSY.transactionPct) }), cents: roundCents(pctOf(order, ETSY.transactionPct)) },
        {
          label: t('Payment processing {rate}', { rate: rate(ETSY.processing) }),
          cents: roundCents(pctOf(order, ETSY.processing.pct) + ETSY.processing.fixedCents),
        },
      ];
      if (s.etsyOffsiteAd) {
        lines.push({
          label: t('Offsite Ads {n}%', { n: ETSY.offsiteAdsPct }),
          cents: Math.min(ETSY.offsiteAdsCapCents, roundCents(pctOf(order, ETSY.offsiteAdsPct))),
        });
      }
      return lines;
    }
    case 'square':
      return [cardLine(t('Square card fee'), order, SQUARE_IN_PERSON)];
    case 'square-online':
      return [cardLine(t('Square online fee'), order, SQUARE_ONLINE)];
    case 'booth': {
      const lines            = [];
      if (s.boothFeeCents > 0 && s.boothExpectedSales > 0) {
        lines.push({ label: t('Booth fee share'), cents: roundCents(s.boothFeeCents / s.boothExpectedSales) });
      }
      const share = Math.min(100, Math.max(0, s.boothCardSharePct)) / 100;
      if (share > 0 && order > 0) {
        // Expected card fee per item: only the card share of sales pays it.
        const card = pctOf(order, SQUARE_IN_PERSON.pct) + SQUARE_IN_PERSON.fixedCents;
        lines.push({ label: t('Card fee on {n}% of sales', { n: Math.round(share * 100) }), cents: roundCents(card * share) });
      }
      return lines;
    }
    case 'custom':
      return [cardLine(t('Fees'), order, s.custom)];
  }
}

function cardLine(label        , order        , r              )          {
  if (order <= 0) return { label, cents: 0 };
  return { label: `${label} ${rate(r)}`, cents: roundCents(pctOf(order, r.pct) + r.fixedCents) };
}

export function netProfit(channel         , sale      , s             )            {
  const orderCents = Math.max(0, sale.priceCents) + Math.max(0, sale.shippingChargedCents);
  const fees = feesFor(channel, orderCents, s);
  const feesCents = fees.reduce((n, f) => n + f.cents, 0);
  const netCents = orderCents - feesCents - Math.max(0, sale.shippingCostCents) - Math.max(0, sale.itemCostCents);
  return { orderCents, fees, feesCents, netCents, netPctOfOrder: orderCents > 0 ? (netCents / orderCents) * 100 : null };
}

/**
 * The lowest whole-cent price that leaves at least `targetNetCents` after fees,
 * shipping and cost on this channel. Fees are not always linear (the Offsite
 * Ads cap), so this searches instead of solving. Net never decreases as price
 * rises on any channel here, which is what makes a binary search valid.
 */
export function priceForNet(channel         , sale                          , s             , targetNetCents = 0)         {
  const net = (p        ) => netProfit(channel, { ...sale, priceCents: p }, s).netCents;
  let lo = 0;
  let hi = 100;
  while (net(hi) < targetNetCents) {
    hi *= 2;
    if (hi > 1e10) return Number.NaN;
  }
  while (lo < hi) {
    const mid = Math.floor((lo + hi) / 2);
    if (net(mid) >= targetNetCents) hi = mid;
    else lo = mid + 1;
  }
  return lo;
}
