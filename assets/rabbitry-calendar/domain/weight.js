// The app's src/domain/weight.ts with type annotations stripped by
// scripts/rabbitry-calendar-gestation.mjs. Do not edit.
/**
 * Rabbit weights, stored in ounces and read the way a show card writes them.
 *
 * ARBA standards are in pounds and ounces, and breeders say "eight four" for 8
 * lb 4 oz. Decimal pounds (8.25) are what a kitchen scale shows. Both are
 * accepted; ounces are what is stored, so no rounding happens twice.
 */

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
 */
export function parseWeight(text        )                {
  const t = text.trim().toLowerCase().replace(',', '.');
  if (!t) return null;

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

function positive(n        )                {
  // 40 lb is past any domestic breed; a typo, not a rabbit.
  return Number.isFinite(n) && n > 0 && n <= 640 ? n : null;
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
    .replace(/(\S+) oz/, (_m, n        ) => `${n} ${n === '1' ? 'ounce' : 'ounces'}`);
}

/**
 * One litter weighing in words: "8 kits · 1 lb 4 oz · 2.5 oz each", and the
 * same for a screen reader. One kit's weight is its average, so it is said once.
 */
export function describeWeighing(kits        , totalOz        )                                   {
  const count = `${kits} ${kits === 1 ? 'kit' : 'kits'}`;
  const average = formatAverageOz(kits > 0 ? totalOz / kits : null);
  if (kits === 1) return { text: dotted([count, average]), spoken: [count, spoken(average)].filter(Boolean).join(', ') };
  const total = formatOz(totalOz);
  return {
    text: dotted([count, total, average && `${average} each`]),
    spoken: [count, total && `${spoken(total)} in total`, average && `${spoken(average)} each`].filter(Boolean).join(', '),
  };
}
