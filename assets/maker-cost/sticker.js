/**
 * /maker-cost/sticker-pricing-calculator/: what one sticker costs, and what is
 * left from an order of one and from a pack after postage and Etsy's fees.
 * Cost and fees are the app's own costOf() and feesFor(). Nothing is sent or stored.
 */
import { costOf } from './domain/cost.js';
import { DEFAULT_FEE_SETTINGS, feesFor } from './domain/fees.js';
import { readAll, usd } from './typed.js';
import { el, live, para, rows } from '../dom.js';

export const FIELDS = [
  ['vinylPrice', 'Sticker sheets, price', 'money'],
  ['vinylPack', 'Sticker sheets in the pack', 'count'],
  ['lamPrice', 'Laminate, price', 'money'],
  ['lamPack', 'Laminate sheets in the pack', 'count'],
  ['ink', 'Ink for one sheet', 'money'],
  ['sheets', 'Sheets you print', 'count'],
  ['per', 'Stickers on a sheet', 'count'],
  ['bad', 'Stickers you throw out', 'number'],
  ['hours', 'Hours for the batch', 'number'],
  ['rate', 'Your hourly pay', 'money'],
  ['mail', 'Envelope and postage', 'money'],
  ['price', 'Price of one sticker', 'money'],
  ['packSize', 'Stickers in a pack', 'count'],
  ['packPrice', 'Price of a pack', 'money'],
];

export function priceSticker(form) {
  const { v, error } = readAll(FIELDS, form);
  if (error) return { error };
  const good = v.sheets * v.per - v.bad;
  if (!Number.isInteger(good) || good < 1) return { error: 'Stickers you throw out: at least one has to be left to sell.' };
  const cost = costOf({
    parts: [
      { packPriceCents: v.vinylPrice, packQty: v.vinylPack, qty: v.sheets },
      { packPriceCents: v.lamPrice, packQty: v.lamPack, qty: v.sheets },
      { packPriceCents: v.ink, packQty: 1, qty: v.sheets },
    ],
    labourMinutes: v.hours * 60,
    machineMinutes: 0,
    otherCents: 0,
    makes: good,
  }, { labourPerHourCents: v.rate, machinePerHourCents: 0 });
  const each = cost.materials + cost.labour;
  const order = (stickers, price) => {
    const fees = feesFor('etsy', price, DEFAULT_FEE_SETTINGS).reduce((n, f) => n + f.cents, 0);
    const made = Math.round(each * stickers);
    return { stickers, price, made, mail: v.mail, fees, keep: price - made - v.mail - fees, booth: price - made };
  };
  return { good, supplies: cost.materials, time: cost.labour, cost: cost.perItem, one: order(1, v.price), pack: order(v.packSize, v.packPrice) };
}

if (typeof document !== 'undefined') {
  const form = document.getElementById('sticker-calc');
  const out = document.getElementById('sticker-out');
  live(form, () => {
    const r = priceSticker(Object.fromEntries(new FormData(form)));
    if (r.error) return out.replaceChildren(el('p', r.error));
    const table = rows([
      ['', 'One sticker', `Pack of ${r.pack.stickers}`],
      ['Price', usd(r.one.price), usd(r.pack.price)],
      ['Making them', usd(r.one.made), usd(r.pack.made)],
      ['Envelope and postage', usd(r.one.mail), usd(r.pack.mail)],
      ['Etsy fees', usd(r.one.fees), usd(r.pack.fees)],
      ['You keep', usd(r.one.keep), usd(r.pack.keep)],
    ]);
    out.replaceChildren(
      para(['One sticker costs you ', ['b', usd(r.cost)], ' to make. Mailed from Etsy with free shipping, you keep ', ['b', usd(r.one.keep)], ' on one and ', ['b', usd(r.pack.keep)], ' on the pack.'], 'calc-answer'),
      table,
      el('p', `“You keep” is on top of your hourly pay. Sold by hand for cash, it is ${usd(r.one.booth)} on one and ${usd(r.pack.booth)} on the pack.`, 'calc-note'),
    );
  });
}
