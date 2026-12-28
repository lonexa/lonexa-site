/**
 * The calculator on /tallyvend/vending-machine-profit-calculator/: one machine,
 * one month.
 *
 * Card fees, product cost, the location's share and the profit after them come
 * from the app's own locationLedger(). This page then takes off what the app
 * does not track (monthly fees, gas, insurance, repairs) and works out
 * break-even, payback and pay per hour. Money is whole cents.
 * Nothing is sent or stored.
 */
import { formatPercent, locationLedger, parsePercent } from './domain/ledger.js';

/** Name, what an error calls it, kind, and whether an empty box means zero. */
export const FIELDS = [
  ['items', 'Items sold a month', 'count', false],
  ['price', 'Average price', 'money', false],
  ['cost', 'What one item costs you', 'money', false],
  ['thrown', 'Items thrown out a month', 'count', true],
  ['cardShare', 'Sales paid by card', 'percent', true],
  ['cardFee', 'Card fee', 'percent', true],
  ['share', 'Location’s share', 'percent', true],
  ['rent', 'Rent a month', 'money', true],
  ['reader', 'Card reader and software', 'money', true],
  ['other', 'Gas, insurance, repairs', 'money', true],
  ['machine', 'What the machine cost', 'money', true],
  ['hours', 'Your hours a month', 'hours', true],
];
export const DEALS = ['pct_gross', 'pct_net', 'flat_monthly', 'none'];

/** "$1,234.50" -> 123450. Empty -> null. Not a plain amount up to 999,999.99 -> NaN. */
export function parseAmount(input) {
  const s = String(input ?? '').replace(/[$\s]/g, '');
  if (s === '') return null;
  if (!/^(\d{1,6}|\d{1,3},\d{3})?(\.\d{0,2})?$/.test(s) || !/\d/.test(s)) return Number.NaN;
  return Math.round(Number(s.replace(',', '')) * 100);
}

const PARSE = {
  money: parseAmount,
  count: (s) => (s === '' ? null : /^(\d{1,5}|\d{1,2},\d{3})$/.test(s) ? Number(s.replace(',', '')) : Number.NaN),
  percent: (s) => (s === '' ? null : parsePercent(s)),
  hours: (s) => (s === '' ? null : /^(\d{1,3}(\.\d{0,2})?|\.\d{1,2})$/.test(s) ? Number(s) : Number.NaN),
};
const LIKE = { money: 'a plain amount, like 1.75', count: 'a whole number, like 200', percent: 'a percent from 0 to 100', hours: 'a number, like 5' };

/** The form's strings -> { values } or { error, field }. A bad box is refused, never read as zero. */
export function readForm(raw) {
  const deal = raw.deal;
  if (!DEALS.includes(deal)) return { error: 'Pick a deal with the location.', field: 'deal' };
  const values = { deal };
  for (const [name, label, kind, emptyIsZero] of FIELDS) {
    // Only the box that goes with the chosen deal is on screen, so only it can be wrong.
    const unused = (name === 'share' && !deal.startsWith('pct')) || (name === 'rent' && deal !== 'flat_monthly');
    const n = unused ? 0 : PARSE[kind](String(raw[name] ?? '').trim());
    if (Number.isNaN(n)) return { error: `${label}: type ${LIKE[kind]}.`, field: name };
    if (n === null && !emptyIsZero) return { error: `${label}: type a number.`, field: name };
    values[name] = n ?? 0;
  }
  if (!values.items) return { error: 'Items sold a month: type a number above zero.', field: 'items' };
  if (!values.price) return { error: 'Average price: type an amount above zero.', field: 'price' };
  return { values };
}

/** The app's own month for one machine at one location. */
function appMonth(v) {
  const sales = v.items * v.price;
  const card = Math.round((sales * v.cardShare) / 10000);
  const terms = { kind: v.deal, bps: v.share, flatCents: v.rent, cardFeeBps: v.cardFee };
  const line = { productId: 'p', qty: v.items + v.thrown, spoiled: v.thrown, unitCostCents: v.cost, unitPriceCents: v.price };
  const visit = { id: 'v', machineId: 'm', on: '2026-01-15', cashCents: sales - card, cardCents: card, meterCents: null, lines: [line] };
  const machine = { id: 'm', locationId: 'l', label: '', routeOrder: 0, meterStartCents: null, addedOn: '2026-01-01' };
  return locationLedger({ id: 'l', name: '', terms }, [machine], [visit], '2026-01')[0];
}

const left = (v) => appMonth(v).profitCents - v.reader - v.other;

/** Fewest items a month that leave nothing owing, or null when an item keeps under a twentieth of a cent. */
function breakEven(v) {
  const fee = (v.cardShare / 10000) * (v.cardFee / 10000);
  const share = v.share / 10000;
  const kept = v.deal === 'pct_gross' ? 1 - fee - share : v.deal === 'pct_net' ? (1 - fee) * (1 - share) : 1 - fee;
  const each = v.price * kept - v.cost;
  if (each < 0.05) return null;
  // The monthly figures are rounded to the cent, so step to the exact item.
  let n = Math.ceil((v.thrown * v.cost + v.rent + v.reader + v.other) / each);
  while (left({ ...v, items: n }) < 0) n += 1;
  while (n > 0 && left({ ...v, items: n - 1 }) >= 0) n -= 1;
  return n;
}

/** Every figure the page shows, from readForm()'s values. */
export function profit(v) {
  const m = appMonth(v);
  const monthly = left(v);
  const fewer = Math.round(v.items * 0.75);
  return {
    sales: m.grossCents,
    card: m.cardCents,
    cardFee: m.cardFeeCents,
    loaded: v.items + v.thrown,
    product: m.productCostCents,
    location: m.commissionCents,
    appProfit: m.profitCents,
    reader: v.reader,
    other: v.other,
    left: monthly,
    leftYear: monthly * 12,
    ofSales: Math.round((monthly / m.grossCents) * 100),
    breakEven: breakEven(v),
    fewer,
    fewerLeft: left({ ...v, items: fewer }),
    payback: v.machine > 0 && monthly > 0 ? Math.ceil(v.machine / monthly) : null,
    perHour: v.hours > 0 ? Math.round(monthly / v.hours) : null,
  };
}

/** 123450 -> "$1,234.50"; below zero -> "−$5.00". */
export const usd = (cents) =>
  `${cents < 0 ? '−' : ''}$${(Math.abs(cents) / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
export const whole = (n) => n.toLocaleString('en-US');
const some = (n, word) => `${whole(n)} ${word}${n === 1 ? '' : 's'}`;

/** What the page says: a headline, the rest of its sentence, table rows and notes. */
export function describe(v) {
  const r = profit(v);
  const deal = {
    pct_gross: `Location, ${formatPercent(v.share)} of all sales`,
    pct_net: `Location, ${formatPercent(v.share)} of sales after card fees`,
    flat_monthly: 'Location, flat rent',
    none: 'Location, no payment',
  }[v.deal];
  const minus = (cents) => (cents === 0 ? usd(0) : usd(-cents));
  const rows = [
    [`Sales, ${some(v.items, 'item')} at ${usd(v.price)}`, usd(r.sales)],
    [`Product, ${some(r.loaded, 'item')} at ${usd(v.cost)}`, minus(r.product)],
    [`Card fees, ${formatPercent(v.cardFee)} of ${usd(r.card)}`, minus(r.cardFee)],
    [deal, minus(r.location)],
    ['Card reader and software', minus(r.reader)],
    ['Gas, insurance, repairs', minus(r.other)],
    ['Left each month', usd(r.left)],
  ];
  const notes = [];
  if (r.breakEven === null) notes.push('Break-even: none at these prices. Each item brings in little or nothing more than it costs you.');
  else if (r.breakEven > 0) notes.push(`Break-even: ${some(r.breakEven, 'item')} a month.`);
  notes.push(`If it sold a quarter less (${some(r.fewer, 'item')}): ${usd(r.fewerLeft)} a month.`);
  if (r.payback !== null) notes.push(`Paying back the ${usd(v.machine)} machine: about ${some(r.payback, 'month')}, if every month is like this one.`);
  else if (v.machine > 0) notes.push(`The ${usd(v.machine)} machine never pays for itself at this rate.`);
  if (r.perHour !== null) notes.push(`For your time: ${usd(r.perHour)} an hour.`);
  const tail = r.left > 0 ? ` a month left, ${r.ofSales}% of sales. That is before income tax.` : r.left === 0 ? ' a month left: it only breaks even.' : ' a month: this machine loses money.';
  return { head: usd(r.left), tail, rows, notes };
}

if (typeof document !== 'undefined') {
  const form = document.getElementById('profit-calc');
  const out = document.getElementById('profit-out');
  const add = (parent, tag, text = '', cls = '') => {
    const el = parent.appendChild(document.createElement(tag));
    el.textContent = text;
    if (cls) el.className = cls;
    return el;
  };
  const draw = () => {
    const raw = Object.fromEntries([...form.querySelectorAll('[data-field]')].map((el) => [el.dataset.field, el.value]));
    form.querySelector('[data-for="share"]').hidden = !raw.deal.startsWith('pct');
    form.querySelector('[data-for="rent"]').hidden = raw.deal !== 'flat_monthly';
    const { values, error, field } = readForm(raw);
    for (const el of form.querySelectorAll('[data-field]')) el.setAttribute('aria-invalid', String(el.dataset.field === field));
    out.replaceChildren();
    if (error) {
      add(out, 'p', error);
      return;
    }
    const d = describe(values);
    const answer = add(out, 'p', '', 'calc-answer');
    add(answer, 'strong', d.head);
    answer.append(d.tail);
    const body = add(add(out, 'table'), 'tbody');
    d.rows.forEach(([label, amount], i) => {
      const tr = add(body, 'tr');
      const last = i === d.rows.length - 1;
      add(add(tr, 'td'), last ? 'strong' : 'span', label);
      add(add(tr, 'td', '', 'num'), last ? 'strong' : 'span', amount);
    });
    for (const n of d.notes) add(out, 'p', n, 'calc-note');
  };
  form.addEventListener('submit', (e) => e.preventDefault());
  form.addEventListener('input', draw);
  draw();
}
