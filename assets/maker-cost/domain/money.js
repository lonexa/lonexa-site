// The app's src/domain/money.ts with type annotations stripped by
// scripts/maker-cost-crochet.mjs. Do not edit.
/**
 * Money, in any currency.
 *
 * Every amount is stored as an integer count of hundredths of the seller's
 * currency ("cents" below, whatever the currency is). Intermediate results such
 * as a unit cost of 0.4166… cents per sticker stay fractional on purpose and are
 * rounded once, at the end, so twelve parts at a fraction of a cent each do not
 * pick up twelve rounding errors.
 *
 * Pure: no React, no React Native. Tested with node --test.
 */

import { commaDecimals, firstCurrency, language, locale } from '../i18n/index.js';

/** A short list for the picker. Any ISO 4217 code typed in Settings also works. */
export const COMMON_CURRENCIES = ['USD', 'CAD', 'GBP', 'EUR', 'AUD', 'NZD']         ;

/** The currencies on the picker: the phone's own come first in Portuguese. */
export function currencyChoices()                    {
  if (language() !== 'pt') return COMMON_CURRENCIES;
  return firstCurrency() === 'EUR' ? ['EUR', 'BRL', 'USD'] : ['BRL', 'EUR', 'USD'];
}

/** Round half away from zero to a whole cent. */
export function roundCents(cents        )         {
  if (!Number.isFinite(cents)) return 0;
  return Math.sign(cents) * Math.round(Math.abs(cents));
}

/** True for a plausible ISO 4217 code: three letters. */
export function isCurrencyCode(code        )          {
  return /^[A-Z]{3}$/.test(code);
}

/**
 * One formatter per currency and number of decimals, kept for as long as the app
 * is open. On Android each `new Intl.NumberFormat` builds a Java formatter, and a
 * long list formats hundreds of amounts every time it is drawn. null = this
 * runtime does not know the code.
 */
const formatters = new Map                                  ();

function formatterFor(currency        , maximumFractionDigits        )                           {
  const words = language() === 'pt' ? locale() : undefined; // English follows the phone, as before
  const key = `${words ?? ''}/${currency}/${maximumFractionDigits}`;
  let f = formatters.get(key);
  if (f === undefined) {
    try {
      f = new Intl.NumberFormat(words, { style: 'currency', currency, minimumFractionDigits: 2, maximumFractionDigits });
    } catch {
      f = null;
    }
    formatters.set(key, f);
  }
  return f;
}

/**
 * "$12.50", "£3.20", "CA$4.00". Falls back to "XYZ 12.50" if this runtime's
 * Intl does not know the code, so a typo in Settings never crashes a screen.
 */
export function formatMoney(cents        , currency = 'USD')         {
  const amount = roundCents(cents) / 100;
  try {
    const f = formatterFor(currency, 2);
    if (f) return f.format(amount);
  } catch {
    // Some runtimes only refuse a code when they format with it.
  }
  return `${currency} ${amount.toFixed(2)}`;
}

/** Unit costs are often fractions of a cent: show up to 4 decimals of the currency, trimmed. */
export function formatUnitCost(cents        , currency = 'USD')         {
  const amount = cents / 100;
  if (Math.abs(cents) >= 100 || Number.isInteger(cents)) return formatMoney(cents, currency);
  try {
    const f = formatterFor(currency, 4);
    if (f) return f.format(amount);
  } catch {
    // As in formatMoney.
  }
  return `${currency} ${amount.toFixed(4).replace(/0+$/, '').replace(/\.$/, '')}`;
}

/**
 * "12.50", "12,50", "$12.50", " 12 " -> 1250. Empty -> null. Anything that is
 * not a non-negative number -> NaN, so the form can say so.
 */
export function parseMoney(input        )                {
  // Drop spaces and currency symbols; any letter left over means it is not a number.
  const s = input
    .trim()
    .replace(/^[A-Z]{1,2}\$/i, '') // "R$ 12,50", "US$ 12.50"
    .replace(/[^\p{L}\d.,-]/gu, '');
  if (s === '') return null;
  if (/\p{L}/u.test(s)) return Number.NaN;
  const n = parseDecimal(s);
  if (n === null || n < 0) return Number.NaN;
  return roundCents(n * 100);
}

/**
 * Money, counts, minutes and percentages: "2.5", "2,5", "1,000", "1,000.5" ->
 * number. Empty -> null. Garbage -> null.
 *
 * A comma before exactly three digits groups thousands, on any phone that is
 * not in Portuguese: nobody types a price, a batch or a markup to a thousandth.
 */
export function parseDecimal(input        )                {
  return read(input, false);
}

/**
 * An amount of material, where "1,250" may be 1250 beads or 1.25 kg. The phone
 * decides: one that writes 1,5 for one and a half means 1.25. `readAs` tells
 * the person which it was.
 */
export function parseQty(input        )                {
  return read(input, commaDecimals());
}

/** What `parseQty` made of text that could mean two numbers, to show by the box. Null when there is only one. */
export function readAs(input        )                {
  return language() !== 'pt' && /^[1-9]\d{0,2},\d{3}$/.test(input.trim()) ? parseQty(input) : null;
}

/** `lone`: a single comma is a decimal one, even before three digits. */
function read(input        , lone         )                {
  let s = input.trim();
  if (s === '') return null;
  if (language() === 'pt') {
    // In Portuguese a dot groups thousands: "1.000,50" and "1.500". A lone "2.5" is still two and a half, for keypads without a comma.
    if (/^\d{1,3}(\.\d{3})+,\d*$/.test(s) || /^[1-9]\d{0,2}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
    // "1,000.50" -> thousands comma; "2,5" -> decimal comma.
    if (s.includes('.') && s.includes(',')) s = s.replace(/,/g, '');
    else s = s.replace(',', '.');
  } else if (lone && /^-?\d*,\d*$/.test(s)) s = s.replace(',', '.');
  else if (/^-?[1-9]\d{0,2}(,\d{3})+(\.\d*)?$/.test(s)) s = s.replace(/,/g, '');
  else if (/^-?(0*,\d*|\d+,\d{0,2})$/.test(s)) s = s.replace(',', '.');
  // Any comma still here is in a wrong place ("1,00,0"), and the text is refused.
  if (!/^-?\d*\.?\d+$|^-?\d+\.$/.test(s)) return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

/** A plain number's text with the decimal mark of the phone's language. */
function decimal(text        )         {
  return language() === 'pt' ? text.replace('.', ',') : text;
}

/** Cents back to the plain text a field shows when editing: 1250 -> "12.50". */
export function centsToInput(cents                           )         {
  if (cents === null || cents === undefined) return '';
  return decimal((cents / 100).toFixed(2));
}

/** A quantity for display: 0.5 -> "0.5", 2 -> "2", 0.16666 -> "0.167". */
export function formatQty(q        )         {
  if (Number.isInteger(q)) return String(q);
  return decimal(String(Math.round(q * 1000) / 1000));
}
