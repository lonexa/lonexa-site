/**
 * The calculator on /vest-ledger/espp-rsu-cost-basis-calculator/. Every figure
 * comes from the app's own dispose(); this file only reads the form, checks it
 * the way the app's screens do, and draws the answer. Nothing is sent or stored.
 */
import { isIsoDate, longDate } from './domain/dates.js';
import { NEEDS_BOX_1E, dispose, qualifyingDate } from './domain/engine.js';
import { formMoney, money, parseBps, parseCents, parseE4 } from './domain/units.js';

const blank = (s) => (s ?? '').trim() === '';

/** The app allows an ESPP discount of 0 to 15%, the most a Form 3922 plan can give. */
const MAX_DISCOUNT_BPS = 1500;

/**
 * Takes what was typed. Returns { missing } (labels of the empty boxes),
 * { errors }, or { result, qualifiesOn, brokerAssumed, needsBox1e }. An RSU sale
 * with box 1e empty has no adjustment: brokers differ, so none is guessed.
 */
export function correctBasis(f) {
  const espp = f.kind !== 'rsu';
  const missing = [];
  const errors = [];
  const need = (value, label, parse, bad) => {
    if (blank(value)) {
      missing.push(label);
      return null;
    }
    const v = parse(value);
    if (v === null) errors.push(bad);
    return v;
  };
  const date = (value, label) => need(value, label, (s) => (isIsoDate(s) ? s : null), `The ${label} isn’t a real date.`);
  const amount = (value, label, zeroOk = false) =>
    need(value, label, (s) => { const v = parseE4(s); return v === 0 && !zeroOk ? null : v; },
      `The ${label} has to be a plain number${zeroOk ? '' : ' above zero'}, with at most 4 decimals.`);
  const cents = (value, label) => {
    if (blank(value)) return null;
    const v = parseCents(value);
    if (v === null) errors.push(`The ${label} has to be dollars and cents, like 4.95.`);
    return v;
  };

  const offeringDate = espp ? date(f.offeringDate, 'offering date') : null;
  const offeringFmvE4 = espp ? amount(f.offeringFmv, 'value on the offering date') : null;
  const acquiredDate = date(espp ? f.purchaseDate : f.vestDate, espp ? 'purchase date' : 'vest date');
  const acquiredFmvE4 = amount(espp ? f.purchaseFmv : f.vestFmv, espp ? 'value on the purchase date' : 'value on the vest date');
  const pricePaidE4 = espp ? amount(f.paid, 'price you paid', true) : 0;
  const discountBps = espp
    ? need(f.discount, 'plan discount', (s) => { const v = parseBps(s); return v !== null && v <= MAX_DISCOUNT_BPS ? v : null; }, 'The plan discount has to be between 0 and 15%. Other plans aren’t covered here.')
    : 0;
  const sharesE4 = amount(f.shares, 'shares sold');
  const saleDate = date(f.saleDate, 'sale date');
  const salePriceE4 = amount(f.salePrice, 'sale price');
  const feesCents = cents(f.fees, 'selling fees') ?? 0;
  const brokerBasisCents = cents(f.brokerBasis, 'basis on your 1099-B');

  if (offeringDate && acquiredDate && isIsoDate(offeringDate) && acquiredDate < offeringDate) errors.push('The purchase date can’t be before the offering date.');
  if (acquiredDate && saleDate && saleDate < acquiredDate) errors.push(`The sale date can’t be before the ${espp ? 'purchase' : 'vest'} date.`);
  if (errors.length) return { errors };
  if (missing.length) return { missing };

  const lot = {
    id: 'page', planId: 'page', kind: espp ? 'espp' : 'rsu',
    offeringDate, offeringFmvE4, acquiredDate, acquiredFmvE4, pricePaidE4, sharesE4, withheldE4: 0, discountBps,
  };
  return {
    result: dispose({ lot, sharesE4, saleDate, salePriceE4, feesCents, brokerBasisCents }),
    qualifiesOn: qualifyingDate(lot),
    brokerAssumed: espp && brokerBasisCents === null,
    needsBox1e: !espp && brokerBasisCents === null,
  };
}

/** The Form 8949 line when the 1099-B says its basis was reported to the IRS (box 12 checked). Null until an RSU's box 1e is typed. */
export function form8949(d) {
  if (d.adjustmentCents === null) return null;
  const fix = d.adjustmentCents !== 0;
  return {
    d: formMoney(d.proceedsCents),
    e: formMoney(d.brokerBasisCents),
    f: fix ? 'B' : 'leave blank',
    g: fix ? formMoney(d.adjustmentCents) : 'leave blank',
    h: formMoney(d.proceedsCents - d.brokerBasisCents + d.adjustmentCents),
  };
}

/** The labelled example lots. The page's example table uses the same ones. */
export const EXAMPLES = {
  espp: { kind: 'espp', offeringDate: '2025-12-01', offeringFmv: '100', purchaseDate: '2026-05-31', purchaseFmv: '118.40', paid: '85', discount: '15', shares: '42', saleDate: '2026-12-15', salePrice: '131.25', fees: '', brokerBasis: '3570' },
  rsu: { kind: 'rsu', vestDate: '2026-03-16', vestFmv: '112.74', shares: '25', saleDate: '2026-10-07', salePrice: '127.15', fees: '', brokerBasis: '0' },
  rsuFull: { kind: 'rsu', vestDate: '2026-03-16', vestFmv: '112.74', shares: '25', saleDate: '2026-10-07', salePrice: '127.15', fees: '', brokerBasis: '2818.50' },
};

if (typeof document !== 'undefined') {
  const form = document.getElementById('basis-calc');
  const out = document.getElementById('basis-out');
  const el = (tag, text, cls) => {
    const n = document.createElement(tag);
    if (text !== undefined) n.textContent = text;
    if (cls) n.className = cls;
    return n;
  };
  const table = (rows) => {
    const body = el('tbody');
    for (const [label, value, strong] of rows) {
      const tr = body.appendChild(el('tr'));
      for (const t of [label, value]) tr.appendChild(el('td')).appendChild(el(strong ? 'strong' : 'span', t));
    }
    const t = el('table');
    t.appendChild(body);
    return t;
  };
  const draw = () => {
    const f = Object.fromEntries(new FormData(form));
    for (const part of form.querySelectorAll('[data-kind]')) part.hidden = part.dataset.kind !== f.kind;
    out.replaceChildren();
    const r = correctBasis(f);
    if (r.errors) {
      for (const e of r.errors) out.appendChild(el('p', e, 'calc-answer'));
      return;
    }
    if (r.missing) {
      out.appendChild(el('p', `Still needed: ${r.missing.join(', ')}.`, 'calc-answer'));
      return;
    }
    const d = r.result;
    const answer = out.appendChild(el('p', 'Corrected basis: ', 'calc-answer'));
    answer.appendChild(el('strong', money(d.correctBasisCents)));
    const term = d.term === 'long' ? 'long term' : 'short term';
    out.appendChild(el('p',
      d.kind === 'rsu' ? `RSU sale, ${term}. The value at vest was already taxed as pay.`
      : d.kind === 'qualifying' ? `Qualifying ESPP sale, ${term}. The first qualifying day was ${longDate(r.qualifiesOn)}.`
      : `Disqualifying ESPP sale, ${term}. The first qualifying day is ${longDate(r.qualifiesOn)}.`, 'calc-note'));
    const rows = [
      ['Proceeds after fees', money(d.proceedsCents)],
      [r.brokerAssumed ? 'Broker-reported basis (assumed)' : 'Broker-reported basis', r.needsBox1e ? NEEDS_BOX_1E : money(d.brokerBasisCents)],
    ];
    if (d.kind !== 'rsu') rows.push(['Taxed as pay because of this sale', money(d.ordinaryCents)]);
    rows.push(
      ['Corrected basis', money(d.correctBasisCents), true],
      ['Adjustment', r.needsBox1e ? NEEDS_BOX_1E : d.adjustmentCents === 0 ? 'none needed' : money(d.adjustmentCents)],
      [d.gainCents < 0 ? 'Capital loss' : 'Capital gain', money(d.gainCents), true],
    );
    out.appendChild(table(rows));
    if (r.brokerAssumed) out.appendChild(el('p', 'You left box 1e empty, so this assumes the price you paid. Type the figure from your 1099-B if it shows a different one.', 'calc-note'));
    if (d.ordinaryCents > 0) out.appendChild(el('p', `Check that box 1 of your W-2 includes the ${money(d.ordinaryCents)}.`, 'calc-note'));

    if (r.needsBox1e) {
      out.appendChild(el('p', 'Copy box 1e from your 1099-B to see whether this sale needs an adjustment. Brokers differ: some already include the value taxed at vest, others don’t. Type 0 only if the form shows 0.', 'calc-note'));
      out.appendChild(el('p', `If box 1e is blank on the form itself, column (e) of Form 8949 is the corrected basis, ${formMoney(d.correctBasisCents)}, with no adjustment for it.`, 'calc-note'));
      return;
    }

    const line = form8949(d);
    out.appendChild(el('p', `Form 8949, ${d.term === 'long' ? 'Part II (long term)' : 'Part I (short term)'}, if box 12 on your 1099-B is checked:`));
    out.appendChild(table([['(d) Proceeds', line.d], ['(e) Basis as reported', line.e], ['(f) Code', line.f], ['(g) Adjustment', line.g], ['(h) Gain or (loss)', line.h]]));
    out.appendChild(el('p', `If box 12 isn’t checked, column (e) is ${formMoney(d.correctBasisCents)} and column (g) is 0.`, 'calc-note'));
  };
  const fill = (values) => {
    for (const box of form.querySelectorAll('input')) box.value = values[box.name] ?? '';
    draw();
  };
  form.addEventListener('submit', (e) => e.preventDefault());
  form.addEventListener('input', draw);
  document.getElementById('basis-example').addEventListener('click', () => fill(EXAMPLES[form.elements.kind.value]));
  document.getElementById('basis-clear').addEventListener('click', () => fill({}));
  draw();
}
