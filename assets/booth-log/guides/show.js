/**
 * The "was this show worth it?" calculator on the /booth-log/guides/ pages.
 *
 * All of the arithmetic is Booth Log's own. ./domain/money.js, ledger.js and
 * time.js are the app's src/domain/*.ts with the type annotations stripped and
 * nothing else changed (scripts/booth-log-guides.mjs writes them;
 * scripts/booth-log-guides.test.mjs checks them against the app).
 *
 * This file only turns what a vendor types into the app's inputs, then calls the
 * app's functions:
 *
 *   travel     = miles x cents per mile (rounded to the cent by the app's
 *                divideCents) + parking, tolls and the like
 *   materials  = sales x materials % (rounded by divideCents)
 *   the show   = settleShow(), with the day's takings as one sale line whose
 *                frozen cost is the materials figure. That gives net and net
 *                per hour exactly as the settle-up screen does.
 *   break even = breakEven(), the app's "to break even" figure, counted in
 *                $1 units of sales (whole dollars), and in items at an average
 *                price when one is given.
 *
 * In the app, materials come from each product's cost frozen at the moment it
 * sold, and travel is one dollar figure. The page asks for a percentage and for
 * miles because that is what a vendor knows before the show.
 *
 * No tracking: nothing is sent anywhere, nothing is stored, no cookies.
 */

import { breakEven, netPerHour, rankShows, reconcileStock, settleShow } from './domain/ledger.js';
import { divideCents, formatCents, parseCents } from './domain/money.js';
import { formatDuration, parseHoursToMinutes } from './domain/time.js';

/**
 * IRS business standard mileage rate, cents per mile. 76.5 for driving from
 * 1 January 2027 (Notice 2027-2, IR-2026-155). In 2026 it was 72.5 from
 * 1 January, then 76 from 1 July (Notice 2026-10, Announcement 2026-11); the
 * mileage page keeps both for 2026 tax returns.
 * https://www.irs.gov/tax-professionals/standard-mileage-rates
 */
export const IRS_RATE = {
  cents: 76.5,
  from: '1 January 2027',
  year: 2027,
  earlier: [
    { cents: 72.5, dates: 'January to June 2026' },
    { cents: 76, dates: 'July to December 2026' },
  ],
  url: 'https://www.irs.gov/tax-professionals/standard-mileage-rates',
};

/** Miles x cents per mile, to the cent. */
export function mileageCents(miles, centsPerMile) {
  return divideCents(miles * centsPerMile, 1) ?? 0;
}

/** Sales x a whole-number materials percentage, to the cent. */
export function materialsCents(salesCents, materialsPct) {
  return divideCents(salesCents * materialsPct, 100) ?? 0;
}

const SHOW = { id: 'show', name: 'This show', startsOn: '2026-01-01', endsOn: '2026-01-01' };

/**
 * One show, settled the way the app settles it.
 *
 * Input: boothFeeCents, miles, centsPerMile, otherTravelCents, materialsPct
 * (whole number, 0-99), minutes, salesCents, and optionally avgPriceCents.
 */
export function worthIt(v) {
  const mileage = mileageCents(v.miles, v.centsPerMile);
  const travelCents = mileage + (v.otherTravelCents || 0);
  const materials = materialsCents(v.salesCents, v.materialsPct);
  const show = { ...SHOW, name: v.name || SHOW.name, boothFeeCents: v.boothFeeCents, travelCents, minutes: v.minutes };
  const sale = {
    id: 'sales',
    showId: show.id,
    productId: 'all',
    productName: 'All sales',
    qty: 1,
    unitPriceCents: v.salesCents,
    unitCostCents: materials,
    method: 'other',
  };
  const ledger = settleShow(show, [sale]);
  const costsOnly = { grossCents: 0, cogsCents: 0, boothFeeCents: v.boothFeeCents, travelCents };
  const perDollar = breakEven(costsOnly, 100, v.materialsPct);
  let items = null;
  let itemMargin = null;
  if (v.avgPriceCents > 0) {
    const e = breakEven(costsOnly, v.avgPriceCents, materialsCents(v.avgPriceCents, v.materialsPct));
    items = e ? e.unitsRemaining : null;
    itemMargin = e ? e.marginCents : null;
  }
  return {
    mileageCents: mileage,
    travelCents,
    materialsCents: materials,
    ledger,
    fixedCostsCents: v.boothFeeCents + travelCents,
    marginPerDollarCents: perDollar ? perDollar.marginCents : null,
    breakEvenSalesCents: perDollar ? perDollar.unitsRemaining * 100 : null,
    breakEvenItems: items,
    itemMarginCents: itemMargin,
    stillToCoverCents: perDollar ? Math.max(0, perDollar.unitsRemaining * 100 - v.salesCents) : null,
  };
}

/**
 * The highest booth fee that still leaves at least `targetPerHourCents` an
 * hour, found by asking the app's settleShow (it is the only judge). Null when
 * even a free booth would not pay that much.
 */
export function maxBoothFee(v, targetPerHourCents) {
  const ok = (fee) => {
    const per = worthIt({ ...v, boothFeeCents: fee }).ledger.netPerHourCents;
    return per !== null && per >= targetPerHourCents;
  };
  if (!ok(0)) return null;
  let lo = 0;
  let hi = Math.max(1, v.salesCents + 1);
  while (ok(hi)) hi *= 2;
  while (hi - lo > 1) {
    const mid = Math.floor((lo + hi) / 2);
    if (ok(mid)) lo = mid;
    else hi = mid;
  }
  return lo;
}

/** Several shows, best first by net per hour (the app's Pro ranking). Names in order. */
export function rankByHour(shows) {
  return rankShows(shows.map((s) => worthIt(s).ledger)).map((l) => l.showName);
}

export { formatCents, formatDuration, netPerHour, reconcileStock, settleShow };

// ---------------------------------------------------------------- the form

/** What the form asks for: name, label, default, kind. */
export const FIELDS = [
  ['salesCents', 'Sales for the show ($)', '480', 'money'],
  ['boothFeeCents', 'Booth fee ($)', '75', 'money'],
  ['miles', 'Miles driven, there and back', '42', 'number'],
  ['centsPerMile', 'Cents per mile', String(IRS_RATE.cents), 'number'],
  ['otherTravelCents', 'Parking, tolls, hotel ($)', '0', 'money'],
  ['materialsPct', 'Materials, % of the price (whole number)', '30', 'pct'],
  ['minutes', 'Hours worked, with setup and pack-down', '8', 'hours'],
  ['avgPriceCents', 'Average item price ($, optional)', '', 'money'],
];

/** Read the form's strings with the app's own parsers. Returns { values } or { error }. */
export function readForm(raw) {
  const values = {};
  for (const [name, label, , kind] of FIELDS) {
    const s = String(raw[name] ?? '').trim();
    if (name === 'avgPriceCents' && s === '') { values[name] = 0; continue; }
    if (name === 'otherTravelCents' && s === '') { values[name] = 0; continue; }
    let x = null;
    if (kind === 'money') x = parseCents(s);
    else if (kind === 'hours') x = parseHoursToMinutes(s);
    else if (kind === 'pct') x = /^\d{1,2}$/.test(s) ? Number(s) : null;
    else x = s !== '' && Number.isFinite(Number(s)) && Number(s) >= 0 ? Number(s) : null;
    if (x === null || x < 0) return { error: `Check "${label}".` };
    values[name] = x;
  }
  return { values };
}

function el(tag, attrs = {}, text) {
  const e = document.createElement(tag);
  for (const [k, val] of Object.entries(attrs)) e.setAttribute(k, val);
  if (text !== undefined) e.textContent = text;
  return e;
}

function build(form) {
  const preset = form.dataset.preset ? JSON.parse(form.dataset.preset) : {};
  const fields = el('div', { class: 'calc-fields' });
  const out = el('div', { class: 'calc-out', 'aria-live': 'polite' });
  form.replaceChildren(fields, out);
  for (const [name, label, value] of FIELDS) {
    const id = `${form.id}-${name}`;
    const wrap = el('div', { class: 'calc-field' });
    wrap.append(el('label', { for: id }, label));
    wrap.append(el('input', { id, name, type: 'text', inputmode: 'decimal', autocomplete: 'off', value: preset[name] ?? value }));
    fields.append(wrap);
  }

  function line(label, value) {
    const tr = el('tr');
    tr.append(el('td', {}, label), el('td', {}, value));
    return tr;
  }

  function update() {
    const raw = Object.fromEntries([...fields.querySelectorAll('input')].map((i) => [i.name, i.value]));
    const { values, error } = readForm(raw);
    out.replaceChildren();
    if (error) { out.append(el('p', {}, error)); return; }
    const r = worthIt(values);
    const L = r.ledger;
    const head = el('p', { class: 'calc-answer' });
    if (L.netPerHourCents === null) {
      head.append(el('strong', {}, formatCents(L.netCents)));
      head.append(document.createTextNode(' net. Type the hours worked to see what the show paid per hour.'));
    } else {
      head.append(el('strong', {}, `${formatCents(L.netPerHourCents)} an hour`));
      head.append(document.createTextNode(` (${formatCents(L.netCents)} net over ${formatDuration(L.minutes)}).`));
    }
    out.append(head);
    const wrap = el('div', { class: 'table-wrap' });
    const table = el('table');
    table.append(
      line('Taken', formatCents(L.grossCents)),
      line(`− materials (${values.materialsPct}%)`, formatCents(L.cogsCents)),
      line('− booth fee', formatCents(L.boothFeeCents)),
      line(`− travel (${values.miles} mi × ${values.centsPerMile}¢${values.otherTravelCents ? ' + extras' : ''})`, formatCents(L.travelCents)),
      line('= net', formatCents(L.netCents, { signed: true })),
    );
    wrap.append(table);
    out.append(wrap);
    if (r.breakEvenSalesCents === null) {
      out.append(el('p', { class: 'calc-note' }, 'At 100% materials no amount of sales covers the costs.'));
    } else {
      let t = `Break even: ${formatCents(r.breakEvenSalesCents)} in sales covers the booth fee, travel and materials`;
      if (r.breakEvenItems !== null) t += `, or ${r.breakEvenItems} items at ${formatCents(values.avgPriceCents)}`;
      t += r.stillToCoverCents > 0 ? `. You are ${formatCents(r.stillToCoverCents)} short of it.` : '. These sales clear it.';
      out.append(el('p', { class: 'calc-note' }, t));
    }
  }

  form.addEventListener('input', update);
  form.addEventListener('submit', (e) => e.preventDefault());
  update();
}

if (typeof document !== 'undefined') {
  for (const form of document.querySelectorAll('form.calc')) build(form);
}
