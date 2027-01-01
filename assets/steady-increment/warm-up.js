/**
 * The "Warm-up sets" part of /steady-increment/plate-calculator/. The sets are
 * the app's own (engine/warmup.js) and so are the plates for each one. Its
 * boxes are the plate calculator's boxes shown again: a change in either place
 * shows in both. Nothing is sent or stored.
 */
import { barbellProfile } from './engine/increments.js';
import { calculatePlates, formatPlateLoad, inventoryFrom } from './engine/plates.js';
import { generateWarmup } from './engine/warmup.js';
import { plateLoad } from './plate-calculator.js';
import { parseNumber, show } from './units.js';

/** What the app's warm-up screen starts on, and the most it offers. */
export const SETS = 3;
export const MOST_SETS = 5;

const w = (n) => show(n, 2);

/** `sets` is how many come after the empty bar. The rest is what plateLoad() takes. */
export function warmupPlan({ target, bar, plates, pairs = {}, unit, sets = SETS }) {
  if (!(parseNumber(target) > 0)) return { problem: 'Enter your working weight, counting the bar.' };
  const work = plateLoad({ target, bar, plates, pairs, unit });
  if (work.problem) return work;
  if (!work.below) return { problem: `${w(work.target)} ${unit} is lighter than the empty bar, so there are no warm-up sets to load.` };
  if (!plates.length) return { problem: 'Tick the plates you own.' };

  const counts = Object.fromEntries(plates.filter((p) => String(pairs[p] ?? '').trim()).map((p) => [p, parseNumber(pairs[p])]));
  const inventory = inventoryFrom(work.bar, plates, counts);
  const rows = [];
  let short = false;
  for (const s of generateWarmup({ workingWeight: work.target, increment: barbellProfile(work.bar, plates), count: Number(sets) })) {
    // The app's sets assume enough of every plate. With only a few pairs a set
    // can come out lighter, and then it mustn't repeat the one before.
    const load = calculatePlates(s.weight, inventory);
    if (load.shortfall > 0) short = true;
    if (rows.length && load.achieved <= rows.at(-1).weight) continue;
    if (!s.isBarOnly && !load.perSide.length) continue;
    rows.push({ weight: load.achieved, reps: s.reps, load });
  }
  return { work, unit, rows, short };
}

export function summaryHtml(p) {
  if (p.problem) return p.problem;
  const goal = `${w(p.work.target)} ${p.unit}`;
  if (!p.rows.length) return `No warm-up sets for ${goal}. This close to the empty bar, the rule adds none.`;
  return `<strong>${p.rows.length} warm-up set${p.rows.length === 1 ? '' : 's'}</strong> before ${goal}.${p.short ? ' Some are lighter than usual because you have only a few of some plates.' : ''}`;
}

const side = (load) => (load.perSide.length ? formatPlateLoad(load) : 'Empty bar');

export function setsHtml(p) {
  if (!p.rows?.length) return '';
  const rows = p.rows.map((r) => `<tr><td class="num"><strong>${w(r.weight)} ${p.unit}</strong></td><td class="num">${r.reps}</td><td>${side(r.load)}</td></tr>`);
  return `<table><thead><tr><th>Weight</th><th>Reps</th><th>Each side</th></tr></thead><tbody>${rows.join('')}</tbody></table>`;
}

/** One line of the worked example. */
export function exampleHtml(p) {
  const sets = p.rows.map((r) => `${w(r.weight)} &times; ${r.reps} (${r.load.perSide.length ? formatPlateLoad(r.load) : 'empty bar'})`);
  return `<strong>${w(p.work.target)} ${p.unit}:</strong> ${sets.join(', ')}.`;
}

if (typeof document !== 'undefined' && document.getElementById('warm-up')) {
  const $ = (id) => document.getElementById(id);
  const form = $('warm-up');
  const main = $('plates');
  const twins = [['warm-target', 'plate-target'], ['warm-bar', 'plate-bar']];
  const boxes = (f, name) => [...f.querySelectorAll(`[name=${name}]`)];

  // plate-calculator.js listens on the same form and was loaded first, so by
  // the time this runs a change of unit has already changed its boxes.
  const draw = () => {
    for (const [here, there] of twins) if ($(here).value !== $(there).value) $(here).value = $(there).value;
    const unit = main.elements.unit.value;
    form.elements.unit.value = unit;
    const chips = boxes(main, 'plate');
    if (boxes(form, 'plate').map((i) => i.value).join() !== chips.map((i) => i.value).join()) {
      $('warm-plates').innerHTML = $('plate-list').innerHTML;
    }
    boxes(form, 'plate').forEach((i, n) => { i.checked = chips[n].checked; });
    const plan = warmupPlan({
      target: $('plate-target').value, bar: $('plate-bar').value, unit, sets: $('warm-sets').value,
      plates: chips.filter((i) => i.checked).map((i) => Number(i.value)),
      pairs: Object.fromEntries([...main.querySelectorAll('[data-plate]')].map((i) => [i.dataset.plate, i.value])),
    });
    // Only rewritten when it changes, so a screen reader isn't told twice.
    if ($('warm-summary').innerHTML !== summaryHtml(plan)) $('warm-summary').innerHTML = summaryHtml(plan);
    $('warm-rows').innerHTML = setsHtml(plan);
  };

  form.addEventListener('submit', (e) => { e.preventDefault(); document.activeElement?.blur(); });
  main.addEventListener('input', draw);
  form.addEventListener('input', ({ target: box }) => {
    if (box.id === 'warm-sets') return draw();
    const twin = twins.find(([here]) => here === box.id);
    const there = twin ? $(twin[1]) : boxes(main, box.name).find((i) => i.value === box.value);
    if (twin) there.value = box.value;
    else there.checked = box.checked;
    there.dispatchEvent(new Event('input', { bubbles: true }));
  });
  draw();
}
