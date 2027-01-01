/**
 * The receipt checker on /daycare-dollars/fsa-receipt/. Tick what the receipt
 * shows; it lists what is missing for an FSA claim and for Form 2441 at tax
 * time. Nothing ticked is sent or stored.
 */
import { checks, el, live, para } from '../dom.js';

/** [box name, what is missing without it, needed for the FSA, needed for Form 2441] */
export const NEEDS = [
  ['provider', 'the provider’s name', true, true],
  ['address', 'the provider’s address', true, true],
  ['child', 'the child’s name', true, false],
  ['type', 'the type of care, such as daycare or day camp', true, false],
  ['dates', 'the first and last day of care, not the day you paid', true, false],
  ['cost', 'the cost for those dates', true, true],
  ['third', 'a receipt from the provider: your own note, or a card slip alone, usually isn’t enough', true, false],
  ['done', 'care that has already happened: wait until the last day on the receipt has passed', true, false],
  ['tin', 'the provider’s tax ID (EIN, SSN or ITIN): ask with Form W-10', false, true],
];

export function checkReceipt(ticked) {
  const missing = (col) => NEEDS.filter((n) => n[col] && !ticked.includes(n[0])).map((n) => n[1]);
  return { fsa: missing(2), tax: missing(3) };
}

if (typeof document !== 'undefined') {
  const form = document.getElementById('receipt-check');
  const out = document.getElementById('receipt-check-out');
  const part = (missing, good, bad) => (missing.length
    ? [para([['b', bad]]), checks(missing.map((m) => [false, m[0].toUpperCase() + m.slice(1) + '.']))]
    : [para([['b', good]])]);
  live(form, () => {
    const r = checkReceipt([...new FormData(form).keys()]);
    out.replaceChildren(
      ...part(r.fsa, 'For the FSA claim: nothing on our list is missing.', 'For the FSA claim, still missing:'),
      ...part(r.tax, 'For Form 2441 at tax time: you have what it asks about the provider.', 'For Form 2441 at tax time, still missing:'),
      el('p', 'Your plan can ask for more, such as a signature. Its claim form has the last word.', 'calc-note'),
    );
  });
}
