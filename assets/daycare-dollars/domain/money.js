// The app's src/domain/money.ts with type annotations stripped by
// scripts/daycare-dollars-fsa-vs-credit.mjs. Do not edit.
/**
 * Money is integer cents everywhere. A float never holds a dollar amount:
 * $0.10 + $0.20 is not $0.30 in binary floating point, and this app adds up a
 * year of care payments.
 */

/** "$1,234.56" — or "$1,234" with `whole`. Negative amounts get a leading minus. */
export function fmtMoney(cents        , opts                      = {})         {
  const neg = cents < 0;
  const abs = Math.abs(Math.round(cents));
  const dollars = Math.floor(abs / 100);
  const rest = abs % 100;
  const grouped = dollars.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const body = opts.whole && rest === 0 ? `$${grouped}` : `$${grouped}.${String(rest).padStart(2, '0')}`;
  return neg ? `−${body}` : body;
}

/**
 * Parse what a person types: "250", "250.5", "$1,250.00", "1250,00" is not
 * accepted (ambiguous). Returns null for anything that isn't a plain amount.
 */
export function parseMoney(input        )                {
  const s = input.trim().replace(/^\$/, '').replace(/,(?=\d{3}(\D|$))/g, '');
  if (!/^\d+(\.\d{0,2})?$/.test(s)) return null;
  const [whole, frac = ''] = s.split('.');
  return Number(whole) * 100 + Number(frac.padEnd(2, '0'));
}

/** Cents as the text a money field starts with: 25000 -> "250", 11538 -> "115.38". */
export function centsToInput(cents                           )         {
  if (cents == null) return '';
  return cents % 100 === 0 ? String(cents / 100) : (cents / 100).toFixed(2);
}

export function sum(values          )         {
  return values.reduce((a, b) => a + b, 0);
}

export function clamp0(n        )         {
  return n < 0 ? 0 : n;
}
