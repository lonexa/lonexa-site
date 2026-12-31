// The app's src/i18n/index.ts with type annotations stripped by
// scripts/maker-cost-crochet.mjs. Do not edit.
import { pt } from './pt.js';

/**
 * The app's words in the phone's language: English, or Portuguese when the
 * phone is set to it. The English sentence is the key, so the screens still read
 * as English and a sentence without a translation shows in English, never blank.
 *
 * Call these while drawing, never at module scope: the language is read once,
 * on first use.
 *
 * Pure (no React Native), because the exports and fee labels in src/domain use
 * it. src/i18n/coverage.test.ts fails when a sentence is not translated.
 */
                                   
                                              

let tag                = null;

/** The phone's locale, like "pt-BR". Tests pass their own; null goes back to the phone's. */
export function setLocale(locale               )       {
  tag = locale;
}

export function locale()         {
  if (tag === null) {
    try {
      tag = Intl.DateTimeFormat().resolvedOptions().locale;
    } catch {
      tag = 'en-US';
    }
  }
  return tag;
}

export function language()           {
  return /^pt\b/i.test(locale()) ? 'pt' : 'en';
}

/** Put the values into a sentence with {name} in it. */
function fill(text        , values         )         {
  return values ? text.replace(/\{(\w+)\}/g, (whole, name        ) => (name in values ? String(values[name]) : whole)) : text;
}

/** This English sentence in the phone's language. */
export function t(english        , values         )         {
  return fill((language() === 'pt' ? pt[english] : undefined) ?? english, values);
}

/** One or many, with {n} for the number. */
export function tn(n        , one        , many        , values         )         {
  return t(n === 1 ? one : many, { n, ...values });
}

/** A saved YYYY-MM-DD the way the phone's language writes it. English keeps it as it is. */
export function showDate(iso        )         {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  return m && language() === 'pt' ? `${m[3]}/${m[2]}/${m[1]}` : iso;
}

/** Whether this phone writes one and a half as "1,5". The app's words can be English on such a phone. */
export function commaDecimals()          {
  try {
    return new Intl.NumberFormat(locale()).format(1.5).includes(',');
  } catch {
    return false;
  }
}

/** The currency a new phone starts with. Changed in Pricing. */
export function firstCurrency()         {
  if (language() !== 'pt') return 'USD';
  return /[-_]PT\b/i.test(locale()) ? 'EUR' : 'BRL';
}
