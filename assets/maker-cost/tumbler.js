/**
 * /maker-cost/tumbler-pricing-calculator/: what one sellable tumbler costs and
 * what to charge. Cost, price and Etsy fees are the app's own costOf(),
 * suggestedPrice() and feesFor(). Ruined cups are counted by dividing the whole
 * batch by the cups you can sell. Nothing is sent or stored.
 */
import { costOf, suggestedPrice } from './domain/cost.js';
import { DEFAULT_FEE_SETTINGS, feesFor } from './domain/fees.js';
import { readAll, usd } from './typed.js';
import { el, live, para, rows } from '../dom.js';

export const FIELDS = [
  ['blank', 'Blank tumbler', 'money'],
  ['epoxyPrice', 'Epoxy kit', 'money'],
  ['epoxyPack', 'Ounces in the kit', 'number'],
  ['epoxy', 'Epoxy on one cup', 'number'],
  ['decor', 'Glitter, vinyl, paint', 'money'],
  ['pack', 'Box, lid, straw', 'money'],
  ['started', 'Cups you start', 'count'],
  ['sold', 'Cups good enough to sell', 'count'],
  ['hours', 'Hours for the batch', 'number'],
  ['rate', 'Your hourly pay', 'money'],
  ['markup', 'Markup', 'number'],
  ['market', 'Price you have in mind', 'money'],
];

export function priceTumbler(form) {
  const { v, error } = readAll(FIELDS, form);
  if (error) return { error };
  if (v.sold > v.started) return { error: 'Cups good enough to sell: this can’t be more than the cups you start.' };
  if (v.epoxy > 0 && v.epoxyPack === 0) return { error: 'Ounces in the kit: type how much epoxy the kit holds.' };
  const rates = { labourPerHourCents: v.rate, machinePerHourCents: 0 };
  const recipe = (makes) => ({
    parts: [
      { packPriceCents: v.blank, packQty: 1, qty: v.started },
      { packPriceCents: v.epoxyPrice, packQty: v.epoxyPack, qty: v.epoxy * v.started },
      { packPriceCents: v.decor, packQty: 1, qty: v.started },
    ],
    labourMinutes: v.hours * 60,
    machineMinutes: 0,
    otherCents: v.pack * makes,
    makes,
  });
  const cost = costOf(recipe(v.sold), rates);
  const noneRuined = costOf(recipe(v.started), rates);
  const etsy = v.market > 0 ? feesFor('etsy', v.market, DEFAULT_FEE_SETTINGS).reduce((n, f) => n + f.cents, 0) : null;
  return {
    blank: v.blank,
    epoxy: v.epoxyPack > 0 ? (v.epoxy * v.epoxyPrice) / v.epoxyPack : 0,
    supplies: cost.materials + cost.other,
    time: cost.labour,
    cost: cost.perItem,
    price: suggestedPrice(cost.perItem, v.markup),
    ruined: cost.perItem - noneRuined.perItem,
    market: v.market,
    etsy,
    keep: etsy === null ? null : v.market - etsy - cost.perItem,
  };
}

if (typeof document !== 'undefined') {
  const form = document.getElementById('tumbler-calc');
  const out = document.getElementById('tumbler-out');
  live(form, () => {
    const r = priceTumbler(Object.fromEntries(new FormData(form)));
    if (r.error) return out.replaceChildren(el('p', r.error));
    out.replaceChildren(
      para(['One tumbler costs you ', ['b', usd(r.cost)], '. With your markup, charge ', ['b', usd(r.price)], '.'], 'calc-answer'),
      rows([['Supplies, with ruined cups shared out', usd(r.supplies)], ['Your time', usd(r.time)]]),
    );
    if (r.ruined > 0) out.append(el('p', `Ruined cups add ${usd(r.ruined)} to every one you sell.`, 'calc-note'));
    if (r.keep !== null) {
      out.append(el('p', r.keep >= 0
        ? `At ${usd(r.market)} on Etsy, fees take ${usd(r.etsy)} and you keep ${usd(r.keep)} on top of your hourly pay, before postage.`
        : `At ${usd(r.market)} on Etsy, fees take ${usd(r.etsy)} and you end up ${usd(-r.keep)} short of your supplies and time.`, 'calc-note'));
    }
  });
}
