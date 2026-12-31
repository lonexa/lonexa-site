/**
 * The sheet on /maker-cost/pricing-worksheet/. Cost, suggested price, fees and
 * what is left come from the app's own costOf(), suggestedPrice(), feesFor() and
 * netProfit(). Money is whole cents. Nothing is sent or stored.
 */
import { costOf, suggestedPrice, unitCost } from './domain/cost.js';
import { DEFAULT_FEE_SETTINGS, ETSY, SQUARE_IN_PERSON, SQUARE_ONLINE, feesFor, netProfit } from './domain/fees.js';
import { parseDecimal, parseMoney, roundCents } from './domain/money.js';
import { setLocale } from './i18n/index.js';

// The page is English, so the app's code reads numbers as English whatever the browser speaks.
setLocale('en-US');

/** "1,250" is a thousand, not 1.25: the app's parser reads a lone comma as a decimal comma. */
const plain = (s) => {
  const t = String(s ?? '').trim();
  return /^\$?\s*[1-9]\d{0,2}(,\d{3})+(\.\d*)?$/.test(t) ? t.replace(/,/g, '') : t;
};
/** Cents, null when empty, NaN when it isn't an amount. */
export const cents = (s) => parseMoney(plain(s));
/** A number (a % sign is fine), null when empty, NaN when it isn't a plain number. */
export const number = (s) => {
  const t = plain(s).replace(/\s*%$/, '');
  if (t === '') return null;
  const n = parseDecimal(t);
  return n === null || n < 0 ? Number.NaN : n;
};

/** The usual US fees, as lines for step 4. The rates are the app's. */
const line = (name, r) => ({ name, pct: String(r.pct), fixed: (r.fixedCents / 100).toFixed(2) });
export const PRESETS = {
  etsy: [
    line('Etsy listing fee', { pct: 0, fixedCents: ETSY.listingCents }),
    line('Etsy transaction fee', { pct: ETSY.transactionPct, fixedCents: 0 }),
    line('Etsy payment processing', ETSY.processing),
  ],
  square: [line('Square card fee, in person', SQUARE_IN_PERSON)],
  squareOnline: [line('Square fee, online', SQUARE_ONLINE)],
};

/** Single boxes on the sheet, and how each is read. */
export const BOXES = {
  minutes: number, pay: cents, machineMinutes: number, machinePay: cents, other: cents,
  makes: number, markup: number, price: cents, shipCharged: cents, shipCost: cents,
  booth: cents, boothSales: number,
};
const NAMES = {
  minutes: 'your minutes', pay: 'your pay per hour', machineMinutes: 'machine minutes', machinePay: 'machine cost per hour',
  other: 'packaging and other costs', makes: 'items this makes', markup: 'markup', price: 'the price you’ll charge',
  shipCharged: 'shipping the buyer pays', shipCost: 'what shipping costs you', booth: 'the booth fee', boothSales: 'items you expect to sell',
};

/**
 * Takes what was typed: the BOXES as strings, `materials` [{ name, pack, units,
 * used }] and `fees` [{ name, pct, fixed }]. Returns the lettered lines in cents
 * (null = nothing to show yet), the boxes that can't be read, and notes.
 */
export function workOut(typed = {}) {
  const bad = [];
  const notes = [];
  const v = {};
  for (const [key, read] of Object.entries(BOXES)) {
    v[key] = read(typed[key]);
    if (Number.isNaN(v[key]) || ((key === 'makes' || key === 'boothSales') && v[key] !== null && v[key] < 1)) {
      bad.push(key);
      notes.push(`Check ${NAMES[key]}: ${key === 'makes' || key === 'boothSales' ? 'use a number, 1 or more' : 'use a plain number, like 7.50'}. It is left out for now.`);
      v[key] = null;
    }
  }

  const parts = [];
  const lines = (typed.materials ?? []).map((m, i) => {
    const got = { pack: cents(m.pack), units: number(m.units), used: number(m.used) };
    const wrong = Object.keys(got).filter((k) => Number.isNaN(got[k]));
    const where = `Material ${i + 1}`;
    if (wrong.length) {
      bad.push(...wrong.map((k) => `materials.${i}.${k}`));
      notes.push(`${where}: use plain numbers, like 14.99 or 0.5. It is left out for now.`);
      return null;
    }
    if (got.pack === null && got.units === null && got.used === null) return null;
    const missing = [got.pack === null && 'the pack price', !(got.units > 0) && 'how many are in the pack', got.used === null && 'how many you used'].filter(Boolean);
    if (missing.length) {
      notes.push(`${where}: add ${missing.join(' and ')} to count it.`);
      return null;
    }
    const part = { packPriceCents: got.pack, packQty: got.units, qty: got.used };
    parts.push(part);
    return part.qty * unitCost(part);
  });

  const n = (key) => v[key] ?? 0;
  const makes = v.makes ?? 1;
  const cost = costOf(
    { parts, labourMinutes: n('minutes'), machineMinutes: n('machineMinutes'), otherCents: n('other'), makes },
    { labourPerHourCents: n('pay'), machinePerHourCents: n('machinePay') },
  );
  if (v.minutes > 0 && v.pay === null && !bad.includes('pay')) notes.push('Your time counts as $0 until you add your pay per hour.');
  const started = parts.length > 0 || cost.perRun > 0;
  const time = v.minutes === null || v.pay === null ? null : cost.labour * makes;
  const machine = v.machineMinutes === null || v.machinePay === null ? null : cost.machine * makes;
  const suggested = started && v.markup !== null ? suggestedPrice(cost.perItem, v.markup) : null;

  // As in the app: your own price if there is one, otherwise the suggested one.
  const price = v.price ?? suggested;
  const sale = {
    priceCents: price ?? 0, shippingChargedCents: n('shipCharged'),
    shippingCostCents: n('shipCost'), itemCostCents: cost.perItem,
  };
  const order = price === null ? null : sale.priceCents + sale.shippingChargedCents;

  // Each fee is rounded on its own, the way the app and the marketplaces do it.
  const feeLines = (typed.fees ?? []).map((f, i) => {
    const got = { pct: number(f.pct), fixed: cents(f.fixed) };
    const wrong = Object.keys(got).filter((k) => Number.isNaN(got[k]) || (k === 'pct' && got.pct > 100));
    if (wrong.length) {
      bad.push(...wrong.map((k) => `fees.${i}.${k}`));
      notes.push(`Fee ${i + 1}: use plain numbers, like 6.5 or 0.25. It is left out for now.`);
      return null;
    }
    if (order === null || (got.pct === null && got.fixed === null)) return null;
    return feesFor('custom', order, { ...DEFAULT_FEE_SETTINGS, custom: { pct: got.pct ?? 0, fixedCents: got.fixed ?? 0 } })[0].cents;
  });
  const boothFee = v.booth === null || v.boothSales === null ? null
    : (feesFor('booth', 0, { ...DEFAULT_FEE_SETTINGS, boothFeeCents: v.booth, boothExpectedSales: v.boothSales })[0]?.cents ?? 0);
  if (v.booth > 0 && v.boothSales === null && !bad.includes('boothSales')) notes.push('Booth fee: add how many items you expect to sell there to count it.');
  const paid = [...feeLines, boothFee].filter((c) => c !== null);
  const fees = paid.length ? paid.reduce((a, b) => a + b, 0) : null;

  // The app's own subtraction, with this sheet's fees taken off afterwards.
  const net = order > 0 && started
    ? netProfit('custom', sale, { ...DEFAULT_FEE_SETTINGS, custom: { pct: 0, fixedCents: fees ?? 0 } })
    : null;
  if (net && net.netCents < 0) notes.push(`At this price you lose $${amount(-net.netCents)} on each one.`);

  return {
    bad, notes, lines, feeLines, boothFee,
    A: parts.length ? cost.materials * makes : null,
    B: time, C: machine, D: v.other,
    E: started ? cost.perRun : null,
    F: started ? cost.perItem : null,
    G: suggested, H: price, I: v.shipCharged, J: order,
    K: fees, L: v.shipCost,
    M: net ? net.netCents : null,
    share: net ? net.netPctOfOrder : null,
  };
}

/** Cents to "1,234.50". */
export function amount(c) {
  return (roundCents(c) / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}
/** Percent to "29.5%". */
export const percent = (p) => `${(Math.round(p * 10) / 10).toFixed(1)}%`;

if (typeof document !== 'undefined') {
  const form = document.getElementById('sheet');
  const checks = document.getElementById('sheet-checks');
  const status = document.getElementById('sheet-status');
  const box = (key) => form.querySelector(`[data-key="${key}"]`);
  const rowsOf = (kind, keys) =>
    [...form.querySelectorAll(`[data-row="${kind}"]`)].map((_, i) => Object.fromEntries(keys.map((k) => [k, box(`${kind}.${i}.${k}`).value])));
  const show = (key, text) => { form.querySelector(`[data-out="${key}"]`).textContent = text; };
  const money = (c) => (c === null ? '' : amount(c));

  const draw = () => {
    const r = workOut({
      ...Object.fromEntries(Object.keys(BOXES).map((k) => [k, box(k).value])),
      materials: rowsOf('materials', ['name', 'pack', 'units', 'used']),
      fees: rowsOf('fees', ['name', 'pct', 'fixed']),
    });
    for (const el of form.querySelectorAll('[data-key]')) el.setAttribute('aria-invalid', String(r.bad.includes(el.dataset.key)));
    r.lines.forEach((c, i) => show(`materials.${i}`, money(c)));
    r.feeLines.forEach((c, i) => show(`fees.${i}`, money(c)));
    show('booth', money(r.boothFee));
    for (const k of ['A', 'B', 'C', 'E', 'F', 'G', 'J', 'K', 'M']) show(k, money(r[k]));
    show('share', r.share === null ? '' : percent(r.share));
    checks.replaceChildren(...r.notes.map((text) => {
      const li = document.createElement('li');
      li.textContent = text;
      return li;
    }));
  };

  form.addEventListener('submit', (e) => e.preventDefault());
  form.addEventListener('input', draw);
  for (const b of document.querySelectorAll('[data-fees]')) {
    b.addEventListener('click', () => {
      const lines = PRESETS[b.dataset.fees];
      form.querySelectorAll('[data-row="fees"]').forEach((_, i) => {
        for (const k of ['name', 'pct', 'fixed']) box(`fees.${i}.${k}`).value = lines[i]?.[k] ?? '';
      });
      status.textContent = `${b.textContent} fees are filled in under step 4.`;
      draw();
    });
  }
  for (const b of document.querySelectorAll('[data-print]')) b.addEventListener('click', () => window.print());
  for (const el of document.querySelectorAll('[data-js]')) el.hidden = false;
  const more = document.getElementById('sheet-more');
  more.addEventListener('click', () => {
    form.classList.add('all-rows');
    more.hidden = true;
    box('materials.4.name').focus();
  });
  draw();
}
