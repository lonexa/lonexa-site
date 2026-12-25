/**
 * The sheet on /thriftworth/donation-record-sheet/: how many times value each,
 * per line and for the sheet. Money is whole cents. A blank line is skipped; a
 * line that can't be added is left out of the total and named under the sheet.
 * Nothing is sent or stored.
 */

/** "$1,234.50", "1234.5", " 12 " -> 123450, 123450, 1200 cents. Empty -> null. Anything else -> NaN. */
export function parseAmount(input) {
  const s = String(input ?? '').replace(/[$\s]/g, '');
  if (s === '') return null;
  if (!/^(\d{1,6}|\d{1,3},\d{3})?(\.\d{0,2})?$/.test(s) || !/\d/.test(s)) return Number.NaN;
  return Math.round(Number(s.replace(',', '')) * 100);
}

/** A whole number of items. Empty -> null. Anything else -> NaN. */
export function parseCount(input) {
  const s = String(input ?? '').trim();
  if (s === '') return null;
  return /^(\d{1,4}|\d,\d{3})$/.test(s) ? Number(s.replace(',', '')) : Number.NaN;
}

/** One line: { item, count, each } as typed. `total` is cents, or null when it can't be worked out. */
export function readLine({ item = '', count, each } = {}) {
  const n = parseCount(count);
  const cents = parseAmount(each);
  const bad = [];
  if (Number.isNaN(n)) bad.push('count');
  if (Number.isNaN(cents)) bad.push('each');
  const missing = [];
  if (n === null && (cents !== null || item.trim())) missing.push('count');
  if (cents === null && (n !== null || item.trim())) missing.push('each');
  return { count: bad.includes('count') ? null : n, bad, missing, total: bad.length || n === null || cents === null ? null : n * cents };
}

/** Every line and the totals. A total is null until some line has something to add. */
export function addUp(lines) {
  const read = lines.map(readLine);
  const sum = (key) => read.reduce((t, r) => (r[key] === null ? t : (t ?? 0) + r[key]), null);
  return { lines: read, items: sum('count'), value: sum('total') };
}

/** Cents to "1,234.50". */
export const amount = (cents) =>
  (cents / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** What to say under the sheet about lines left out of the total. */
export function notes(lines) {
  const out = [];
  lines.forEach((r, i) => {
    const line = `Line ${i + 1}`;
    if (r.bad.includes('count')) out.push(`${line}: “how many” isn’t a whole number, so the line is left out of the total.`);
    if (r.bad.includes('each')) out.push(`${line}: “value each” isn’t a plain dollar amount, so the line is left out of the total.`);
    if (r.bad.length) return;
    if (r.missing.length === 2) out.push(`${line}: add how many and the value each to include it in the total.`);
    else if (r.missing[0] === 'count') out.push(`${line}: add how many to include it in the total.`);
    else if (r.missing[0] === 'each') out.push(`${line}: add the value each to include it in the total.`);
  });
  return out;
}

if (typeof document !== 'undefined') {
  const form = document.getElementById('sheet');
  const checks = document.getElementById('sheet-checks');
  const rows = [...form.querySelectorAll('tbody tr')];
  const box = (tr, key) => tr.querySelector(`[data-col="${key}"]`);

  const draw = () => {
    const { lines, items, value } = addUp(
      rows.map((tr) => Object.fromEntries(['item', 'count', 'each'].map((k) => [k, box(tr, k).value]))),
    );
    lines.forEach((r, i) => {
      for (const key of ['count', 'each']) box(rows[i], key).setAttribute('aria-invalid', String(r.bad.includes(key)));
      rows[i].querySelector('[data-line-total]').textContent = r.total === null ? '' : amount(r.total);
    });
    form.querySelector('[data-total="items"]').textContent = items === null ? '' : items.toLocaleString('en-US');
    form.querySelector('[data-total="value"]').textContent = value === null ? '' : `$${amount(value)}`;
    checks.replaceChildren(
      ...notes(lines).map((text) => {
        const li = document.createElement('li');
        li.textContent = text;
        return li;
      }),
    );
  };

  form.addEventListener('submit', (e) => e.preventDefault());
  // A box prints three lines at most, so Enter and pasted line breaks become spaces.
  form.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && e.target.tagName === 'TEXTAREA') e.preventDefault();
  });
  form.addEventListener('input', (e) => {
    const t = e.target;
    if (t.tagName === 'TEXTAREA' && /[\r\n]/.test(t.value)) t.value = t.value.replace(/\s*[\r\n]+\s*/g, ' ');
    // Yes and no can't both be ticked, and either can be unticked.
    if (t.type === 'checkbox' && t.checked) {
      for (const other of t.closest('td').querySelectorAll('input')) if (other !== t) other.checked = false;
    }
    draw();
  });
  for (const b of document.querySelectorAll('[data-print]')) {
    b.addEventListener('click', () => window.print());
    b.hidden = false;
  }
  const more = document.getElementById('sheet-more');
  more.addEventListener('click', () => {
    form.classList.add('all-rows');
    more.hidden = true;
    box(rows[3], 'date').focus();
  });
  draw();
}
