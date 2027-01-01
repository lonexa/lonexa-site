/**
 * /steady-increment/one-rep-max-calculator/. Epley and Brzycki are the app's own
 * code (engine/rm.js); Lombardi is only here. Nothing is sent or stored.
 */
import { e1rm, e1rmFromSet, repsToFailure } from './engine/rm.js';
import { calculatePlates, defaultInventory, formatPlateLoad } from './engine/plates.js';
import { convert, other, parseNumber, show, weightBox } from './units.js';

export const MAX_REPS = 30;
export const GOOD_REPS = 10;
const MAX_WEIGHT = { lb: 2000, kg: 900 };
export const PERCENTS = [95, 90, 85, 80, 75, 70, 65, 60, 55, 50];
export const EXAMPLES = { lb: '225', kg: '100' };

export const lombardi = (weight, reps) => weight * reps ** 0.1;

/** The estimate, or `{ problem }` saying what to fix. */
export function oneRepMax({ weight, reps, left = '0', unit }) {
  const w = parseNumber(weight);
  const r = parseNumber(reps);
  const rir = parseNumber(left);
  if (!(w > 0)) return { problem: 'Enter the weight you lifted.' };
  if (w > MAX_WEIGHT[unit]) return { problem: `That is more than ${MAX_WEIGHT[unit]} ${unit}. Check the weight.` };
  if (!(r > 0) || !Number.isInteger(r)) return { problem: 'Enter how many full reps you did, as a whole number.' };
  if (!Number.isInteger(rir)) return { problem: 'Choose how many reps you had left.' };
  const total = repsToFailure(r, rir);
  if (total > MAX_REPS) return { problem: `Past ${MAX_REPS} reps a set says very little about your max. Use a heavier set, ideally ${GOOD_REPS} reps or fewer.` };

  const formulas = {
    Epley: e1rmFromSet({ weight: w, reps: r, rir }),
    Brzycki: e1rm(w, total, 'brzycki'),
    Lombardi: lombardi(w, total),
  };
  // A single with nothing left is a max already, whatever a formula adds to it.
  const lifted = total === 1;
  const max = lifted ? w : formulas.Epley;
  const all = Object.values(formulas);
  const inventory = defaultInventory(unit);
  const rows = PERCENTS.map((pct) => {
    const exact = (max * pct) / 100;
    const load = calculatePlates(exact, inventory);
    return { pct, exact, load: load.belowBar ? null : load };
  });
  return { max, lifted, total, formulas, low: Math.min(...all), high: Math.max(...all), rows, unit };
}

export function answerHtml(r) {
  if (r.problem) return `<p class="calc-answer">${r.problem}</p>`;
  const { unit } = r;
  const both = `<strong>${show(r.max, 0)} ${unit}</strong> <span class="also">(${show(convert(r.max, unit, other(unit)), 0)} ${other(unit)})</span>`;
  if (r.lifted) {
    return `<p class="big">${both}</p><p class="calc-note">You lifted it once with nothing left, so that is your max today. No estimate needed.</p>`;
  }
  const warn = r.total > GOOD_REPS
    ? ` <strong>Rough guess:</strong> ${r.total} reps is past ${GOOD_REPS}, where these formulas get much less reliable.`
    : '';
  return `<p class="big">About ${both}</p><p class="calc-note">Estimated one rep max. The three formulas give ${show(r.low, 0)} to ${show(r.high, 0)} ${unit}.${warn}</p>`;
}

export function formulaHtml(r) {
  return Object.entries(r.formulas)
    .map(([name, value]) => `<tr><td>${name}</td><td class="num">${show(value)} ${r.unit}</td></tr>`)
    .join('');
}

export function rowsHtml(r) {
  return r.rows
    .map(({ pct, exact, load }) => `<tr><td>${pct}%</td><td class="num">${show(exact)}</td>${load
      ? `<td class="num"><strong>${show(load.achieved, 2)}</strong></td><td>${formatPlateLoad(load)}</td>`
      : '<td colspan="2">Lighter than the bar</td>'}</tr>`)
    .join('');
}

if (typeof document !== 'undefined') {
  const form = document.getElementById('orm');
  const $ = (id) => document.getElementById(id);
  const box = weightBox(EXAMPLES);
  const unit = () => form.elements.unit.value;
  const draw = () => {
    const r = oneRepMax({ weight: $('orm-weight').value, reps: $('orm-reps').value, left: $('orm-left').value, unit: unit() });
    $('orm-out').innerHTML = answerHtml(r);
    if (!$('orm-tables')) return; // the embed shows only the answer
    for (const id of ['orm-tables', 'orm-formulas']) $(id).hidden = Boolean(r.problem);
    if (r.problem) return;
    $('orm-rows').innerHTML = rowsHtml(r);
    $('orm-formula-rows').innerHTML = formulaHtml(r);
    $('orm-bar').textContent = unit() === 'lb' ? '45 lb' : '20 kg';
  };
  form.addEventListener('submit', (e) => { e.preventDefault(); document.activeElement?.blur(); });
  $('orm-weight').addEventListener('input', (e) => box.type(e.target.value, unit()));
  form.addEventListener('input', (e) => {
    if (e.target.name === 'unit') $('orm-weight').value = box.text(unit());
    draw();
  });
  draw();
}
