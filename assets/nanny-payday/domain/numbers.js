// The app's src/domain/numbers.ts with type annotations stripped by
// scripts/nanny-payday-calculator.mjs. Do not edit.
/** Money is whole cents and time is whole minutes, everywhere. */

/** "24.50", "$1,080" -> cents. "" -> null, not an amount -> undefined. */
export function parseMoney(s        )                            {
  const t = s.replace(/[$,\s]/g, '');
  if (t === '') return null;
  if (!/^(\d{1,6})?(\.\d{0,2})?$/.test(t) || t === '.') return undefined;
  return Math.round(Number(t) * 100);
}

/** "8.5", "8:30", "42" -> minutes. Same null / undefined rule. A week holds 168 hours. */
export function parseHours(s        , most = 168)                            {
  const t = s.trim().toLowerCase().replace(/\s*h(ou)?rs?\.?$|h$/, '').trim();
  if (t === '') return null;
  const clock = /^(\d{1,3}):([0-5]\d)$/.exec(t);
  if (!clock && (!/^(\d{1,3})?(\.\d{0,2})?$/.test(t) || t === '.')) return undefined;
  const min = clock ? Number(clock[1]) * 60 + Number(clock[2]) : Math.round(Number(t) * 60);
  return min <= most * 60 ? min : undefined;
}

export function money(cents        )         {
  const a = Math.abs(cents);
  return `${cents < 0 ? '−' : ''}$${Math.floor(a / 100).toLocaleString('en-US')}.${String(a % 100).padStart(2, '0')}`;
}

/** For headlines: whole dollars lose the ".00". */
export function moneyShort(cents        )         {
  return cents % 100 === 0 ? money(cents).slice(0, -3) : money(cents);
}

/** 2550 -> "42.5 h", 2500 -> "41 h 40 min". */
export function hours(min        )         {
  if (min % 15 === 0) return `${(min / 60).toLocaleString('en-US', { maximumFractionDigits: 2 })} h`;
  return `${Math.floor(min / 60)} h ${min % 60} min`;
}

/** For refilling a box: 2550 -> "42.5", 2500 -> "41:40". */
export function plainHours(min               )         {
  if (min === null) return '';
  return min % 15 === 0 ? String(min / 60) : `${Math.floor(min / 60)}:${String(min % 60).padStart(2, '0')}`;
}

export function plainMoney(cents                           )         {
  if (cents === null || cents === undefined) return '';
  return cents % 100 === 0 ? String(cents / 100) : (cents / 100).toFixed(2);
}
