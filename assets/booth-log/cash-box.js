/**
 * The two calculators on /booth-log/how-much-change-for-a-craft-fair/.
 *
 * Money is whole cents, read and written by Booth Log's own money code.
 * Nothing is sent or stored.
 */
import { formatCents, parseCents } from './guides/domain/money.js';

export const PIECES = [
  [1000, 'ten'], [500, 'five'], [100, 'one'],
  [25, 'quarter'], [10, 'dime'], [5, 'nickel'], [1, 'penny'],
];

/** The fewest bills and coins that make `cents`, as [value, count] pairs. */
export function breakdown(cents) {
  const out = [];
  let left = cents;
  for (const [value] of PIECES) {
    const n = Math.floor(left / value);
    if (n > 0) out.push([value, n]);
    left -= n * value;
  }
  return out;
}

/** Change to bring so `customers` people in a row can each pay `priceCents` with a `billCents` bill. */
export function changeToBring(priceCents, billCents, customers) {
  if (!(priceCents > 0) || billCents < priceCents || !Number.isInteger(customers) || customers < 1) return null;
  const each = billCents - priceCents;
  return { eachCents: each, each: breakdown(each), mix: breakdown(each).map(([v, n]) => [v, n * customers]), totalCents: each * customers };
}

/** How many such customers in a row a given mix of $10, $5 and $1 bills covers, using the biggest bills first. */
export function customersCovered(mix, priceCents, billCents) {
  const have = new Map(mix);
  const each = billCents - priceCents;
  if (each <= 0 || each % 100 !== 0) return null;
  for (let served = 0; ; served++) {
    let left = each;
    for (const value of [1000, 500, 100]) {
      const n = Math.min(Math.floor(left / value), have.get(value) ?? 0);
      have.set(value, (have.get(value) ?? 0) - n);
      left -= n * value;
    }
    if (left > 0) return served;
  }
}

/** What the box should hold, and how far the count is from it (below zero is short). */
export function checkBox({ startCents, cashSalesCents, takenOutCents, countedCents }) {
  const expectedCents = startCents + cashSalesCents - takenOutCents;
  return { expectedCents, gapCents: countedCents === null ? null : countedCents - expectedCents };
}

const plural = (name, n) => (n === 1 ? name : name === 'penny' ? 'pennies' : `${name}s`);
/** [[500, 10], [100, 30]] -> "10 fives and 30 ones" */
export function describe(mix) {
  const names = new Map(PIECES);
  const parts = mix.map(([v, n]) => `${n} ${plural(names.get(v), n)}`);
  return parts.length < 2 ? parts.join('') : `${parts.slice(0, -1).join(', ')} and ${parts.at(-1)}`;
}

if (typeof document !== 'undefined') {
  const money = (id, emptyIsZero = false) => {
    const s = document.getElementById(id).value.trim();
    if (s === '') return emptyIsZero ? 0 : null;
    const c = parseCents(s);
    return c === null || c < 0 ? Number.NaN : c;
  };
  const say = (id, strong, rest) => {
    const p = document.createElement('p');
    p.className = 'calc-answer';
    if (strong) p.append(Object.assign(document.createElement('strong'), { textContent: strong }));
    p.append(rest);
    document.getElementById(id).replaceChildren(p);
  };

  const bring = () => {
    const price = money('cb-price');
    const bill = Number(document.getElementById('cb-bill').value);
    const typed = document.getElementById('cb-customers').value.trim();
    const customers = /^\d{1,3}$/.test(typed) ? Number(typed) : 0;
    if (!(price > 0)) return say('cb-bring', '', 'Type what one customer usually pays, like 12 or 12.50.');
    if (customers < 1) return say('cb-bring', '', 'Type a whole number of customers, 1 to 999.');
    if (price > bill) return say('cb-bring', '', `${formatCents(price)} is more than the bill they hand you.`);
    const r = changeToBring(price, bill, customers);
    if (r.eachCents === 0) return say('cb-bring', 'No change needed', ': the price is the same as the bill.');
    say('cb-bring', formatCents(r.totalCents), `: ${describe(r.mix)}. Each customer gets ${formatCents(r.eachCents)} back.`);
  };

  const check = () => {
    const [startCents, cashSalesCents, takenOutCents, countedCents] = [money('cb-start', true), money('cb-sales', true), money('cb-out', true), money('cb-count')];
    if ([startCents, cashSalesCents, takenOutCents, countedCents].some(Number.isNaN)) return say('cb-check', '', 'Check the amounts: numbers only, like 204 or 204.50.');
    const r = checkBox({ startCents, cashSalesCents, takenOutCents, countedCents });
    const gap = r.gapCents === null ? '' : r.gapCents === 0 ? ' It matches your count.' : ` Your count is ${formatCents(Math.abs(r.gapCents))} ${r.gapCents < 0 ? 'short' : 'over'}.`;
    say('cb-check', formatCents(r.expectedCents), ` should be in the box.${gap}`);
  };

  for (const [form, draw] of [['bring', bring], ['check', check]]) {
    const f = document.getElementById(`cb-${form}-form`);
    f.addEventListener('input', draw);
    f.addEventListener('submit', (e) => e.preventDefault());
    draw();
  }
}
