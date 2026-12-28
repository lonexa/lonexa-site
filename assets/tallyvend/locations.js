/**
 * The worksheet on /tallyvend/where-to-put-a-vending-machine/: up to three spots
 * side by side, one month each, from the visitor's own estimates.
 *
 * What is left a month is four numbers multiplied together: people per day,
 * days open, the share who buy, and what each sale leaves after product and
 * commission. So the number that puts one spot ahead of another is the one with
 * the biggest ratio between them. Nothing is sent or stored.
 */

/** Name, what a message calls it, kind, and whether zero is a real answer. */
export const FIELDS = [
  ['people', 'people per day', 'count', false],
  ['days', 'days open a month', 'days', false],
  ['share', 'share who buy', 'percent', false],
  ['sale', 'average sale', 'money', false],
  ['cost', 'product cost per sale', 'money', true],
  ['commission', 'commission', 'percent', true],
  ['visits', 'your visits a month', 'visits', false],
];

/** What a good entry looks like, the most it can be, and how a message describes it. */
const PARSE = {
  count: [/^(\d{1,5}|\d{1,2},\d{3})$/, Infinity, 'a whole number, like 80'],
  days: [/^\d{1,2}$/, 31, 'a whole number from 1 to 31'],
  visits: [/^(\d{1,2}(\.\d?)?|\.\d)$/, 31, 'a number up to 31, like 2'],
  percent: [/^(\d{1,3}(\.\d{0,2})?|\.\d{1,2})%?$/, 100, 'a percent up to 100, like 5'],
  money: [/^\$?(\d{1,4}(\.\d{0,2})?|\.\d{1,2})$/, Infinity, 'a plain amount, like 1.75'],
};

/** One spot's typed boxes -> { empty, missing, bad, values }. A bad box is never read as zero. */
export function readSpot(raw) {
  const missing = [];
  const bad = [];
  const values = {};
  for (const [name, label, kind, zeroOk] of FIELDS) {
    const s = String(raw[name] ?? '').replace(/\s/g, '');
    if (s === '') {
      missing.push(label);
      continue;
    }
    const [shape, most, like] = PARSE[kind];
    const n = shape.test(s) ? Number(s.replace(/[$,%]/g, '')) : Number.NaN;
    if (!(n <= most)) bad.push({ name, text: `${label}: type ${like}.` });
    else if (n === 0 && !zeroOk) bad.push({ name, text: `${label}: type a number above zero.` });
    else values[name] = n;
  }
  return { empty: missing.length === FIELDS.length, missing, bad, values: missing.length || bad.length ? null : values };
}

/** A month at one spot, in dollars and not rounded; the page rounds when it shows them. */
export function month(v) {
  const purchases = (v.people * v.days * v.share) / 100;
  // Prices are in cents and commission in hundredths of a percent, so whole numbers keep this exact.
  const perSale = Math.round((v.sale - v.cost) * 1e6 - v.sale * v.commission * 1e4) / 1e6;
  const left = purchases * perSale;
  return {
    purchases,
    sales: purchases * v.sale,
    product: purchases * v.cost,
    commission: (purchases * v.sale * v.commission) / 100,
    perSale,
    left,
    half: left / 2,
    perVisit: left / v.visits,
  };
}

const usd = (n, digits) => {
  const s = Math.abs(n).toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits });
  return `${n < 0 && /[1-9]/.test(s) ? '−' : ''}$${s}`;
};
/** Whole dollars: these are estimates, and cents would claim more than they know. */
export const dollars = (n) => usd(n, 0);
export const cents = (n) => usd(n, 2);
export const whole = (n) => (n > 0 && n < 1 ? 'under 1' : Math.round(n).toLocaleString('en-US'));

/** The four numbers that multiply into what is left, and the boxes behind each. Ties go to the first. */
const FACTORS = [
  ['share', 'the share who buy', (v) => v.share, (n) => `${n}%`, ['share']],
  ['people', 'people per day', (v) => v.people, whole, ['people']],
  ['perSale', 'what each sale leaves after product and commission', (v) => month(v).perSale, cents, ['sale', 'cost', 'commission']],
  ['days', 'days open a month', (v) => v.days, whole, ['days']],
];

/** The number doing most to put `best` ahead of `next`, or null when they leave the same. */
export function biggestGap(best, next) {
  if (Math.abs(month(best).left - month(next).left) < 0.005) return null;
  let top = null;
  for (const [key, label, get, show, boxes] of FACTORS) {
    const a = get(best);
    const b = get(next);
    // A spot that leaves nothing on each sale can't be fixed by more people.
    const ratio = b > 0 ? a / b : Infinity;
    if (top === null || ratio > top.ratio + 1e-9) top = { key, label, ratio, best: show(a), next: show(b), boxes };
  }
  const swapped = { ...best, ...Object.fromEntries(top.boxes.map((f) => [f, next[f]])) };
  return { ...top, swappedLeft: month(swapped).left };
}

/** What the page says under the worksheet, from [{ name, values }] for every finished spot. */
export function verdict(spots) {
  if (!spots.length) return [];
  const ranked = spots.map((s) => ({ ...s, ...month(s.values) })).sort((a, b) => b.left - a.left);
  const [best, next] = ranked;
  if (best.perSale <= 0) {
    return [
      `${next ? 'None of these spots leaves' : `${best.name} doesn’t leave`} any money after product and commission.`,
      `The number that matters most is what each sale leaves: ${cents(best.perSale)} at ${best.name}. More people won’t fix that. A higher price, a cheaper product or a lower commission can.`,
    ];
  }
  const guess = `The share who buy is still a guess. If half as many people buy, ${best.name} leaves about ${dollars(best.half)}.`;
  if (!next) {
    return [
      `${best.name} leaves about ${dollars(best.left)} a month after product and commission.`,
      `The number that matters most is the share who buy (${best.values.share}%). You can count, look up or agree on the others, but this one is a guess. If half as many people buy, about ${dollars(best.half)} is left.`,
    ];
  }
  const gap = biggestGap(best.values, next.values);
  if (!gap) {
    return [
      `${best.name} and ${next.name} leave the same: about ${dollars(best.left)} a month each.`,
      `The number that matters most is the share who buy, because it is a guess. If half as many people buy, about ${dollars(best.half)} is left.`,
    ];
  }
  return [
    `${best.name} leaves the most: about ${dollars(best.left)} a month, against ${dollars(next.left)} at ${next.name}.`,
    `The number that matters most is ${gap.label}: ${gap.best} at ${best.name}, ${gap.next} at ${next.name}. With ${next.name}’s figure instead, ${best.name} would leave about ${dollars(gap.swappedLeft)}.`,
    gap.key === 'share' ? 'Both shares are guesses, so check those first.' : guess,
  ];
}

if (typeof document !== 'undefined') {
  const form = document.getElementById('spots');
  const says = document.getElementById('spots-says');
  const box = (key, name) => form.querySelector(`[data-spot="${key}"][data-field="${name}"]`);

  const draw = () => {
    const done = [];
    const notes = [];
    for (const key of ['a', 'b', 'c']) {
      const name = box(key, 'name').value.trim() || `Spot ${key.toUpperCase()}`;
      const spot = readSpot(Object.fromEntries(FIELDS.map(([f]) => [f, box(key, f).value])));
      for (const [f] of FIELDS) box(key, f).setAttribute('aria-invalid', String(spot.bad.some((b) => b.name === f)));
      for (const b of spot.bad) notes.push(`${name}, ${b.text}`);
      if (!spot.empty && spot.missing.length) notes.push(`${name} still needs: ${spot.missing.join(', ')}.`);
      const m = spot.values && month(spot.values);
      const shown = m && { purchases: whole(m.purchases), sales: dollars(m.sales), left: dollars(m.left), perVisit: dollars(m.perVisit), half: dollars(m.half) };
      for (const out of form.querySelectorAll(`[data-spot="${key}"][data-out]`)) out.textContent = shown ? shown[out.dataset.out] : '';
      if (m) done.push({ name, values: spot.values });
    }
    says.replaceChildren(
      ...[...verdict(done), ...notes].map((text) => {
        const p = document.createElement('p');
        p.textContent = text;
        return p;
      }),
    );
  };

  form.addEventListener('submit', (e) => e.preventDefault());
  form.addEventListener('input', draw);
  const print = document.getElementById('spots-print');
  print.addEventListener('click', () => window.print());
  print.hidden = false;
  draw();
}
