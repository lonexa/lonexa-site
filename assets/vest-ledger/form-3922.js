/**
 * The tool on /vest-ledger/form-3922/. Every figure comes from the app's own
 * dispose(). This file reads the boxes of Form 3922, checks them and draws the
 * answer. Nothing is sent or stored.
 *
 * Box 8 replaces the plan discount the app asks for: Publication 525 takes the
 * discount at grant as the value that day (box 3) minus the option price that day
 * (box 8, or box 5 when box 8 is blank). dispose() accepts it as grantDiscountE4.
 */
import { isIsoDate, longDate } from './domain/dates.js';
import { dispose, qualifyingDate } from './domain/engine.js';
import { money, parseE4 } from './domain/units.js';

const blank = (s) => (s ?? '').trim() === '';

/** A section 423 price is at least 85% of the value. One cent of room, because plans round prices. */
const below85 = (priceE4, valueE4) => (priceE4 + 100) * 100 < valueE4 * 85;

/** Takes what was typed. Returns { missing }, { errors } or { result, qualifiesOn, sharesAssumed, box8Assumed }. */
export function fromForm3922(f) {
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
  const date = (value, label) => need(value, label, (s) => (isIsoDate(s) ? s : null), `The date in ${label} isn’t a real date.`);
  const amount = (value, label) => need(value, label, (s) => parseE4(s) || null, `The number in ${label} has to be above zero, with at most 4 decimals.`);

  const offeringDate = date(f.box1, 'box 1');
  const acquiredDate = date(f.box2, 'box 2');
  const offeringFmvE4 = amount(f.box3, 'box 3');
  const acquiredFmvE4 = amount(f.box4, 'box 4');
  const pricePaidE4 = amount(f.box5, 'box 5');
  const boughtE4 = amount(f.box6, 'box 6');
  const box8E4 = blank(f.box8) ? null : amount(f.box8, 'box 8');
  const saleDate = date(f.saleDate, 'sale date');
  const salePriceE4 = amount(f.salePrice, 'sale price');
  const soldE4 = blank(f.sold) ? boughtE4 : amount(f.sold, 'shares sold');
  if (errors.length) return { errors };

  if (offeringDate && acquiredDate && acquiredDate < offeringDate) errors.push('Box 2 can’t be earlier than box 1.');
  if (acquiredDate && saleDate && saleDate < acquiredDate) errors.push('The sale date can’t be earlier than box 2.');
  if (boughtE4 && soldE4 > boughtE4) errors.push('You can’t sell more shares than box 6 shows. Do one Form 3922 at a time.');
  if (offeringFmvE4 && acquiredFmvE4 && pricePaidE4) {
    if (below85(pricePaidE4, Math.min(offeringFmvE4, acquiredFmvE4))) errors.push('Box 5 is more than 15% below both box 3 and box 4. Check the boxes: a bigger discount isn’t covered here.');
    else if (box8E4 !== null && box8E4 > offeringFmvE4) errors.push('Box 8 can’t be higher than box 3. Check both boxes.');
    else if (box8E4 !== null && below85(box8E4, offeringFmvE4)) errors.push('Box 8 is more than 15% below box 3. Check both boxes: a bigger discount isn’t covered here.');
    else if (box8E4 === null && (pricePaidE4 >= offeringFmvE4 || below85(pricePaidE4, offeringFmvE4))) errors.push('With these prices, box 8 should have a number on your form. Type it in.');
  }
  if (errors.length) return { errors };
  if (missing.length) return { missing };

  const lot = {
    id: 'page', planId: 'page', kind: 'espp',
    offeringDate, offeringFmvE4, acquiredDate, acquiredFmvE4, pricePaidE4, sharesE4: boughtE4, withheldE4: 0, discountBps: null,
  };
  return {
    result: dispose({ lot, sharesE4: soldE4, saleDate, salePriceE4, grantDiscountE4: offeringFmvE4 - (box8E4 ?? pricePaidE4) }),
    qualifiesOn: qualifyingDate(lot),
    sharesAssumed: blank(f.sold),
    box8Assumed: box8E4 === null,
  };
}

/** The labelled example on the page. */
export const EXAMPLE = { box1: '2025-01-02', box2: '2025-06-30', box3: '40', box4: '50', box5: '34', box6: '60', box8: '34', saleDate: '2026-09-15', salePrice: '55', sold: '' };

if (typeof document !== 'undefined') {
  const form = document.getElementById('form-3922');
  const out = document.getElementById('form-3922-out');
  const add = (parent, tag, text, cls) => {
    const n = parent.appendChild(document.createElement(tag));
    if (text !== undefined) n.textContent = text;
    if (cls) n.className = cls;
    return n;
  };
  const draw = () => {
    out.replaceChildren();
    const r = fromForm3922(Object.fromEntries(new FormData(form)));
    if (r.errors) {
      for (const e of r.errors) add(out, 'p', e, 'calc-answer');
      return;
    }
    if (r.missing) {
      add(out, 'p', `Still needed: ${r.missing.join(', ')}.`, 'calc-answer');
      return;
    }
    const d = r.result;
    const qualifying = d.kind === 'qualifying';
    add(add(out, 'p', 'Estimated cost basis: ', 'calc-answer'), 'strong', money(d.correctBasisCents));
    add(out, 'p', qualifying
      ? `Qualifying sale: you held the shares long enough. The first qualifying day was ${longDate(r.qualifiesOn)}.`
      : `Disqualifying sale: too early for the holding period. The first qualifying day is ${longDate(r.qualifiesOn)}.`, 'calc-note');
    const body = add(add(out, 'table'), 'tbody');
    for (const [label, value, tag = 'span'] of [
      ['Price you paid', money(d.brokerBasisCents)],
      ['Taxed as pay because of this sale', money(d.ordinaryCents)],
      ['Estimated cost basis', money(d.correctBasisCents), 'strong'],
      ['Sale proceeds, before fees', money(d.proceedsCents)],
      [`${d.gainCents < 0 ? 'Capital loss' : 'Capital gain'}, ${d.term} term`, money(d.gainCents), 'strong'],
    ]) {
      const tr = add(body, 'tr');
      add(add(tr, 'td'), tag, label);
      add(add(tr, 'td'), tag, value);
    }
    if (r.sharesAssumed) add(out, 'p', 'You left shares sold empty, so this uses every share in box 6.', 'calc-note');
    if (qualifying && r.box8Assumed) add(out, 'p', 'You left box 8 empty, so this uses box 5 as the price on the grant date. That is right only if box 8 is blank on your form.', 'calc-note');
    if (d.ordinaryCents > 0) add(out, 'p', `Check that box 1 of your W-2 for the year of the sale includes the ${money(d.ordinaryCents)}.`, 'calc-note');
  };
  const fill = (values) => {
    for (const box of form.querySelectorAll('input')) box.value = values[box.name] ?? '';
    draw();
  };
  form.addEventListener('submit', (e) => e.preventDefault());
  form.addEventListener('input', draw);
  document.getElementById('form-3922-example').addEventListener('click', () => fill(EXAMPLE));
  document.getElementById('form-3922-clear').addEventListener('click', () => fill({}));
  draw();
}
