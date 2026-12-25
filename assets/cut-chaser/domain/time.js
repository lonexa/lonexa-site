// The app's src/domain/time.ts with type annotations stripped by
// scripts/cut-chaser-converter.mjs. Do not edit.
/**
 * Swim times, as integer hundredths of a second.
 *
 * Every time in this app is an integer number of hundredths: that is the
 * resolution a touchpad records and a results sheet prints, and integers
 * compare exactly. A float of seconds would make "29.19 equals the cut" a
 * rounding question, and that comparison is the whole product.
 */

/**
 * Read a time the way a parent types it off a results sheet.
 *
 * - "1:05.32", "28.09", "10:16.19" — read literally.
 * - "10532" (digits only) — right-aligned hundredths, the way a stopwatch
 *   keypad fills: 1:05.32. "2809" is 28.09.
 * - "28" (one or two digits) is whole seconds, 28.00.
 * - "65.32" is 1:05.32; seconds past 59 are allowed without a colon, because
 *   that is how some meet software prints a 100.
 *
 * Returns null for anything that is not a time, including zero and anything
 * over an hour (no pool event takes that long).
 */
export function parseTime(text        )                {
  const t = text.trim().replace(',', '.');
  if (t === '') return null;
  let cs        ;
  if (/^\d+$/.test(t)) {
    // One or two digits is whole seconds: nobody means 0.28 by "28".
    if (t.length <= 2) return Number(t) > 0 ? Number(t) * 100 : null;
    if (t.length > 6) return null;
    const hund = Number(t.slice(-2));
    const sec = Number(t.slice(-4, -2) || '0');
    const min = Number(t.slice(0, -4) || '0');
    if (t.length > 4 && sec > 59) return null;
    cs = (min * 60 + sec) * 100 + hund;
  } else {
    const m = t.match(/^(?:(\d{1,2}):)?(\d{1,3})(?:\.(\d{1,2}))?$/);
    if (!m) return null;
    const min = Number(m[1] ?? '0');
    const sec = Number(m[2]);
    if (m[1] !== undefined && sec > 59) return null;
    const frac = m[3] ?? '0';
    const hund = frac.length === 1 ? Number(frac) * 10 : Number(frac);
    cs = (min * 60 + sec) * 100 + hund;
  }
  if (cs <= 0 || cs >= 360000) return null;
  return cs;
}

/** 2809 → "28.09"; 6532 → "1:05.32"; 61619 → "10:16.19". */
export function formatTime(cs        )         {
  const whole = Math.round(cs);
  const min = Math.floor(whole / 6000);
  const sec = Math.floor((whole % 6000) / 100);
  const hund = whole % 100;
  const tail = `${String(hund).padStart(2, '0')}`;
  return min > 0 ? `${min}:${String(sec).padStart(2, '0')}.${tail}` : `${sec}.${tail}`;
}

/** A gap, always positive, in the same notation: 142 → "1.42", 6210 → "1:02.10". */
export function formatGap(cs        )         {
  return formatTime(Math.abs(cs));
}

/** A drop or add with its sign, the way coaches say it: -142 → "−1.42", 30 → "+0.30". */
export function formatDelta(cs        )         {
  if (cs === 0) return '±0.00';
  return `${cs < 0 ? '−' : '+'}${formatGap(cs)}`;
}
