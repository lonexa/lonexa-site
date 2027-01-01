// The app's src/domain/weight.ts with type annotations stripped by
// scripts/rabbitry-calendar-gestation.mjs. Do not edit.
/**
 * Rabbit weights, stored in ounces and read the way a show card writes them.
 *
 * ARBA standards are in pounds and ounces, and breeders say "eight four" for 8
 * lb 4 oz. Decimal pounds (8.25) are what a kitchen scale shows. Both are
 * accepted; ounces are what is stored, so no rounding happens twice.
 *
 * Kilograms are a way of typing and showing the same stored ounces. Every
 * function here answers in pounds and ounces unless it is told 'kg'.
 */
                                              

const GRAMS_PER_OZ = 28.349523125;
/** The heaviest weight taken: 40 lb, in ounces. Past any domestic breed, so a typo. */
const MAX_OZ = 640;

/** "3.75 kg", "850 g". To the gram, which is as fine as a kitchen scale reads. */
function formatGrams(oz        , places       )         {
  const scale = 10 ** places;
  const grams = Math.round(oz * GRAMS_PER_OZ * scale) / scale;
  if (grams === 0) return places ? 'under 0.1 g' : 'under 1 g';
  return grams < 1000 ? `${grams} g` : `${Math.round(grams) / 1000} kg`;
}

/** What the weight boxes say, in each. */
export const WEIGHT_WORDS                                                                                                     = {
  lb: { placeholder: '8 4 or 8.25', litterPlaceholder: '3 4 or 3.25', hint: 'Pounds and ounces ("8 4") or decimal pounds.', fix: 'Try "8 4" or "8.25".' },
  kg: { placeholder: '3.75 or 3750', litterPlaceholder: '1.45 or 1450', hint: 'Kilograms ("3.75") or grams ("3750").', fix: 'Try "3.75", "3750" or "850 g".' },
};

/** Whole grams, for the spreadsheet. */
export const gramsOf = (oz        )         => Math.round(oz * GRAMS_PER_OZ);

/** A weight in the units picked in Settings. */
export function formatWeight(oz                           , units             )         {
  if (units === 'lb') return formatOz(oz);
  if (oz === null || oz === undefined || !Number.isFinite(oz) || oz <= 0) return '';
  return formatGrams(oz, 0);
}

export function formatOz(oz                           )         {
  if (oz === null || oz === undefined || !Number.isFinite(oz) || oz <= 0) return '';
  const whole = Math.round(oz);
  const lb = Math.floor(whole / 16);
  const rest = whole % 16;
  if (lb === 0) return `${rest} oz`;
  if (rest === 0) return `${lb} lb`;
  return `${lb} lb ${rest} oz`;
}

/**
 * Read what a breeder typed. Null when it is not a weight yet.
 *
 *   "8.25"         decimal pounds
 *   "8 4"          8 lb 4 oz
 *   "8lb 4oz"      the same, written out
 *   "8 lb"         pounds only
 *   "12 oz"        ounces only, for kits
 *   "3.75 kg"      kilograms, "3 kg 750 g" and "850 g", whichever units are on
 *
 * With kilograms on, a number with no unit is kilograms ("3.75") or, from 100
 * up, grams ("3750"). In between it could be either, so it is not a weight yet.
 */
export function parseWeight(text        , units              = 'lb')                {
  const typed = text.trim().toLowerCase();
  if (!typed) return null;

  const metric = parseMetric(typed, units);
  if (metric !== undefined) return metric;

  const t = typed.replace(',', '.');

  const ozOnly = /^(\d+(?:\.\d+)?)\s*oz$/.exec(t);
  if (ozOnly) return positive(Number(ozOnly[1]));

  const lbOz = /^(\d+)\s*(?:lbs?|#)?\s+(\d+(?:\.\d+)?)\s*(?:oz)?$/.exec(t);
  if (lbOz) {
    const oz = Number(lbOz[2]);
    if (oz >= 16) return null;
    return positive(Number(lbOz[1]) * 16 + oz);
  }

  const lbCompact = /^(\d+)\s*(?:lbs?|#)\s*(\d+(?:\.\d+)?)\s*oz$/.exec(t);
  if (lbCompact) {
    const oz = Number(lbCompact[2]);
    if (oz >= 16) return null;
    return positive(Number(lbCompact[1]) * 16 + oz);
  }

  const lb = /^(\d+(?:\.\d+)?)\s*(?:lbs?|#)?$/.exec(t);
  if (lb) return positive(Math.round(Number(lb[1]) * 16 * 10) / 10);

  return null;
}

/** Undefined when the text isn't metric, so the pounds rules get their turn. */
function parseMetric(typed        , units             )                            {
  // "3,750 g" and "3.750 g" are 3750: nobody weighs a rabbit to a thousandth of a gram.
  const grams = /^(\d+(?:[.,]\d+)?)\s*(?:g|grams?)$/.exec(typed);
  if (grams) return fromGrams(Number(/^\d{1,3}[.,]\d{3}$/.test(grams[1] ) ? grams[1] .replace(/[.,]/, '') : grams[1] .replace(',', '.')));

  const both = /^(\d+)\s*(?:kgs?|kilos?)\s*(\d{1,3})\s*(?:g|grams?)?$/.exec(typed);
  if (both) return fromGrams(Number(both[1]) * 1000 + Number(both[2]));

  const kilos = /^(\d+(?:[.,]\d+)?)\s*(?:kgs?|kilos?)$/.exec(typed);
  if (kilos) return fromGrams(Number(kilos[1] .replace(',', '.')) * 1000);

  const bare = /^\d+(?:[.,]\d+)?$/.test(typed);
  if (units !== 'kg') return undefined;
  if (!bare) return /lb|oz|#/.test(typed) ? undefined : null;
  const n = Number(typed.replace(',', '.'));
  return n >= 100 ? fromGrams(n) : fromGrams(n * 1000);
}

function fromGrams(grams        )                {
  return positive(grams / GRAMS_PER_OZ);
}

function positive(n        )                {
  return Number.isFinite(n) && n > 0 && n <= MAX_OZ ? n : null;
}

/**
 * An average, to a tenth of an ounce when it isn't whole: "2.5 oz", "2 oz",
 * "1 lb 2.5 oz". Only for averages: a weight someone entered goes through
 * `formatOz`, which the pedigree, the CSV files and the edit forms share.
 */
export function formatAverageOz(oz                           )         {
  if (oz === null || oz === undefined || !Number.isFinite(oz) || oz <= 0) return '';
  // Whole tenths first, so 15.97 oz carries into "1 lb" and never prints "16.0 oz".
  const tenths = Math.round(oz * 10);
  if (tenths === 0) return 'under 0.1 oz';
  const lb = Math.floor(tenths / 160);
  const rest = (tenths % 160) / 10;
  const ounces = Number.isInteger(rest) ? `${rest} oz` : `${rest.toFixed(1)} oz`;
  if (lb === 0) return ounces;
  return rest === 0 ? `${lb} lb` : `${lb} lb ${ounces}`;
}

/** Parts with a dot between, no part ever split over two lines ("1 lb" / "2.5 oz each"). */
function dotted(parts          )         {
  return parts.filter(Boolean).map((p) => p.replaceAll(' ', '\u00a0')).join(' · ');
}

/** "1 lb 2.5 oz" the way a screen reader should say it. */
function spoken(weight        )         {
  return weight
    .replace(/(\S+) lb/, (_m, n        ) => `${n} ${n === '1' ? 'pound' : 'pounds'}`)
    .replace(/(\S+) oz/, (_m, n        ) => `${n} ${n === '1' ? 'ounce' : 'ounces'}`)
    .replace(/(\S+) kg/, (_m, n        ) => `${n} ${n === '1' ? 'kilogram' : 'kilograms'}`)
    .replace(/(\S+) g$/, (_m, n        ) => `${n} ${n === '1' ? 'gram' : 'grams'}`);
}

/**
 * One litter weighing in words: "8 kits · 1 lb 4 oz · 2.5 oz each", and the
 * same for a screen reader. One kit's weight is its average, so it is said once.
 */
export function describeWeighing(kits        , totalOz        , units              = 'lb')                                   {
  const count = `${kits} ${kits === 1 ? 'kit' : 'kits'}`;
  const each = kits > 0 ? totalOz / kits : null;
  const average = units === 'lb' ? formatAverageOz(each) : each !== null && each > 0 ? formatGrams(each, 1) : '';
  if (kits === 1) return { text: dotted([count, average]), spoken: [count, spoken(average)].filter(Boolean).join(', ') };
  const total = formatWeight(totalOz, units);
  return {
    text: dotted([count, total, average && `${average} each`]),
    spoken: [count, total && `${spoken(total)} in total`, average && `${spoken(average)} each`].filter(Boolean).join(', '),
  };
}
