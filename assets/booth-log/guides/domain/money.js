// Booth Log src/domain/money.ts with type annotations stripped by
// scripts/booth-log-guides.mjs. Do not edit; edit the app and re-run it.
/**
 * Money, as an integer count of cents. No float ever touches it.
 *
 * This app exists to sum small amounts over a whole season and divide the
 * result by hours worked. Floats are wrong for that: 0.1 + 0.2 is not 0.3, and
 * the error compounds once per sale. Every amount here is an integer, every
 * division rounds explicitly, and the only place a decimal point appears is in
 * a string being shown to a person.
 */

/** An integer count of cents. 1800 is $18.00. May be negative: a loss is real. */
                           

const CENTS_RE = /^-?\d*(?:[.,]\d{0,2})?$/;
/** Commas that group thousands: "1,000", "12,500.50". */
const GROUPED_RE = /^-?[1-9]\d{0,2}(?:,\d{3})+(?:\.\d{0,2})?$/;

/**
 * Read a typed amount into cents, or null if it is not an amount.
 *
 * Returns null rather than 0 for empty or malformed input. A vendor who has
 * not yet typed the booth fee and a vendor whose booth was free are different
 * situations, and collapsing them to 0 quietly reports a profit that includes
 * a cost nobody entered.
 *
 * A comma before exactly three digits groups thousands, which is also how
 * `formatCents` fills a box; before one or two it is the decimal separator.
 * Tolerates a leading currency symbol and spaces, and pads a short decimal so
 * "5.5" is $5.50 and not 55c.
 */
export function parseCents(input        )               {
  const typed = input.trim().replace(/^[^\d.,-]+/, '').replace(/\s/g, '');
  const cleaned = GROUPED_RE.test(typed) ? typed.replace(/,/g, '') : typed;
  if (cleaned === '' || cleaned === '-' || !CENTS_RE.test(cleaned)) return null;

  const negative = cleaned.startsWith('-');
  const body = negative ? cleaned.slice(1) : cleaned;
  const [whole = '', fraction = ''] = body.split(/[.,]/);
  if (whole === '' && fraction === '') return null;

  const dollars = whole === '' ? 0 : Number(whole);
  const cents = Number(fraction.padEnd(2, '0'));
  if (!Number.isFinite(dollars) || !Number.isFinite(cents)) return null;

  const total = dollars * 100 + cents;
  return negative ? -total : total;
}

/**
 * Render cents for a person, always with two decimals.
 *
 * `signed` prefixes a `+` on positive amounts, which is what a profit-and-loss
 * line needs; without it a gain and a cost look identical at a glance.
 */
export function formatCents(
  value       ,
  options                                        = {},
)         {
  const { signed = false, symbol = '$' } = options;
  const negative = value < 0;
  const abs = Math.abs(Math.trunc(value));
  const whole = Math.floor(abs / 100).toLocaleString('en-US');
  const fraction = String(abs % 100).padStart(2, '0');
  const sign = negative ? '-' : signed ? '+' : '';
  return `${sign}${symbol}${whole}.${fraction}`;
}

/**
 * Divide cents by a count and round to the nearest cent, half away from zero.
 *
 * `Math.round` breaks ties toward positive infinity, so -250/100 rounds to -2
 * where +250/100 rounds to +3. On a screen that puts a loss and a profit of the
 * same size one cent apart, which looks like a bug and undermines the claim
 * that every number is traceable. Returns null for a zero or invalid divisor
 * rather than Infinity or NaN.
 */
export function divideCents(total       , by        )               {
  if (!Number.isFinite(by) || by === 0) return null;
  const exact = total / by;
  return exact < 0 ? -Math.round(-exact) : Math.round(exact);
}

/** Sum cents. Empty sums to 0, which is the correct answer for no rows. */
export function sumCents(values                  )        {
  let total = 0;
  for (const v of values) total += v;
  return total;
}
