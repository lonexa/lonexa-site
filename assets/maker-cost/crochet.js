/**
 * The calculator on /maker-cost/crochet-pricing-calculator/. The cost and the
 * suggested price come from the app's own costOf() and suggestedPrice(). The
 * hourly figure at somebody else's price is this page's own sum:
 * (price - yarn - extras) / hours. Nothing is sent or stored.
 */
import { costOf, suggestedPrice } from './domain/cost.js';
import { parseDecimal, parseMoney } from './domain/money.js';
import { setLocale } from './i18n/index.js';

// The page is English, so the app's code reads numbers as English whatever the browser speaks.
setLocale('en-US');

const usd = (cents) => `$${(cents / 100).toFixed(2)}`;

/** Takes what was typed. Returns { error } or the figures in cents. */
export function priceCrochet(f) {
  const money = (s) => parseMoney(s ?? '') ?? 0;
  const num = (s) => ((s ?? '').trim() === '' ? 0 : (parseDecimal(s) ?? Number.NaN));
  const skein = money(f.skeinPrice);
  const extras = money(f.extras);
  const rate = money(f.rate);
  const market = money(f.market);
  const size = num(f.skeinSize);
  const used = num(f.used);
  const hours = num(f.hours);
  const markup = num(f.markup);
  if (![skein, extras, rate, market, size, used, hours, markup].every((n) => Number.isFinite(n) && n >= 0)) {
    return { error: 'Use plain numbers, like 7.99 or 130.' };
  }
  if (used > 0 && size === 0) return { error: 'Add how much yarn is in one skein.' };
  const cost = costOf(
    { parts: [{ packPriceCents: skein, packQty: size, qty: used }], labourMinutes: hours * 60, machineMinutes: 0, otherCents: extras, makes: 1 },
    { labourPerHourCents: rate, machinePerHourCents: 0 },
  );
  return {
    yarn: cost.materials,
    extras: cost.other,
    time: cost.labour,
    cost: cost.perItem,
    price: suggestedPrice(cost.perItem, markup),
    perHour: market > 0 && hours > 0 ? (market - cost.materials - cost.other) / hours : null,
  };
}

if (typeof document !== 'undefined') {
  const form = document.getElementById('crochet-calc');
  const out = document.getElementById('crochet-out');
  const row = (label, value) => {
    const tr = document.createElement('tr');
    for (const t of [label, value]) tr.appendChild(document.createElement('td')).textContent = t;
    return tr;
  };
  const draw = () => {
    const r = priceCrochet(Object.fromEntries(new FormData(form)));
    out.replaceChildren();
    const answer = out.appendChild(document.createElement('p'));
    answer.className = 'calc-answer';
    if (r.error) {
      answer.textContent = r.error;
      return;
    }
    const strong = document.createElement('strong');
    strong.textContent = usd(r.price);
    answer.append('Price: ', strong);
    const body = document.createElement('tbody');
    body.append(row('Yarn', usd(r.yarn)), row('Extras', usd(r.extras)), row('Your time', usd(r.time)), row('What it costs you', usd(r.cost)));
    out.appendChild(document.createElement('table')).appendChild(body);
    if (r.perHour !== null) {
      const note = out.appendChild(document.createElement('p'));
      note.className = 'calc-note';
      note.textContent =
        r.perHour >= 0
          ? `At the price others charge, you would earn ${usd(r.perHour)} an hour, before selling fees.`
          : 'At the price others charge, you would not cover the yarn and extras.';
    }
  };
  form.addEventListener('submit', (e) => e.preventDefault());
  form.addEventListener('input', draw);
  draw();
}
