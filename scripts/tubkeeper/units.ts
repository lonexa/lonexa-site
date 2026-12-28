/**
 * US gallons and °F, or litres and °C.
 *
 * This is a display setting and nothing else. The database holds US gallons,
 * °F and grams, exactly as it has since 1.0.0, so a saved tub or a restored
 * backup reads the same whichever way this is set. Numbers are converted on
 * the way to the screen and once on the way in, never in the database, so
 * switching back and forth cannot wear a volume down by rounding.
 *
 * Pure: no React Native, so `node --test` can load it. Where the choice is
 * kept is `src/state/units.ts`.
 */
export type Units = 'us' | 'metric';

export const LITRES_PER_GALLON = 3.785411784;

/** The volumes setup and Settings accept, in the gallons they are stored in. */
export const MIN_GALLONS = 50;
export const MAX_GALLONS = 5000;

/** The United States and the territories that buy water by the US gallon. */
const US_REGIONS = new Set(['US', 'PR', 'GU', 'VI', 'AS', 'MP', 'UM']);

export function isUnits(value: unknown): value is Units {
  return value === 'us' || value === 'metric';
}

/**
 * The region in a locale, or null when it names none.
 *
 * Takes both spellings in use: "en-CA" (BCP 47) and Android's own
 * `Locale.toString()`, "en_CA" or "zh_TW_#Hant" or "en_GB_#u-mu-celsius".
 * Anything after "#" or a one-letter extension is not a region.
 */
export function regionOf(locale: string | null | undefined): string | null {
  if (!locale) return null;
  const parts = locale.split('#')[0]!.split(/[-_]/);
  for (const part of parts.slice(1)) {
    if (part.length === 1) return null;
    if (/^[A-Za-z]{2}$/.test(part) || /^\d{3}$/.test(part)) return part.toUpperCase();
  }
  return null;
}

/** A phone that names no region gets what the app has always shown. */
export function isOutsideUS(region: string | null): boolean {
  return region !== null && !US_REGIONS.has(region);
}

/** What a new tub starts on, before the owner says otherwise. */
export function defaultUnits(region: string | null): Units {
  return isOutsideUS(region) ? 'metric' : 'us';
}

export interface UnitsView {
  units: Units;
  /** Say plainly that the ranges are US figures and local advice can differ. */
  usRangesNote: boolean;
}

/**
 * What the screens show, from the saved choice and the phone's region.
 *
 * No saved choice means a tub from before this setting existed: it stays on
 * gallons and °F with nothing added, wherever the phone is. Setup saves a
 * choice for every new tub, so only those get a note from the region.
 */
export function unitsView(saved: Units | null, region: string | null): UnitsView {
  if (saved === null) return { units: 'us', usRangesNote: false };
  return { units: saved, usRangesNote: saved === 'metric' || isOutsideUS(region) };
}

// ---------------------------------------------------------------- volume

export function toLitres(gallons: number): number {
  return gallons * LITRES_PER_GALLON;
}

export function toGallons(litres: number): number {
  return litres / LITRES_PER_GALLON;
}

/** A typed volume, in the gallons it is stored in. */
export function volumeToGallons(typed: number, units: Units): number {
  return units === 'metric' ? toGallons(typed) : typed;
}

/** The whole number that goes in a volume box. */
export function volumeNumber(gallons: number, units: Units): string {
  return String(Math.round(units === 'metric' ? toLitres(gallons) : gallons));
}

/** "400 gallons" or "1500 litres". */
export function volumeWords(gallons: number, units: Units): string {
  return `${volumeNumber(gallons, units)} ${units === 'metric' ? 'litres' : 'gallons'}`;
}

/** "gallons" or "litres", for a sentence. */
export function volumeUnit(units: Units): string {
  return units === 'metric' ? 'litres' : 'gallons';
}

/** The same volume the other way, to catch a number typed in the wrong unit. */
export function volumeOtherWay(gallons: number, units: Units): string {
  return units === 'metric' ? `${volumeNumber(gallons, 'us')} US gallons` : `${volumeNumber(gallons, 'metric')} litres`;
}

export function plausibleGallons(gallons: number | null): boolean {
  return gallons !== null && gallons >= MIN_GALLONS && gallons <= MAX_GALLONS;
}

// ---------------------------------------------------------------- temperature

function places(n: number, by: number): number {
  const f = 10 ** by;
  return Math.round(n * f) / f;
}

/** To a tenth of a degree, which is as fine as a tub's own display goes. */
export function toCelsius(tempF: number): number {
  return places(((tempF - 32) * 5) / 9, 1);
}

/**
 * A typed temperature, in the °F it is stored in. A tenth of a °C is 0.18°F,
 * so two decimals hold it exactly and it comes back as the number typed.
 */
export function tempToF(typed: number | null, units: Units): number | null {
  if (typed === null || units === 'us') return typed;
  return places((places(typed, 1) * 9) / 5 + 32, 2);
}

export function tempFrom(tempF: number | null, units: Units): number | null {
  return tempF === null || units === 'us' ? tempF : toCelsius(tempF);
}

/** The temperature box: its unit, step, first tap and limits. */
export const TEMP_INPUT = {
  us: { unit: '°F', step: 1, start: 102, min: 40, max: 110, decimals: 0, assumed: '100°F' },
  metric: { unit: '°C', step: 0.5, start: 38, min: 4.5, max: 43, decimals: 1, assumed: '38°C' },
} as const;
