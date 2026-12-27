/**
 * /steady-increment/bar-weights/: add up a loaded bar, or find the plates for a
 * target. The target side is the plate calculator's own code, which runs the
 * app's search. Nothing is sent or stored.
 */
import { PLATES, answerHtml, plateBoxes, plateLoad } from './plate-calculator.js';
import { convert, other, parseNumber, show, weightBox } from './units.js';

export const MAX_EACH = 20;
export const BARS = { lb: '45', kg: '20' };
export const TARGETS = { lb: '185', kg: '80' };
export const COUNTS = { 45: '1', 20: '1' };
const MAX_BAR = { lb: 500, kg: 225 };
const MAX_PLATE = { lb: 200, kg: 100 };

/** An odd plate size, such as 7.5. Null when the box is empty, NaN when it is not a usable weight. */
export function oddPlate(text, unit) {
  if (!String(text ?? '').trim()) return null;
  const n = parseNumber(text);
  return n > 0 && n <= MAX_PLATE[unit] && Number.isInteger(Math.round(n * 1e6) / 1e4) ? n : NaN;
}

const ODD_PROBLEM = 'The other plate should be a weight such as 7.5, with two decimals at most.';

/** `counts` maps a plate to how many are on ONE side; `odd` is one more size. */
export function barTotal({ bar, counts = {}, odd = '', oddCount = '', unit }) {
  const b = parseNumber(bar);
  if (!(b > 0) || b > MAX_BAR[unit]) return { problem: 'Enter what the empty bar weighs.' };
  const size = oddPlate(odd, unit);
  if (Number.isNaN(size)) return { problem: ODD_PROBLEM };
  const list = Object.entries(counts).map(([w, n]) => [Number(w), n]);
  if (size !== null) list.push([size, oddCount]);
  else if (String(oddCount ?? '').trim()) return { problem: 'Enter what the other plate weighs too.' };
  let side = 0;
  for (const [weight, typed] of list) {
    if (!String(typed ?? '').trim()) continue;
    const n = parseNumber(typed);
    if (!Number.isInteger(n) || n > MAX_EACH) return { problem: `Plates on each side should be a whole number, ${MAX_EACH} at most.` };
    side += weight * n;
  }
  const total = Math.round((b + 2 * side) * 1000) / 1000;
  return { unit, bar: b, side: Math.round(side * 1000) / 1000, total, lb: convert(total, unit, 'lb'), kg: convert(total, unit, 'kg') };
}

export function totalHtml(r) {
  if (r.problem) return `<p class="calc-answer">${r.problem}</p>`;
  const o = other(r.unit);
  const sum = r.side ? `${show(r.bar, 2)} ${r.unit} bar + 2 &times; ${show(r.side, 2)} ${r.unit} of plates.` : 'Just the empty bar.';
  return `<p class="big"><strong>${show(r.total, 2)} ${r.unit}</strong> <span class="also">${show(r[o])} ${o}</span></p><p class="calc-note">${sum}</p>`;
}

/** The plates for a target: the ticked sizes plus the odd one. */
export function targetLoad({ target, bar, plates, odd = '', unit }) {
  const size = oddPlate(odd, unit);
  if (Number.isNaN(size)) return { problem: ODD_PROBLEM };
  return plateLoad({ target, bar, plates: size === null ? plates : [...plates, size], unit });
}

export function targetHtml(r) {
  if (r.problem) return answerHtml(r);
  const o = other(r.unit);
  return `${answerHtml(r)}<p class="calc-note">${show(r.target, 2)} ${r.unit} is ${show(convert(r.target, r.unit, o))} ${o}.</p>`;
}

export function countBoxes(unit) {
  return PLATES[unit]
    .map((p) => `<div class="calc-field"><label for="count-${p}">${p} ${unit}</label><input id="count-${p}" data-count="${p}" type="text" inputmode="numeric" placeholder="0"${unit === 'lb' && p === 45 || unit === 'kg' && p === 20 ? ` value="${COUNTS[p]}"` : ''}></div>`)
    .join('');
}

if (typeof document !== 'undefined' && document.getElementById('bar-calc')) {
  const form = document.getElementById('bar-calc');
  const $ = (id) => document.getElementById(id);
  const bar = weightBox(BARS);
  const target = weightBox(TARGETS);
  // Each unit keeps its own plates, so switching over and back loses nothing.
  const kept = {};
  let unit = form.elements.unit.value;

  const counts = () => Object.fromEntries([...form.querySelectorAll('[data-count]')].map((i) => [i.dataset.count, i.value]));
  const ticked = () => [...form.querySelectorAll('[name=plate]:checked')].map((i) => Number(i.value));
  const pickBar = () => {
    const o = $('bar-pick').selectedOptions[0];
    if (!o?.dataset.weight) return;
    bar.type(o.dataset.weight, o.dataset.unit);
    $('bar-weight').value = bar.text(unit);
  };
  const draw = () => {
    const adding = form.elements.mode.value === 'add';
    $('mode-add').hidden = !adding;
    $('mode-target').hidden = adding;
    $('bar-out').innerHTML = adding
      ? totalHtml(barTotal({ bar: $('bar-weight').value, counts: counts(), odd: $('odd-size').value, oddCount: $('odd-count').value, unit }))
      : targetHtml(targetLoad({ target: $('bar-target').value, bar: $('bar-weight').value, plates: ticked(), odd: $('odd-own').value, unit }));
  };
  const showPlates = () => {
    $('count-list').innerHTML = countBoxes(unit);
    $('own-list').innerHTML = plateBoxes(unit);
    const k = kept[unit];
    for (const id of ['odd-size', 'odd-count', 'odd-own']) $(id).value = k?.[id] ?? '';
    if (!k) return;
    for (const i of form.querySelectorAll('[data-count]')) i.value = k.counts[i.dataset.count] ?? '';
    for (const i of form.querySelectorAll('[name=plate]')) i.checked = k.plates.includes(Number(i.value));
  };

  form.addEventListener('submit', (e) => { e.preventDefault(); document.activeElement?.blur(); });
  form.addEventListener('input', (e) => {
    const t = e.target;
    if (t.id === 'bar-pick') pickBar();
    if (t.id === 'bar-weight') { bar.type(t.value, unit); $('bar-pick').value = ''; }
    if (t.id === 'bar-target') target.type(t.value, unit);
    if (t.name === 'unit') {
      kept[unit] = { counts: counts(), plates: ticked(), 'odd-size': $('odd-size').value, 'odd-count': $('odd-count').value, 'odd-own': $('odd-own').value };
      unit = t.value;
      $('bar-weight').value = bar.text(unit);
      $('bar-target').value = target.text(unit);
      for (const el of form.querySelectorAll('[data-unit-name]')) el.textContent = unit;
      showPlates();
    }
    draw();
  });
  // Start clean: a browser that restores the form on Back may have restored the other unit.
  form.reset();
  unit = form.elements.unit.value;
  draw();
}
