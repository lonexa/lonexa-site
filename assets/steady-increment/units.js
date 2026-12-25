/** Number and unit handling shared by the one rep max and plate calculators. */
export const KG_PER_LB = 0.45359237;

/** What somebody typed, as a number. NaN when it is empty or isn't one. */
export function parseNumber(text) {
  let s = String(text ?? '').trim();
  if (/^\d{1,3}(,\d{3})+(\.\d+)?$/.test(s)) s = s.replace(/,/g, '');
  else s = s.replace(',', '.');
  return /^(\d+\.?\d*|\.\d+)$/.test(s) ? Number(s) : NaN;
}

export function convert(value, from, to) {
  if (from === to) return value;
  return from === 'lb' ? value * KG_PER_LB : value / KG_PER_LB;
}

export const other = (unit) => (unit === 'lb' ? 'kg' : 'lb');

/** Up to `places` decimals, without trailing zeros. */
export function show(n, places = 1) {
  return String(Number(n.toFixed(places)));
}

/**
 * A weight box that follows the unit switch. It remembers what was typed and in
 * which unit, so switching there and back gives the same number again. A box
 * nobody has typed in keeps a round example in each unit.
 */
export function weightBox(examples) {
  let typed = null;
  return {
    type(text, unit) { typed = { text, unit }; },
    text(unit) {
      if (!typed) return examples[unit];
      const n = parseNumber(typed.text);
      if (typed.unit === unit || Number.isNaN(n)) return typed.text;
      return show(convert(n, typed.unit, unit));
    },
  };
}
