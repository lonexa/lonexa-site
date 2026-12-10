/**
 * The ranges a reading is judged against, and where each one comes from.
 *
 * Every number here is also in `rules/ga125.json` with the sentence it was
 * copied from, and `rules.test.ts` fails if the two drift apart. The app never
 * says the water is "safe"; it says a reading is inside or outside a published
 * range, and names the range.
 *
 * Two kinds of number, kept apart on purpose:
 *
 * - **target**: what a tub manufacturer tells owners to keep the water at
 *   (Marquis's water-care pages, one manufacturer throughout, so the ranges
 *   agree with each other).
 * - **ceiling**: the level past which CDC tells a soaker to stop and talk to
 *   the owner. The app never doses past a ceiling and says plainly when a
 *   reading is over one.
 *
 * `aim` is where a dose tries to land: inside the target, nearer the low side
 * for anything that is cheaper to add than to remove.
 */

export type Sanitiser = 'chlorine' | 'bromine';

export type Param = 'sanitiser' | 'ph' | 'ta' | 'ch' | 'cya';

export interface Range {
  low: number;
  high: number;
  aim: number;
  /** CDC's minimum for soaking, where it gives one. */
  floor?: number;
  /** CDC's "talk to the operator or owner" level, where one exists. */
  ceiling?: number;
  unit: 'ppm' | '';
  sourceId: string;
}

export const SOURCES = {
  marquisSanitiser: {
    title: 'Marquis Spas — Testing sanitizer levels',
    url: 'https://www.marquisspas.com/hot-tubs/hot-tub-water-treatment/testing-sanitizer-levels',
  },
  marquisPh: {
    title: 'Marquis Spas — What is pH balance?',
    url: 'https://www.marquisspas.com/hot-tubs/hot-tub-water-treatment/what-is-ph-balance',
  },
  marquisTa: {
    title: 'Marquis Spas — What is total alkalinity?',
    url: 'https://www.marquisspas.com/hot-tubs/hot-tub-water-treatment/what-is-total-alkalinity',
  },
  marquisCh: {
    title: 'Marquis Spas — What is total hardness?',
    url: 'https://www.marquisspas.com/hot-tubs/hot-tub-water-treatment/what-is-total-hardness',
  },
  cdc: {
    title: 'CDC — What you can do to stay healthy in hot tubs',
    url: 'https://www.cdc.gov/healthy-swimming/safety/what-you-can-do-to-stay-healthy-in-hot-tubs.html',
  },
  jacuzziDrain: {
    title: 'Jacuzzi — How often to change hot tub water',
    url: 'https://www.jacuzzi.com/en-us/How-Often-to-Change-Hot-Tub-Water.html',
  },
  jacuzziFilter: {
    title: 'Jacuzzi — Hot tub filter cleaning made easy',
    url: 'https://www.jacuzzi.com/en-ca/Hot-Tub-Filter-Cleaning-Made-Easy.html',
  },
} as const;

export type SourceId = keyof typeof SOURCES;

export const SANITISER_RANGE: Record<Sanitiser, Range> = {
  // "Free chlorine ... The target range is between 3 to 5 ppm." CDC: "at
  // least 3 parts per million" and "If the reading is above 10ppm, talk to the
  // operator or owner."
  chlorine: { low: 3, high: 5, aim: 4, floor: 3, ceiling: 10, unit: 'ppm', sourceId: 'marquisSanitiser' },
  // "Bromine tablets and granules have target range of 4 to 6 ppm." CDC:
  // "Bromine: 4–8 ppm. If the reading is above 8ppm, talk to the operator or
  // owner."
  bromine: { low: 4, high: 6, aim: 5, floor: 4, ceiling: 8, unit: 'ppm', sourceId: 'marquisSanitiser' },
};

export const RANGES: Record<Exclude<Param, 'sanitiser' | 'cya'>, Range> = {
  // "The target range for hot tub water is between 7.4 and 7.6." Marquis also
  // calls below 7.2 and above 7.8 out of balance; those are the edges used for
  // "act now" versus "drifting". CDC's soaking range is "pH: 7.0–7.8".
  ph: { low: 7.4, high: 7.6, aim: 7.5, floor: 7.0, ceiling: 7.8, unit: '', sourceId: 'marquisPh' },
  // "The target range is 80 to 140 ppm."
  ta: { low: 80, high: 140, aim: 100, unit: 'ppm', sourceId: 'marquisTa' },
  // "The target range is between 150 and 250 parts-per-million (ppm)."
  ch: { low: 150, high: 250, aim: 200, unit: 'ppm', sourceId: 'marquisCh' },
};

/** Marquis: "A pH value below 7.2 ... A pH value above 7.8 ..." */
export const PH_OUT_OF_BALANCE = { low: 7.2, high: 7.8 } as const;

export function rangeFor(param: Exclude<Param, 'cya'>, sanitiser: Sanitiser): Range {
  return param === 'sanitiser' ? SANITISER_RANGE[sanitiser] : RANGES[param];
}

export const PARAM_LABEL: Record<Param, string> = {
  sanitiser: 'Sanitiser',
  ph: 'pH',
  ta: 'Alkalinity',
  ch: 'Calcium hardness',
  cya: 'Cyanuric acid',
};

export function sanitiserLabel(sanitiser: Sanitiser): string {
  return sanitiser === 'chlorine' ? 'Free chlorine' : 'Bromine';
}

export function paramLabel(param: Param, sanitiser: Sanitiser): string {
  return param === 'sanitiser' ? sanitiserLabel(sanitiser) : PARAM_LABEL[param];
}
