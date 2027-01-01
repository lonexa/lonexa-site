/**
 * The calculator on /thriftworth/value/: find what you gave, add it to a list,
 * and see the total. The figures come from values.js, which
 * scripts/thriftworth-values.mjs makes from the same data as the pages.
 * Nothing typed is sent or stored.
 */
import { GUIDES, VALUES } from './values.js';
import { el } from '../dom.js';

const COMMON = { couch: 'sofa', tv: 'television', trousers: 'pants', tee: 't-shirt', purse: 'handbag', sneakers: 'shoes', dishes: 'dish', laptop: 'computer', stroller: 'carriage', kids: 'childrens', kid: 'childrens', boys: 'childrens', girls: 'childrens' };
const plain = (s) => s.toLowerCase().replace(/[^a-z0-9 ]+/g, '');

const wordsOf = (typed) => plain(typed).split(' ').filter(Boolean);
const has = (text, w) => [w, plain(COMMON[w] ?? w), w.replace(/s$/, '')].some((x) => x && ` ${text}`.includes(` ${x}`));

/** Items whose name, or a guide row under it, has every word typed. Names first. */
export function find(typed) {
  const words = wordsOf(typed);
  if (!words.length) return [];
  const scored = VALUES.map((v) => {
    const name = plain(v.name);
    const all = `${name} ${plain(v.words)}`;
    return { v, score: words.every((w) => has(name, w)) ? 2 : words.every((w) => has(all, w)) ? 1 : 0 };
  });
  return scored.filter((x) => x.score).sort((a, b) => b.score - a.score).map((x) => x.v);
}

/** The guide rows for what was typed, each once: all of an item found by name, else the rows that match. */
export function rowsFor(typed, hits = find(typed)) {
  const words = wordsOf(typed);
  const seen = new Set();
  const out = [];
  for (const v of hits) for (const [src, label, low, high] of v.rows) {
    const key = `${src}|${label}`;
    const fits = [plain(v.name), plain(label.replace(/[’']/g, '').replace(/[^a-z0-9]+/gi, ' '))].some((text) => words.every((w) => has(text, w)));
    if (fits && !seen.has(key)) { seen.add(key); out.push({ key, src, label, low, high, slug: v.slug }); }
  }
  return out;
}

export const CONDITIONS = { good: 'Good: low figure', between: 'In between: halfway', new: 'Like new: high figure' };

/** What one of them is worth, in cents. */
export const centsEach = ({ low, high, condition }) =>
  Math.round(100 * (condition === 'new' ? high : condition === 'between' ? (low + high) / 2 : low));

/** A whole number from 1 to 999, or null. */
export const count = (text) => (/^\d{1,3}$/.test(String(text).trim()) && Number(text) > 0 ? Number(text) : null);

export function total(list) {
  let cents = 0, pieces = 0, bad = false;
  for (const x of list) {
    const n = count(x.count);
    if (n === null) { bad = true; continue; }
    pieces += n;
    cents += n * centsEach(x);
  }
  return { cents, pieces, bad };
}

export function toCsv(list) {
  const cell = (x) => `"${String(x).replace(/"/g, '""')}"`;
  const usd = (cents) => (cents / 100).toFixed(2);
  const head = ['Item', 'Guide', 'Guide low', 'Guide high', 'Condition', 'Value each', 'How many', 'Total'];
  const body = list.filter((x) => count(x.count)).map((x) => [x.label, GUIDES[x.src], x.low.toFixed(2), x.high.toFixed(2),
    CONDITIONS[x.condition].split(':')[0], usd(centsEach(x)), count(x.count), usd(count(x.count) * centsEach(x))]);
  return [head, ...body, ['Total', '', '', '', '', '', total(list).pieces, usd(total(list).cents)]].map((r) => r.map(cell).join(',')).join('\r\n') + '\r\n';
}

const money = (n) => '$' + n.toLocaleString('en-US', { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 });
const range = (x) => (x.low === x.high ? money(x.low) : `${money(x.low)}–${money(x.high)}`);

if (typeof document !== 'undefined') {
  const form = document.getElementById('value-lookup');
  const search = form.elements.namedItem('item');
  const out = document.getElementById('value-lookup-out');
  const box = document.getElementById('value-list');
  const list = [];
  const SHOW = 8;
  let all = false;

  const button = (text, act, name) => {
    const b = Object.assign(el('button', text, 'calc-more'), { type: 'button' });
    if (name) b.setAttribute('aria-label', name);
    b.addEventListener('click', act);
    return b;
  };

  function drawResults() {
    const typed = search.value;
    const found = rowsFor(typed);
    if (!typed.trim()) return out.replaceChildren(el('p', 'Type an item to see what each guide says, then add it to your list.', 'calc-note'));
    if (!found.length) return out.replaceChildren(el('p', 'None of the guides here list that by name. Try a plainer word, like coat or table. For a bag, add each piece.'));
    const table = el('table', '', 'value-rows');
    const body = table.createTBody();
    for (const x of all ? found : found.slice(0, SHOW)) {
      const tr = body.insertRow();
      const what = tr.insertCell();
      what.append(x.slug ? Object.assign(el('a', x.label), { href: `/thriftworth/value/${x.slug}/` }) : el('span', x.label), el('small', GUIDES[x.src]));
      tr.append(el('td', range(x), 'num'));
      const b = button('Add', () => { b.textContent = `Added ${add(x)}`; }, `Add ${x.label}, ${GUIDES[x.src]}`);
      tr.insertCell().append(b);
    }
    out.replaceChildren(table);
    if (!all && found.length > SHOW) out.append(button(`Show all ${found.length}`, () => { all = true; drawResults(); }));
  }

  function add(x) {
    const had = list.find((y) => y.key === x.key);
    if (had) had.count = String(Math.min(999, (count(had.count) ?? 0) + 1));
    else list.push({ ...x, count: '1', condition: 'good' });
    drawList();
    return list.find((y) => y.key === x.key).count;
  }

  const totals = el('div');
  totals.setAttribute('aria-live', 'polite');

  function drawTotals() {
    const t = total(list);
    const big = el('p', '', 'calc-answer');
    big.append(el('strong', money(t.cents / 100)), ` for ${t.pieces} ${t.pieces === 1 ? 'item' : 'items'}`);
    const notes = [];
    if (t.bad) notes.push('Use whole numbers from 1 to 999. Lines without one aren’t counted.');
    if (t.cents >= 25000) notes.push('If you gave this all at once, you need a written acknowledgment from the charity: that rule starts at $250.');
    if (t.cents > 50000) notes.push('More than $500 of donated goods in a year: Form 8283 goes with your return.');
    if (t.cents > 500000) notes.push('More than $5,000 of similar items, such as all your clothing, generally needs a qualified appraisal.');
    totals.replaceChildren(big, ...notes.map((n) => el('p', n, 'calc-note')));
  }

  function drawList() {
    box.hidden = !list.length;
    if (!list.length) return box.replaceChildren();
    const lines = list.map((x) => {
      const line = el('div', '', 'value-line');
      const what = el('p', x.label);
      what.append(el('small', `${GUIDES[x.src]}, ${range(x)}`));
      const n = Object.assign(el('input'), { type: 'text', inputMode: 'numeric', maxLength: 3, value: x.count, ariaLabel: `How many: ${x.label}` });
      const sum = el('span', '', 'num');
      const each = () => {
        const c = count(x.count);
        n.setAttribute('aria-invalid', String(c === null));
        sum.textContent = c === null ? '' : money((c * centsEach(x)) / 100);
      };
      n.addEventListener('input', () => { x.count = n.value; each(); drawTotals(); });
      const pick = Object.assign(el('select'), { ariaLabel: `Condition: ${x.label}` });
      for (const [value, text] of Object.entries(CONDITIONS)) pick.append(Object.assign(el('option', text), { value }));
      pick.value = x.condition;
      pick.addEventListener('change', () => { x.condition = pick.value; each(); drawTotals(); });
      line.append(what, n, pick, sum, button('Remove', () => { list.splice(list.indexOf(x), 1); drawList(); }, `Remove ${x.label}`));
      each();
      return line;
    });
    drawTotals();
    box.replaceChildren(el('h3', 'Your list'), ...lines, totals, button('Download for a spreadsheet', download));
  }

  function download() {
    const a = Object.assign(el('a'), { href: URL.createObjectURL(new Blob(['\ufeff' + toCsv(list)], { type: 'text/csv' })), download: 'donation-values.csv' });
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  form.addEventListener('submit', (e) => e.preventDefault());
  search.addEventListener('input', () => { all = false; drawResults(); });
  drawResults();
}
