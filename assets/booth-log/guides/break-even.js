/**
 * The break-even calculator on /booth-log/guides/craft-fair-break-even/.
 *
 * How many items cover the booth fee and travel, for a vendor who has not sold
 * anything yet. The count is Booth Log's own breakEven() (./domain/ledger.js,
 * the app's code with the types stripped), given:
 *
 *   price = the average price of one item
 *   cost  = what one item costs to make + the card fee on one item
 *
 * The app has no card fee, so that one figure is worked out here:
 * price x the percentage, rounded to the cent by the app's divideCents, plus the
 * fixed amount per payment. It assumes every item is its own card payment, the
 * most the fees can come to; `cash` is the same show with no card fee.
 *
 * No tracking: nothing is sent anywhere, nothing is stored, no cookies.
 */

import { breakEven } from './domain/ledger.js';
import { divideCents, formatCents, parseCents } from './domain/money.js';

/** The card fee on one payment. The percentage is in thousandths of a percent (2.6% = 2600), so it stays whole. */
export function cardFeeCents(priceCents, milliPct, fixedCents) {
  return divideCents(priceCents * milliPct, 100000) + fixedCents;
}

function side(v, feeCents) {
  const costs = { grossCents: 0, cogsCents: 0, boothFeeCents: v.boothFeeCents, travelCents: v.travelCents };
  const e = breakEven(costs, v.priceCents, v.costCents + feeCents);
  const keepsCents = v.priceCents - v.costCents - feeCents;
  if (!e) return { feeCents, keepsCents, items: null, salesCents: null, leftOverCents: null };
  return {
    feeCents,
    keepsCents,
    items: e.unitsRemaining,
    salesCents: e.unitsRemaining * v.priceCents,
    leftOverCents: e.unitsRemaining * keepsCents - v.boothFeeCents - v.travelCents,
  };
}

/** Input: boothFeeCents, travelCents, priceCents, costCents, cardMilliPct, cardFixedCents. */
export function itemsToBreakEven(v) {
  return {
    fixedCostsCents: v.boothFeeCents + v.travelCents,
    card: side(v, cardFeeCents(v.priceCents, v.cardMilliPct, v.cardFixedCents)),
    cash: side(v, 0),
  };
}

// ---------------------------------------------------------------- the form

/** What the form asks for: name, label, starting value, kind, and whether an empty box means zero. */
export const FIELDS = [
  ['boothFeeCents', 'Booth fee ($)', '150', 'money', false],
  ['travelCents', 'Travel: gas, parking, room ($)', '30.40', 'money', true],
  ['priceCents', 'Average price of an item ($)', '25', 'money', false],
  ['costCents', 'Average cost to make it ($)', '7.50', 'money', false],
  ['cardMilliPct', 'Card fee, % of the sale', '2.6', 'pct', true],
  ['cardFixedCents', 'Card fee, cents per sale', '15', 'cents', true],
];

/** Read the form's strings. Returns { values } or { error }; a malformed box is refused, never read as zero. */
export function readForm(raw) {
  const values = {};
  for (const [name, label, , kind, emptyIsZero] of FIELDS) {
    const s = String(raw[name] ?? '').trim();
    if (s === '') {
      if (!emptyIsZero) return { error: `Type a number for "${label}".` };
      values[name] = 0;
      continue;
    }
    let x = null;
    if (kind === 'money') x = parseCents(s);
    else if (kind === 'cents') x = /^\d{1,3}\s*¢?$/.test(s) ? parseInt(s, 10) : null;
    else if (/^(\d{1,2}([.,]\d{0,3})?|[.,]\d{1,3})\s*%?$/.test(s)) x = Math.round(parseFloat(s.replace(',', '.')) * 1000);
    if (x === null || x < 0) return { error: `Check "${label}".` };
    values[name] = x;
  }
  if (values.priceCents === 0) return { error: 'Type a price above zero.' };
  return { values };
}

const count = (n) => `${n.toLocaleString('en-US')} ${n === 1 ? 'item' : 'items'}`;

/** What the page says for these inputs: a headline, the rest of its sentence, table rows and notes. */
export function describe(v) {
  const r = itemsToBreakEven(v);
  const { card, cash } = r;
  const hasFee = card.feeCents > 0;
  const rows = [
    ['Average price', formatCents(v.priceCents)],
    ['− cost to make it', formatCents(v.costCents)],
    ['− card fee', formatCents(card.feeCents)],
    ['= kept from each item', formatCents(card.keepsCents)],
    ['Booth fee + travel to cover', formatCents(r.fixedCostsCents)],
  ];
  if (card.items === null) {
    const notes = [];
    if (cash.items !== null) notes.push(`Paid in cash, it would take ${count(cash.items)}.`);
    notes.push('Raise the price or lower the cost to see a break-even point.');
    return { head: 'No break-even', tail: ' at this price: each item costs you as much as it brings in, or more.', rows, notes };
  }
  if (r.fixedCostsCents === 0) {
    return { head: 'Nothing to cover', tail: `: with no booth fee or travel, the first item puts you ${formatCents(card.keepsCents)} ahead.`, rows, notes: [] };
  }
  const notes = [
    card.leftOverCents === 0
      ? `That covers the booth fee and travel exactly. After it, each item keeps ${formatCents(card.keepsCents)}.`
      : `Rounded up to whole items, so you would be ${formatCents(card.leftOverCents)} ahead. After that, each item keeps ${formatCents(card.keepsCents)}.`,
  ];
  if (hasFee) {
    notes.push(
      cash.items === card.items
        ? 'This counts every item as its own card payment. If everyone paid cash, it would take the same number of items.'
        : `This counts every item as its own card payment. If everyone paid cash, it would take ${count(cash.items)}.`,
    );
  }
  return { head: count(card.items), tail: ` to break even: ${formatCents(card.salesCents)} in sales.`, rows, notes };
}

function el(tag, attrs = {}, text) {
  const e = document.createElement(tag);
  for (const [k, val] of Object.entries(attrs)) e.setAttribute(k, val);
  if (text !== undefined) e.textContent = text;
  return e;
}

function build(form) {
  const fields = el('div', { class: 'calc-fields' });
  const out = el('div', { class: 'calc-out', 'aria-live': 'polite' });
  form.replaceChildren(fields, out);
  for (const [name, label, value] of FIELDS) {
    const id = `${form.id}-${name}`;
    const wrap = el('div', { class: 'calc-field' });
    wrap.append(el('label', { for: id }, label));
    wrap.append(el('input', { id, name, type: 'text', inputmode: 'decimal', autocomplete: 'off', value }));
    fields.append(wrap);
  }

  function update() {
    const raw = Object.fromEntries([...fields.querySelectorAll('input')].map((i) => [i.name, i.value]));
    const { values, error } = readForm(raw);
    out.replaceChildren();
    if (error) { out.append(el('p', {}, error)); return; }
    const d = describe(values);
    const head = el('p', { class: 'calc-answer' });
    head.append(el('strong', {}, d.head), document.createTextNode(d.tail));
    const wrap = el('div', { class: 'table-wrap' });
    const table = el('table');
    for (const [label, value] of d.rows) {
      const tr = el('tr');
      tr.append(el('td', {}, label), el('td', {}, value));
      table.append(tr);
    }
    wrap.append(table);
    out.append(head, wrap, ...d.notes.map((t) => el('p', { class: 'calc-note' }, t)));
  }

  form.addEventListener('input', update);
  form.addEventListener('submit', (e) => e.preventDefault());
  update();
}

if (typeof document !== 'undefined') {
  for (const form of document.querySelectorAll('form.calc')) build(form);
}
