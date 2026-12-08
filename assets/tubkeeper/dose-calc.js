/**
 * The dose calculator on the /tubkeeper/dose/ pages.
 *
 * Every number comes from ./chemistry.js, which is Tubkeeper's own
 * src/domain/chemistry.ts with the type annotations stripped and nothing else
 * changed (scripts/tubkeeper-dose.mjs writes it; scripts/tubkeeper-dose.test.mjs
 * checks it). This file only reads the form, calls the app's function with the
 * same arguments the app uses, and prints the result.
 *
 * No tracking: nothing is sent anywhere, nothing is stored, no cookies.
 */

import {
  PRODUCTS,
  alkalinityUpDose,
  formatGrams,
  hardnessUpDose,
  phDownDose,
  phUpDose,
  sanitiserDose,
} from './chemistry.js';

/** What each job asks for, and its defaults (the app's own aims and label strengths). */
export const JOBS = {
  chlorine: {
    label: 'Raise chlorine (dichlor granules)',
    product: 'dichlor',
    fields: [
      ['current', 'Free chlorine now (ppm)', 1, 0.5],
      ['target', 'Aim for (ppm)', 4, 0.5],
    ],
  },
  bromine: {
    label: 'Raise bromine (with dichlor granules)',
    product: 'dichlor',
    fields: [
      ['current', 'Bromine now (ppm)', 2, 0.5],
      ['target', 'Aim for (ppm)', 5, 0.5],
    ],
  },
  alkalinity: {
    label: 'Raise alkalinity (baking soda)',
    product: 'bicarb',
    fields: [
      ['current', 'Alkalinity now (ppm)', 70, 10],
      ['target', 'Aim for (ppm)', 100, 10],
    ],
  },
  'ph-down': {
    label: 'Lower pH (dry acid)',
    product: 'dryAcid',
    fields: [
      ['ph', 'pH now', 7.8, 0.1],
      ['target', 'Aim for (pH)', 7.5, 0.1],
      ['ta', 'Alkalinity (ppm)', 100, 10],
      ['tempF', 'Water temperature (°F)', 100, 1],
      ['cya', 'Cyanuric acid (ppm, 0 if not tested)', 0, 10],
    ],
  },
  'ph-up': {
    label: 'Raise pH (soda ash)',
    product: 'sodaAsh',
    fields: [
      ['ph', 'pH now', 7.2, 0.1],
      ['target', 'Aim for (pH)', 7.5, 0.1],
      ['ta', 'Alkalinity (ppm)', 100, 10],
      ['tempF', 'Water temperature (°F)', 100, 1],
      ['cya', 'Cyanuric acid (ppm, 0 if not tested)', 0, 10],
    ],
  },
  calcium: {
    label: 'Raise calcium hardness (calcium chloride)',
    product: 'calciumChloride',
    fields: [
      ['current', 'Calcium hardness now (ppm)', 120, 10],
      ['target', 'Aim for (ppm)', 200, 10],
    ],
  },
};

/**
 * The app's dose for one job. `strength` is a fraction (0.56), as in the app.
 * Returns null when there is nothing to add, exactly as the app does.
 */
export function compute(job, v) {
  const { gallons, strength } = v;
  switch (job) {
    case 'chlorine':
      return sanitiserDose({ gallons, sanitiser: 'chlorine', current: v.current, target: v.target, strength });
    case 'bromine':
      return sanitiserDose({ gallons, sanitiser: 'bromine', current: v.current, target: v.target, strength });
    case 'alkalinity':
      return alkalinityUpDose({ gallons, current: v.current, target: v.target, strength });
    case 'ph-down':
      return phDownDose({ gallons, ph: v.ph, ta: v.ta, cya: v.cya, tempF: v.tempF, target: v.target, strength });
    case 'ph-up':
      return phUpDose({ gallons, ph: v.ph, ta: v.ta, cya: v.cya, tempF: v.tempF, target: v.target, strength });
    case 'calcium':
      return hardnessUpDose({ gallons, current: v.current, target: v.target, strength });
    default:
      throw new Error(`unknown job ${job}`);
  }
}

// ---------------------------------------------------------------- the form

function el(tag, attrs = {}, text) {
  const e = document.createElement(tag);
  for (const [k, val] of Object.entries(attrs)) e.setAttribute(k, val);
  if (text !== undefined) e.textContent = text;
  return e;
}

function field(form, name, label, value, step) {
  const id = `${form.id}-${name}`;
  const wrap = el('div', { class: 'calc-field' });
  wrap.append(el('label', { for: id }, label));
  wrap.append(el('input', { id, name, type: 'number', inputmode: 'decimal', step: String(step), value: String(value), min: '0' }));
  return wrap;
}

function build(form) {
  const fixed = form.dataset.job;
  const gallons = Number(form.dataset.gallons) || 400;
  const fields = el('div', { class: 'calc-fields' });
  const out = el('div', { class: 'calc-out', 'aria-live': 'polite' });
  form.replaceChildren();

  let picker = null;
  if (!fixed) {
    const wrap = el('div', { class: 'calc-field calc-wide' });
    wrap.append(el('label', { for: `${form.id}-job` }, 'What do you need to do?'));
    picker = el('select', { id: `${form.id}-job`, name: 'job' });
    for (const [key, j] of Object.entries(JOBS)) picker.append(el('option', { value: key }, j.label));
    wrap.append(picker);
    form.append(wrap);
  }
  form.append(fields, out);

  function layout(job) {
    const j = JOBS[job];
    fields.replaceChildren(
      field(form, 'gallons', 'Tub size (US gallons)', gallons, 10),
      ...j.fields.map(([name, label, value, step]) => field(form, name, label, value, step)),
      field(form, 'strength', `Label strength (% ${PRODUCTS[j.product].strengthLabel})`, Math.round(PRODUCTS[j.product].defaultStrength * 1000) / 10, 0.1),
    );
    update();
  }

  function update() {
    const job = fixed || picker.value;
    const v = {};
    for (const input of fields.querySelectorAll('input')) v[input.name] = Number(input.value);
    v.strength = v.strength / 100;
    out.replaceChildren();
    if (!(v.gallons > 0) || !(v.strength > 0) || Object.values(v).some((n) => !Number.isFinite(n))) {
      out.append(el('p', {}, 'Type a tub size and the strength from your label.'));
      return;
    }
    const d = compute(job, v);
    if (!d) {
      out.append(el('p', {}, 'Nothing to add: the reading is already at or past where you are aiming.'));
      return;
    }
    const head = el('p', { class: 'calc-answer' });
    head.append(el('strong', {}, `${formatGrams(d.grams)} (${d.ounces.toFixed(2)} oz)`));
    head.append(document.createTextNode(` of ${PRODUCTS[d.product].name.replace(/^[A-Z](?=[a-z])/, (c) => c.toLowerCase())}, to take the reading from ${d.from} to ${d.to}.`));
    out.append(head);
    if (d.capped) out.append(el('p', { class: 'calc-note' }, 'That is as far as one dose is allowed to go. Add it, run the jets 15 minutes, test again, then work out the next one.'));
    const ol = el('ol', { class: 'working' });
    for (const line of d.working) ol.append(el('li', {}, line));
    out.append(ol);
    for (const s of d.sideEffects) out.append(el('p', { class: 'calc-note' }, `${s}.`));
    out.append(el('p', { class: 'calc-note' }, 'Add it, run the jets 15 minutes, test again.'));
  }

  form.addEventListener('input', (e) => (e.target === picker ? layout(picker.value) : update()));
  form.addEventListener('submit', (e) => e.preventDefault());
  layout(fixed || picker.value);
}

if (typeof document !== 'undefined') {
  for (const form of document.querySelectorAll('form.calc')) build(form);
}
