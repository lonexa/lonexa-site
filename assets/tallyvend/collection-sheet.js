/**
 * The sheet on /tallyvend/collection-sheet/: reads what is typed and adds it up.
 * Money is whole cents. A box that is not a plain number is left out of the
 * totals and named under the sheet. Nothing is sent or stored.
 */

export const COLUMNS = {
  before: 'meter before',
  now: 'meter now',
  cash: 'cash collected',
  card: 'card sales',
  loaded: 'items loaded',
  removed: 'items removed',
};
const COUNTS = new Set(['loaded', 'removed']);

/** "$1,234.50", "1234.5", " 12 " -> 123450, 123450, 1200 cents. Empty -> null. Anything else -> NaN. */
export function parseAmount(input) {
  const s = String(input ?? '').replace(/[$\s]/g, '');
  if (s === '') return null;
  if (!/^(\d{1,9}|\d{1,3}(,\d{3}){1,2})?(\.\d{0,2})?$/.test(s) || !/\d/.test(s)) return Number.NaN;
  return Math.round(Number(s.replace(/,/g, '')) * 100);
}

/** A whole number of items. Empty -> null. Anything else -> NaN. */
export function parseCount(input) {
  const s = String(input ?? '').trim();
  if (s === '') return null;
  return /^(\d{1,6}|\d{1,3},\d{3})$/.test(s) ? Number(s.replace(',', '')) : Number.NaN;
}

/**
 * One machine. `change` is meter now minus meter before, or null when either is
 * missing or the meter went down. `gap` is cash minus change: below zero is short.
 */
export function readRow(row) {
  const out = { bad: [] };
  for (const key of Object.keys(COLUMNS)) {
    const n = (COUNTS.has(key) ? parseCount : parseAmount)(row[key]);
    if (Number.isNaN(n)) out.bad.push(key);
    out[key] = Number.isNaN(n) ? null : n;
  }
  const both = out.before !== null && out.now !== null;
  out.meterDown = both && out.now < out.before;
  out.change = both && !out.meterDown ? out.now - out.before : null;
  out.gap = out.change !== null && out.cash !== null ? out.cash - out.change : null;
  return out;
}

/** Every row and the totals. A total is null until something in its column can be added. */
export function addUp(rows) {
  const read = rows.map(readRow);
  const sum = (key) => read.reduce((t, r) => (r[key] === null ? t : (t ?? 0) + r[key]), null);
  const totals = Object.fromEntries(['change', 'cash', 'card', 'loaded', 'removed'].map((k) => [k, sum(k)]));
  totals.sales = totals.cash === null && totals.card === null ? null : (totals.cash ?? 0) + (totals.card ?? 0);
  return { rows: read, totals };
}

/** Cents to "1,234.50". */
export const amount = (cents) =>
  (cents / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

if (typeof document !== 'undefined') {
  const form = document.getElementById('sheet');
  const checks = document.getElementById('sheet-checks');
  const lines = [...form.querySelectorAll('tbody tr')];
  const box = (tr, key) => tr.querySelector(`[data-col="${key}"]`);

  const draw = () => {
    const { rows, totals } = addUp(
      lines.map((tr) => Object.fromEntries(Object.keys(COLUMNS).map((k) => [k, box(tr, k).value]))),
    );
    const notes = [];
    rows.forEach((r, i) => {
      const who = box(lines[i], 'machine').value.trim();
      const name = who ? `Row ${i + 1} (${who})` : `Row ${i + 1}`;
      for (const key of Object.keys(COLUMNS)) {
        const bad = r.bad.includes(key);
        box(lines[i], key).setAttribute('aria-invalid', String(bad));
        if (bad) notes.push(`${name}: ${COLUMNS[key]} isn’t a ${COUNTS.has(key) ? 'whole' : 'plain'} number, so it’s left out of the totals.`);
      }
      lines[i].querySelector('[data-change]').textContent = r.change === null ? '' : amount(r.change);
      if (r.meterDown) notes.push(`${name}: the meter is lower than last time. Check both readings, or see if the meter was reset.`);
      if (r.gap !== null) {
        notes.push(
          r.gap === 0
            ? `${name}: cash matches the meter.`
            : `${name}: cash is $${amount(Math.abs(r.gap))} ${r.gap < 0 ? 'short of' : 'over'} the meter.`,
        );
      }
    });
    for (const out of form.querySelectorAll('[data-total]')) {
      const key = out.dataset.total;
      const n = totals[key];
      out.textContent = n === null ? '' : COUNTS.has(key) ? n.toLocaleString('en-US') : amount(n);
    }
    checks.replaceChildren(
      ...notes.map((text) => {
        const li = document.createElement('li');
        li.textContent = text;
        return li;
      }),
    );
  };

  form.addEventListener('submit', (e) => e.preventDefault());
  form.addEventListener('input', draw);
  for (const b of document.querySelectorAll('[data-print]')) {
    b.addEventListener('click', () => window.print());
    b.hidden = false;
  }
  const more = document.getElementById('sheet-more');
  more.addEventListener('click', () => {
    form.classList.add('all-rows');
    more.hidden = true;
    box(lines[3], 'machine').focus();
  });
  draw();
}
