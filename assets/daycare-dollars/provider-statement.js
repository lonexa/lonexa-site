/**
 * The statement on /daycare-dollars/provider-statement/: adds up what is typed.
 * Money is whole cents. Nothing is sent or stored.
 */

/** "$1,234.50", "1234.5", " 12 " -> 123450, 123450, 1200 cents. Empty -> null. Anything else -> NaN. */
export function parseAmount(input) {
  const s = String(input ?? '').replace(/[$\s]/g, '');
  if (s === '') return null;
  if (!/^(\d{1,9}|\d{1,3}(,\d{3}){1,2})?(\.\d{0,2})?$/.test(s) || !/\d/.test(s)) return Number.NaN;
  return Math.round(Number(s.replace(/,/g, '')) * 100);
}

/** Cents to "$1,234.50". */
export const amount = (cents) =>
  `$${(cents / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

/**
 * rows: [{ paid, other }] as typed, one per child. Each total is null when nothing is typed
 * in its column. `problem` is a sentence when a box can't be used, and then both totals are null:
 * a total that skips a box would be wrong on a signed statement.
 */
export function addUp(rows) {
  const none = { paid: null, other: null };
  let paid = null;
  let other = null;
  for (const [i, row] of rows.entries()) {
    const p = parseAmount(row.paid);
    const o = parseAmount(row.other);
    if (Number.isNaN(p) || Number.isNaN(o)) {
      return { ...none, problem: `Child ${i + 1}: type amounts as plain numbers, like 1250 or 1,250.00.` };
    }
    if (o !== null && o > (p ?? 0)) {
      return { ...none, problem: `Child ${i + 1}: the part for another year can't be more than the amount paid.` };
    }
    if (p !== null) paid = (paid ?? 0) + p;
    if (o !== null) other = (other ?? 0) + o;
  }
  return { paid, other, problem: '' };
}

if (typeof document !== 'undefined') {
  const $ = (id) => document.getElementById(id);
  const update = () => {
    const rows = [1, 2, 3].map((n) => ({ paid: $(`s-paid-${n}`).value, other: $(`s-other-${n}`).value }));
    const t = addUp(rows);
    $('s-total').textContent = t.paid === null ? '' : amount(t.paid);
    $('s-total-other').textContent = t.other === null ? '' : amount(t.other);
    $('s-problem').textContent = t.problem;
  };
  $('statement').addEventListener('input', update);
  $('s-print').addEventListener('click', () => window.print());
  update();
}
