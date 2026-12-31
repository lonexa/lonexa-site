import { pt } from './pt.ts';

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
export type Language = 'en' | 'pt';
type Values = Record<string, string | number>;

let tag: string | null = null;

/** The phone's locale, like "pt-BR". Tests pass their own; null goes back to the phone's. */
export function setLocale(locale: string | null): void {
  tag = locale;
}

export function locale(): string {
  if (tag === null) {
    try {
      tag = Intl.DateTimeFormat().resolvedOptions().locale;
    } catch {
      tag = 'en-US';
    }
  }
  return tag;
}

export function language(): Language {
  return /^pt\b/i.test(locale()) ? 'pt' : 'en';
}

/** Put the values into a sentence with {name} in it. */
function fill(text: string, values?: Values): string {
  return values ? text.replace(/\{(\w+)\}/g, (whole, name: string) => (name in values ? String(values[name]) : whole)) : text;
}

/** This English sentence in the phone's language. */
export function t(english: string, values?: Values): string {
  return fill((language() === 'pt' ? pt[english] : undefined) ?? english, values);
}

/** One or many, with {n} for the number. */
export function tn(n: number, one: string, many: string, values?: Values): string {
  return t(n === 1 ? one : many, { n, ...values });
}

/** A saved YYYY-MM-DD the way the phone's language writes it. English keeps it as it is. */
export function showDate(iso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  return m && language() === 'pt' ? `${m[3]}/${m[2]}/${m[1]}` : iso;
}

/** Whether this phone writes one and a half as "1,5". The app's words can be English on such a phone. */
export function commaDecimals(): boolean {
  try {
    return new Intl.NumberFormat(locale()).format(1.5).includes(',');
  } catch {
    return false;
  }
}

/** The currency a new phone starts with. Changed in Pricing. */
export function firstCurrency(): string {
  if (language() !== 'pt') return 'USD';
  return /[-_]PT\b/i.test(locale()) ? 'EUR' : 'BRL';
}
