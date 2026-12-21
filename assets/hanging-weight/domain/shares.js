// The app's src/domain/shares.ts with type annotations stripped by
// scripts/hanging-weight-calculator.mjs. Do not edit.
/**
 * Fractions of an animal, as whole 48ths. 48 divides by 2, 3, 4, 6, 8 and 16,
 * so halves, thirds, quarters and eighths always add up to exactly one animal
 * and "is it oversold" is an integer comparison, never a rounding question.
 */
export const WHOLE = 48;

export const SIZES = [
  { units: 48, label: 'Whole' },
  { units: 24, label: 'Half' },
  { units: 16, label: 'Third' },
  { units: 12, label: 'Quarter' },
  { units: 6, label: 'Eighth' },
]         ;

const GLYPH                         = { 48: 'whole', 24: '½', 16: '⅓', 32: '⅔', 12: '¼', 36: '¾', 6: '⅛', 18: '⅜', 30: '⅝', 42: '⅞', 8: '⅙', 40: '⅚' };

const gcd = (a        , b        )         => (b === 0 ? a : gcd(b, a % b));

/** 24 -> "½", 48 -> "whole", 28 -> "7/12", 60 -> "1¼". */
export function fractionText(units        )         {
  if (units > WHOLE) {
    const over = units % WHOLE;
    return `${Math.floor(units / WHOLE)}${over ? (GLYPH[over] ?? ` ${fractionText(over)}`) : ''}`;
  }
  const g = GLYPH[units];
  if (g) return g;
  const d = gcd(units, WHOLE);
  return `${units / d}/${WHOLE / d}`;
}

/** "Half", "Quarter", or "⅜" for a size that isn't on the list. */
export function sizeName(units        )         {
  return SIZES.find((s) => s.units === units)?.label ?? fractionText(units);
}

                             
               
                                                          
               
                                                      
               
 

/** Shares of buyers who dropped out must be left out by the caller. */
export function allocate(units                   )             {
  const sold = units.reduce((n, u) => n + u, 0);
  return { sold, open: Math.max(0, WHOLE - sold), over: Math.max(0, sold - WHOLE) };
}

/** Why a share of this size can't be sold, or null when it fits. */
export function refuse(units        , open        )                {
  if (units <= open) return null;
  return open === 0 ? 'Every share of this animal is spoken for.' : `Only ${fractionText(open)} is still open.`;
}

export function allocationText(a            )         {
  if (a.over) return `Oversold by ${fractionText(a.over)}`;
  if (a.open === 0) return 'All spoken for';
  if (a.sold === 0) return 'Nothing spoken for yet';
  return `${fractionText(a.open)} still open`;
}
