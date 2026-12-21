// The app's src/domain/numbers.ts with type annotations stripped by
// scripts/hanging-weight-calculator.mjs. Do not edit.
/**
 * Money is whole cents and weight is whole hundredths of a pound. Every line on
 * a bill is worked from the rounded figures printed on it, so a buyer with a
 * calculator gets the same answer.
 */

/** "4.75", "$1,762.25", "500" -> cents. "" -> null, not a number -> undefined. */
export function parseMoney(s        )                            {
  const t = s.replace(/[$,\s]/g, '');
  if (t === '') return null;
  if (!/^(\d{1,7})?(\.\d{0,2})?$/.test(t) || t === '.') return undefined;
  return Math.round(Number(t) * 100);
}

/** "742", "742.5", "1,310 lb" -> hundredths of a pound. Same null / undefined rule. */
export function parseLb(s        )                            {
  const t = s.toLowerCase().replace(/lbs?\.?$/, '').replace(/[,\s]/g, '');
  if (t === '') return null;
  if (!/^(\d{1,5})?(\.\d{0,2})?$/.test(t) || t === '.') return undefined;
  return Math.round(Number(t) * 100);
}

/** A percentage a farmer would type: 1 to 100, whole. */
export function parsePercent(s        )                            {
  const t = s.replace(/[%\s]/g, '');
  if (t === '') return null;
  return /^\d{1,3}$/.test(t) && Number(t) >= 1 && Number(t) <= 100 ? Number(t) : undefined;
}

/** 176225 -> "$1,762.25", -500 -> "−$5.00". */
export function money(cents        )         {
  const a = Math.abs(cents);
  const whole = Math.floor(a / 100).toLocaleString('en-US');
  return `${cents < 0 ? '−' : ''}$${whole}.${String(a % 100).padStart(2, '0')}`;
}

/** Whole dollars drop the ".00": for headlines, never for a bill line. */
export function moneyShort(cents        )         {
  return cents % 100 === 0 ? money(cents).slice(0, -3) : money(cents);
}

/** 37100 -> "371 lb", 37125 -> "371.25 lb". */
export function lb(hundredths        )         {
  return `${(hundredths / 100).toLocaleString('en-US', { maximumFractionDigits: 2 })} lb`;
}

/** For refilling a text box: 176225 -> "1762.25", 50000 -> "500". */
export function plain(hundredths                           )         {
  if (hundredths === null || hundredths === undefined) return '';
  return hundredths % 100 === 0 ? String(hundredths / 100) : (hundredths / 100).toFixed(2);
}
