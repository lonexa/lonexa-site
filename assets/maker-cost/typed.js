/** Reading the boxes of the tumbler and sticker calculators, with the app's own number code. */
import { parseDecimal, parseMoney } from './domain/money.js';
import { setLocale } from './i18n/index.js';

// The page is English, so the app's code reads numbers as English whatever the browser speaks.
setLocale('en-US');

export const usd = (cents) => (cents < 0 ? '−' : '') + '$' + (Math.abs(cents) / 100).toFixed(2);

/** fields: [name, what an error calls it, kind: 'money' | 'number' | 'count'] -> { v } or { error }. */
export function readAll(fields, form) {
  const v = {};
  for (const [name, label, kind] of fields) {
    const typed = String(form[name] ?? '').trim();
    const n = typed === '' ? 0 : kind === 'money' ? parseMoney(typed) : parseDecimal(typed);
    if (n === null || !Number.isFinite(n) || n < 0) return { error: `${label}: use a plain number, like 12 or 9.50.` };
    if (kind === 'count' && (!Number.isInteger(n) || n < 1)) return { error: `${label}: type a whole number, 1 or more.` };
    v[name] = n;
  }
  return { v };
}
