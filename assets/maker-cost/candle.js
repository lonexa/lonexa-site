/**
 * The calculator on /maker-cost/candle-pricing-calculator/. The cost of one
 * candle and the suggested price come from the app's own costOf() and
 * suggestedPrice(). Three sums are this page's own: fragrance = wax x load %,
 * wholesale = half the shop price, and pay per hour at the price you type =
 * (price - everything but your time) x candles / hours. Nothing is sent or stored.
 */
import { costOf, suggestedPrice } from './domain/cost.js';
import { parseDecimal, parseMoney } from './domain/money.js';
import { setLocale } from './i18n/index.js';

// The page is English, so the app's code reads numbers as English whatever the browser speaks.
setLocale('en-US');

const usd = (cents) => (cents < 0 ? '−' : '') + '$' + (Math.abs(cents) / 100).toFixed(2);

/** Name, what an error calls it, and whether it is money. */
export const FIELDS = [
  ['waxPrice', 'Wax price', true],
  ['waxPack', 'Ounces of wax in the bag', false],
  ['wax', 'Wax in one candle', false],
  ['load', 'Fragrance load', false],
  ['oilPrice', 'Fragrance oil price', true],
  ['oilPack', 'Ounces in the bottle', false],
  ['jar', 'Jar and lid', true],
  ['wick', 'Wick', true],
  ['label', 'Label, box and the rest', true],
  ['makes', 'Candles in the batch', false],
  ['hours', 'Hours for the batch', false],
  ['rate', 'Your hourly pay', true],
  ['markup', 'Markup', false],
  ['market', 'Price you have in mind', true],
];

/** Takes what was typed. Returns { error } or figures per candle, in cents. */
export function priceCandle(form) {
  const v = {};
  for (const [name, label, money] of FIELDS) {
    const typed = String(form[name] ?? '').trim();
    const n = typed === '' ? 0 : money ? parseMoney(typed) : parseDecimal(typed);
    if (n === null || !Number.isFinite(n) || n < 0) return { error: label + ': use a plain number, like 24.99 or 6.5.' };
    v[name] = n;
  }
  if (!Number.isInteger(v.makes) || v.makes < 1) return { error: 'Candles in the batch: type a whole number, 1 or more.' };
  if (v.load > 100) return { error: 'Fragrance load: type a percent, like 8.' };
  if (v.wax > 0 && v.waxPack === 0) return { error: 'Ounces of wax in the bag: type how much the bag holds.' };
  const oil = (v.wax * v.load) / 100;
  if (oil > 0 && v.oilPack === 0) return { error: 'Ounces in the bottle: type how much oil the bottle holds.' };

  const recipe = {
    parts: [
      { packPriceCents: v.waxPrice, packQty: v.waxPack, qty: v.wax * v.makes },
      { packPriceCents: v.oilPrice, packQty: v.oilPack, qty: oil * v.makes },
      { packPriceCents: v.jar, packQty: 1, qty: v.makes },
      { packPriceCents: v.wick, packQty: 1, qty: v.makes },
    ],
    labourMinutes: v.hours * 60,
    machineMinutes: 0,
    otherCents: v.label * v.makes,
    makes: v.makes,
  };
  const cost = costOf(recipe, { labourPerHourCents: v.rate, machinePerHourCents: 0 });
  const supplies = cost.materials + cost.other;
  const price = suggestedPrice(cost.perItem, v.markup);
  return {
    wax: v.waxPack > 0 ? (v.wax * v.waxPrice) / v.waxPack : 0,
    oil: v.oilPack > 0 ? (oil * v.oilPrice) / v.oilPack : 0,
    oilOunces: oil,
    jar: v.jar,
    wick: v.wick,
    label: v.label,
    supplies,
    time: cost.labour,
    cost: cost.perItem,
    price,
    market: v.market,
    profit: v.market > 0 ? v.market - cost.perItem : null,
    perHour: v.market > 0 && v.hours > 0 ? ((v.market - supplies) * v.makes) / v.hours : null,
    wholesale: v.market > 0 ? v.market / 2 : null,
    wholesaleProfit: v.market > 0 ? v.market / 2 - cost.perItem : null,
  };
}

if (typeof document !== 'undefined') {
  const form = document.getElementById('candle-calc');
  const out = document.getElementById('candle-out');
  const add = (parent, tag, text) => {
    const el = parent.appendChild(document.createElement(tag));
    if (text) el.textContent = text;
    return el;
  };
  const draw = () => {
    const r = priceCandle(Object.fromEntries(new FormData(form)));
    out.replaceChildren();
    const answer = add(out, 'p');
    answer.className = 'calc-answer';
    if (r.error) {
      answer.textContent = r.error;
      return;
    }
    answer.append('One candle costs you ');
    add(answer, 'strong', usd(r.cost));
    answer.append('. With your markup, charge ');
    add(answer, 'strong', usd(r.price));
    answer.append('.');
    const body = add(add(out, 'table'), 'tbody');
    const rows = [['Wax', r.wax], ['Fragrance oil', r.oil], ['Jar, lid and wick', r.jar + r.wick], ['Label, box and the rest', r.label], ['Your time', r.time]];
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
          ? 'At ' + usd(r.market) + ' you keep ' + usd(r.profit) + ' a candle on top of your hourly pay, before selling fees.'
          : 'At ' + usd(r.market) + ' you are ' + usd(-r.profit) + ' a candle short of covering supplies and your time.',
      );
    }
    if (r.perHour !== null) {
      note(r.perHour >= 0 ? 'If the whole batch sells, that is ' + usd(r.perHour) + ' for each hour of making, before selling fees and the time you spend selling.' : 'That price does not cover the supplies.');
    }
    if (r.wholesale !== null) {
      note(
        r.wholesaleProfit >= 0
          ? 'A shop paying half (' + usd(r.wholesale) + ') still covers your cost.'
          : 'A shop paying half (' + usd(r.wholesale) + ') would not cover your cost.',
      );
    }
  };
  form.addEventListener('submit', (e) => e.preventDefault());
  form.addEventListener('input', draw);
  draw();
}
