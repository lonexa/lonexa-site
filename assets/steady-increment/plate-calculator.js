/**
 * /steady-increment/plate-calculator/. The loading at or below a target is the
 * app's own search (engine/plates.js); the next load above is found by asking
 * that same search again. Nothing is sent or stored.
 */
import { DEFAULT_PLATES_KG, DEFAULT_PLATES_LB, calculatePlates, formatPlateLoad, inventoryFrom } from './engine/plates.js';
import { parseNumber, show, weightBox } from './units.js';

export const PLATES = {
  lb: [55, 45, 35, 25, 10, 5, 2.5, 1.25, 1, 0.5],
  kg: [50, 25, 20, 15, 10, 5, 2.5, 2, 1.25, 1, 0.5],
};
export const USUAL = { lb: DEFAULT_PLATES_LB, kg: DEFAULT_PLATES_KG };
export const EXAMPLES = { lb: '225', kg: '100' };
export const BARS = { lb: '45', kg: '20' };
export const MAX_PAIRS = 20;
const MAX_WEIGHT = { lb: 2000, kg: 900 };

const gcd = (a, b) => (b ? gcd(b, a % b) : a);

/** The lightest load heavier than `target`, or null when the plates run out. */
export function nextAbove(target, inventory) {
  const plates = inventory.pairs.filter((p) => p.weight > 0 && p.count > 0);
  if (target < inventory.barWeight) return calculatePlates(inventory.barWeight, inventory);
  if (!plates.length) return null;
  const step = (2 * plates.map((p) => Math.round(p.weight * 100)).reduce(gcd)) / 100;
  const load = (k) => calculatePlates(inventory.barWeight + k * step, inventory);
  let low = Math.floor((target - inventory.barWeight) / step);
  let high = Math.round(plates.reduce((sum, p) => sum + 2 * p.weight * p.count, 0) / step);
  if (load(high).achieved <= target) return null;
  while (high - low > 1) {
    const mid = Math.floor((low + high) / 2);
    if (load(mid).achieved > target) high = mid;
    else low = mid;
  }
  return load(high);
}

/** `plates` is the list ticked; `pairs` maps a plate to the pairs typed for it. */
export function plateLoad({ target, bar, plates, pairs = {}, unit }) {
  const t = parseNumber(target);
  const b = parseNumber(bar);
  if (!(t > 0)) return { problem: 'Enter the weight you want on the bar, counting the bar.' };
  if (t > MAX_WEIGHT[unit]) return { problem: `That is more than ${MAX_WEIGHT[unit]} ${unit}. Check the weight.` };
  if (!(b > 0) || b > MAX_WEIGHT[unit]) return { problem: 'Enter what the empty bar weighs.' };
  const counts = {};
  for (const p of plates) {
    if (!String(pairs[p] ?? '').trim()) continue;
    const n = parseNumber(pairs[p]);
    if (!Number.isInteger(n) || n > MAX_PAIRS) return { problem: `Pairs of ${p} ${unit} plates should be a whole number, ${MAX_PAIRS} at most.` };
    counts[p] = n;
  }
  const inventory = inventoryFrom(b, plates, counts);
  const load = calculatePlates(t, inventory);
  const exact = !load.belowBar && load.shortfall === 0;
  return {
    target: t, bar: b, unit, exact,
    below: load.belowBar ? null : load,
    above: exact ? null : nextAbove(t, inventory),
  };
}

/** The plates for a load with the usual pound plates on a 45 lb bar. */
export const formatLoad = (target) => formatPlateLoad(calculatePlates(target, inventoryFrom(45, USUAL.lb)));

const w = (n) => show(n, 2);

function picture(load) {
  if (!load.perSide.length) return '';
  const biggest = Math.max(...load.perSide.map((p) => p.weight));
  const discs = load.perSide.flatMap((p) => Array(p.count).fill(`<i style="height:${Math.round(34 + 46 * Math.sqrt(p.weight / biggest))}px">${w(p.weight)}</i>`));
  return `<div class="bar" aria-hidden="true"><b></b>${discs.join('')}<b class="end"></b></div>`;
}

function side(label, load, r) {
  const gap = Math.abs(load.achieved - r.target);
  const words = load.perSide.length ? `${formatPlateLoad(load)} <span class="also">each side</span>` : 'Empty bar, no plates';
  return `<div class="near"><p class="near-label">${label}</p><p class="near-weight"><strong>${w(load.achieved)} ${r.unit}</strong> <span class="also">${w(gap)} ${label === 'Above' ? 'over' : 'under'}</span></p><p>${words}</p>${picture(load)}</div>`;
}

export function answerHtml(r) {
  if (r.problem) return `<p class="calc-answer">${r.problem}</p>`;
  if (r.exact) {
    if (!r.below.perSide.length) return `<p class="big"><strong>Just the bar</strong></p><p class="calc-note">The empty bar is ${w(r.bar)} ${r.unit}.</p>`;
    return `<p class="big"><strong>${formatPlateLoad(r.below)}</strong> <span class="also">each side</span></p>${picture(r.below)}<p class="calc-note">${w(r.target)} ${r.unit} with a ${w(r.bar)} ${r.unit} bar.</p>`;
  }
  if (!r.below) return `<p class="calc-answer">${w(r.target)} ${r.unit} is lighter than the empty bar. The lightest you can lift is the bar, <strong>${w(r.bar)} ${r.unit}</strong>.</p>`;
  const head = `<p class="calc-answer">You can&rsquo;t make exactly ${w(r.target)} ${r.unit} with these plates.${r.above ? ' The nearest loads:' : ' This is the most they make:'}</p>`;
  return `${head}<div class="nears">${side('Below', r.below, r)}${r.above ? side('Above', r.above, r) : ''}</div>`;
}

export function plateBoxes(unit) {
  return PLATES[unit]
    .map((p) => `<label class="plate"><input type="checkbox" name="plate" value="${p}"${USUAL[unit].includes(p) ? ' checked' : ''}><span>${p}</span></label>`)
    .join('');
}

export function pairBoxes(unit) {
  return PLATES[unit]
    .map((p) => `<div class="calc-field"><label for="pairs-${p}">${p} ${unit}</label><input id="pairs-${p}" data-plate="${p}" type="text" inputmode="numeric" placeholder="8"></div>`)
    .join('');
}

if (typeof document !== 'undefined' && document.getElementById('plates')) {
  const form = document.getElementById('plates');
  const $ = (id) => document.getElementById(id);
  const target = weightBox(EXAMPLES);
  const bar = weightBox(BARS);
  // Each unit keeps its own plates, so switching over and back loses nothing.
  const kept = {};
  let unit = form.elements.unit.value;

  const ticked = () => [...form.querySelectorAll('[name=plate]:checked')].map((i) => Number(i.value));
  const pairs = () => Object.fromEntries([...form.querySelectorAll('[data-plate]')].map((i) => [i.dataset.plate, i.value]));
  const draw = () => {
    const plates = ticked();
    for (const i of form.querySelectorAll('[data-plate]')) i.disabled = !plates.includes(Number(i.dataset.plate));
    $('plate-out').innerHTML = answerHtml(plateLoad({ target: $('plate-target').value, bar: $('plate-bar').value, plates, pairs: pairs(), unit }));
  };
  const showPlates = (to) => {
    $('plate-list').innerHTML = plateBoxes(to);
    $('pair-list').innerHTML = pairBoxes(to);
    if (!kept[to]) return;
    for (const i of form.querySelectorAll('[name=plate]')) i.checked = kept[to].plates.includes(Number(i.value));
    for (const i of form.querySelectorAll('[data-plate]')) i.value = kept[to].pairs[i.dataset.plate] ?? '';
  };

  form.addEventListener('submit', (e) => { e.preventDefault(); document.activeElement?.blur(); });
  $('plate-target').addEventListener('input', (e) => target.type(e.target.value, unit));
  $('plate-bar').addEventListener('input', (e) => bar.type(e.target.value, unit));
  form.addEventListener('input', (e) => {
    if (e.target.name === 'unit') {
      kept[unit] = { plates: ticked(), pairs: pairs() };
      unit = e.target.value;
      $('plate-target').value = target.text(unit);
      $('plate-bar').value = bar.text(unit);
      showPlates(unit);
    }
    draw();
  });
  // A browser that restores the form on Back may have restored the other unit.
  if (unit !== 'lb') showPlates(unit);
  draw();
}
