// The app's src/domain/units.ts with type annotations stripped by
// scripts/vest-ledger-basis.mjs. Do not edit.
/**
 * Units. Pure, no React.
 *
 * Share prices and share counts both need more than two decimals: an ESPP
 * price is often 85% of a market price ($100.37 x 0.85 = $85.3145) and
 * brokers credit fractional shares to three or four places. So both are
 * stored as integers in ten-thousandths ("e4"): $85.3145 is 853145 and
 * 42.125 shares is 421250. Totals are whole cents.
 *
 * Integers on disk keep SQLite and the backup file exact; the only rounding
 * is one Math.round when a price meets a share count.
 */

export const E4 = 10_000;

/** price (e4 dollars) x shares (e4) -> cents, rounded once. */
export function valueCents(priceE4        , sharesE4        )         {
  return Math.round((priceE4 * sharesE4) / 1_000_000);
}

/** Parses "118.40", "$1,118.4", "85.3145" into e4. Null when it isn't a number >= 0 with at most 4 decimals. */
export function parseE4(text        )                {
  const s = text.replace(/[$,\s]/g, '');
  if (!/^\d*\.?\d{0,4}$/.test(s) || s === '' || s === '.') return null;
  const [whole = '0', frac = ''] = s.split('.');
  return Number(whole || '0') * E4 + Number((frac + '0000').slice(0, 4));
}

/** Parses "12.50" or "$1,012.5" into cents. Null when it isn't a number >= 0 with at most 2 decimals. */
export function parseCents(text        )                {
  const s = text.replace(/[$,\s]/g, '');
  if (!/^\d*\.?\d{0,2}$/.test(s) || s === '' || s === '.') return null;
  const [whole = '0', frac = ''] = s.split('.');
  return Number(whole || '0') * 100 + Number((frac + '00').slice(0, 2));
}

/** Parses "15" or "15%" or "12.5" into basis points (1500 = 15%). 0..10000. */
export function parseBps(text        )                {
  const s = text.replace(/[%\s]/g, '');
  if (!/^\d*\.?\d{0,2}$/.test(s) || s === '' || s === '.') return null;
  const v = Math.round(Number(s) * 100);
  return v >= 0 && v <= 10_000 ? v : null;
}

function group(n        )         {
  return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

/** -140280 -> "-$1,402.80" */
export function money(cents        )         {
  const neg = cents < 0;
  const abs = Math.abs(Math.round(cents));
  return `${neg ? '-' : ''}$${group(Math.floor(abs / 100))}.${String(abs % 100).padStart(2, '0')}`;
}

/** Signed, for differences: "+$12.00" / "-$12.00" / "$0.00". */
export function signedMoney(cents        )         {
  if (cents === 0) return money(0);
  return cents > 0 ? `+${money(cents)}` : money(cents);
}

/** Form 8949 style: negative amounts in parentheses, no dollar sign. */
export function formMoney(cents        )         {
  const abs = Math.abs(Math.round(cents));
  const s = `${group(Math.floor(abs / 100))}.${String(abs % 100).padStart(2, '0')}`;
  return cents < 0 ? `(${s})` : s;
}

/** 853145 -> "$85.3145"; 850000 -> "$85.00"; at least two decimals, at most four. */
export function price(e4        )         {
  const whole = Math.floor(e4 / E4);
  let frac = String(e4 % E4).padStart(4, '0').replace(/0+$/, '');
  if (frac.length < 2) frac = frac.padEnd(2, '0');
  return `$${group(whole)}.${frac}`;
}

/** 421250 -> "42.125"; 420000 -> "42". */
export function shares(e4        )         {
  const whole = Math.floor(e4 / E4);
  const frac = String(e4 % E4).padStart(4, '0').replace(/0+$/, '');
  return frac ? `${group(whole)}.${frac}` : group(whole);
}

/** For pre-filling a text field from a stored e4 value: "85.3145", "42". */
export function e4Text(e4                           )         {
  if (e4 === null || e4 === undefined) return '';
  return (price(e4).slice(1).replace(/,/g, '').replace(/\.00$/, '') || '0');
}

export function centsText(cents                           )         {
  if (cents === null || cents === undefined) return '';
  return money(cents).slice(1).replace(/,/g, '');
}

/** 1500 -> "15%"; 1250 -> "12.5%". */
export function pct(bps        )         {
  return `${String(bps / 100).replace(/\.0+$/, '')}%`;
}
