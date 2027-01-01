/**
 * The calculator on /maker-cost/3d-print-pricing-calculator/. The cost of one
 * piece and the suggested price come from the app's own costOf() and
 * suggestedPrice(), and the Etsy figures from its netProfit() and priceForNet().
 * Three sums are this page's own: an hour of printer time = its price / the hours
 * you expect from it + the power it draws; failed prints = filament and printer
 * time / the share that work; and the cost of the filament alone.
 * Nothing is sent or stored.
 */
import { costOf, suggestedPrice } from './domain/cost.js';
import { DEFAULT_FEE_SETTINGS, netProfit, priceForNet } from './domain/fees.js';
import { parseDecimal, parseMoney } from './domain/money.js';
import { setLocale } from './i18n/index.js';

// The page is English, so the app's code reads numbers as English whatever the browser speaks.
setLocale('en-US');

const usd = (cents) => (cents < 0 ? '−' : '') + '$' + (Math.abs(cents) / 100).toFixed(2);

/** Name, what an error calls it, and whether it is money. The power price stays a decimal: 18.6 cents isn't a whole cent. */
export const FIELDS = [
  ['spoolPrice', 'Spool price', true],
  ['spoolGrams', 'Grams on the spool', false],
  ['grams', 'Filament in the print', false],
  ['hours', 'Print time, hours', false],
  ['minutes', 'Print time, minutes', false],
  ['pieces', 'Pieces in the print', false],
  ['failed', 'Prints that fail', false],
  ['watts', 'Power the printer draws', false],
  ['kwh', 'Electricity price', false],
  ['printer', 'Printer price', true],
  ['life', 'Hours you expect from it', false],
  ['hands', 'Your hands-on time', false],
  ['rate', 'Your hourly pay', true],
  ['extras', 'Hardware, paint, packaging', true],
  ['markup', 'Markup', false],
  ['market', 'Price you have in mind', true],
];

/** Takes what was typed. Returns { error } or figures per piece, in cents. */
export function pricePrint(form) {
  const v = {};
  for (const [name, label, money] of FIELDS) {
    const typed = String(form[name] ?? '').trim();
    const n = typed === '' ? 0 : money ? parseMoney(typed) : parseDecimal(typed);
    if (n === null || !Number.isFinite(n) || n < 0) return { error: label + ': use a plain number, like 20 or 0.75.' };
    v[name] = n;
  }
  if (!Number.isInteger(v.pieces) || v.pieces < 1) return { error: 'Pieces in the print: type a whole number, 1 or more.' };
  if (v.failed >= 100) return { error: 'Prints that fail: type a percent below 100, like 10.' };
  if (v.grams > 0 && v.spoolGrams === 0) return { error: 'Grams on the spool: type how much the spool holds.' };
  if (v.printer > 0 && v.life === 0) return { error: 'Hours you expect from it: type how many hours the printer should last.' };

  const works = 1 - v.failed / 100;
  const printHours = v.hours + v.minutes / 60;
  const wearPerHour = v.life > 0 ? v.printer / v.life : 0;
  const powerPerHour = (v.watts / 1000) * v.kwh * 100;
  const recipe = {
    parts: [{ packPriceCents: v.spoolPrice, packQty: v.spoolGrams, qty: v.grams / works }],
    labourMinutes: v.hands,
    machineMinutes: (printHours / works) * 60,
    otherCents: v.extras * v.pieces,
    makes: v.pieces,
  };
  const cost = costOf(recipe, { labourPerHourCents: v.rate, machinePerHourCents: wearPerHour + powerPerHour });
  const price = suggestedPrice(cost.perItem, v.markup);
  const sale = { shippingChargedCents: 0, shippingCostCents: 0, itemCostCents: cost.perItem };
  const onEtsy = v.market > 0 ? netProfit('etsy', { ...sale, priceCents: v.market }, DEFAULT_FEE_SETTINGS) : null;
  const perFilament = v.spoolGrams > 0 ? (v.grams * v.spoolPrice) / v.spoolGrams / v.pieces : 0;
  return {
    filamentOnly: perFilament,
    threeTimes: perFilament * 3,
    filament: cost.materials,
    power: (powerPerHour * printHours) / works / v.pieces,
    wear: (wearPerHour * printHours) / works / v.pieces,
    printer: cost.machine,
    time: cost.labour,
    extras: cost.other,
    cost: cost.perItem,
    price,
    etsyPrice: priceForNet('etsy', sale, DEFAULT_FEE_SETTINGS, price - cost.perItem),
    market: v.market,
    profit: v.market > 0 ? v.market - cost.perItem : null,
    etsyFees: onEtsy ? onEtsy.feesCents : null,
    etsyProfit: onEtsy ? onEtsy.netCents : null,
  };
}

if (typeof document !== 'undefined') {
  const form = document.getElementById('print-calc');
  const out = document.getElementById('print-out');
  const add = (parent, tag, text) => {
    const el = parent.appendChild(document.createElement(tag));
    if (text) el.textContent = text;
    return el;
  };
  const draw = () => {
    const r = pricePrint(Object.fromEntries(new FormData(form)));
    out.replaceChildren();
    const answer = add(out, 'p');
    answer.className = 'calc-answer';
    if (r.error) {
      answer.textContent = r.error;
      return;
    }
    answer.append('One piece costs you ');
    add(answer, 'strong', usd(r.cost));
    answer.append('. With your markup, charge ');
    add(answer, 'strong', usd(r.price));
    answer.append(' in person, or ');
    add(answer, 'strong', usd(r.etsyPrice));
    answer.append(' on Etsy to keep the same.');
    const body = add(add(out, 'table'), 'tbody');
    const rows = [['Filament, with failed prints', r.filament], ['Electricity', r.power], ['Printer wear', r.wear], ['Your time', r.time], ['Hardware, paint, packaging', r.extras]];
    for (const [label, cents] of rows) {
      const tr = add(body, 'tr');
      add(tr, 'td', label);
      add(tr, 'td', usd(cents));
    }
    const note = (text) => {
      add(out, 'p', text).className = 'calc-note';
    };
    if (r.profit !== null) {
      note(
        r.profit >= 0
          ? 'At ' + usd(r.market) + ' with no selling fees, you keep ' + usd(r.profit) + ' a piece on top of your hourly pay.'
          : 'At ' + usd(r.market) + ' you are ' + usd(-r.profit) + ' a piece short of covering your costs, before any fees.',
      );
      note(
        r.etsyProfit >= 0
          ? 'At ' + usd(r.market) + ' on Etsy, fees take ' + usd(r.etsyFees) + ' and you keep ' + usd(r.etsyProfit) + '.'
          : 'At ' + usd(r.market) + ' on Etsy, fees take ' + usd(r.etsyFees) + ' and you lose ' + usd(-r.etsyProfit) + ' a piece.',
      );
    }
  };
  form.addEventListener('submit', (e) => e.preventDefault());
  form.addEventListener('input', draw);
  draw();
}
