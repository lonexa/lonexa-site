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

/** Average kit weight from a litter weighing. */
export function perKit(totalOz        , kits        )                {
  if (!(kits > 0) || !(totalOz > 0)) return null;
  return Math.round((totalOz / kits) * 10) / 10;
}
