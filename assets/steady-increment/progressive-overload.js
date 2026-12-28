/**
 * /steady-increment/progressive-overload-calculator/. The next weight and reps
 * come from the app's own recommend() (engine/progression.js), given one session.
 * This file checks what was typed and words the answer. Nothing is sent or stored.
 */
import { barbellProfile, defaultIncrementFor } from './engine/increments.js';
import { ruleForEquipment, stackJump } from './engine/machine.js';
import { recommend } from './engine/progression.js';
import { parseNumber, show, weightBox } from './units.js';

/** `plates`: loaded in pairs, so the smallest jump is two of the smallest plate. */
export const KINDS = {
  barbell: { plates: true },
  dumbbell: { plates: false },
  machine: { plates: false },
  'smith machine': { plates: true },
};
export const EXAMPLES = { lb: '185', kg: '80' };
export const MAX_SETS = 8;
const MAX_WEIGHT = { lb: 2000, kg: 900 };
const MAX_REPS = 50;
/** The target the app uses once somebody turns on tracking reps left. */
const TARGET_LEFT = 1;

const w = (n) => show(n, 3);
const reps = (n) => `${n} ${n === 1 ? 'rep' : 'reps'}`;

/** What the app assumes for this equipment: the smallest plate or jump, and the lightest weight. */
export function defaults(kind, unit) {
  const { step, minWeight } = defaultIncrementFor(kind, unit);
  return { jump: show(KINDS[kind].plates ? step / 2 : step, 3), low: show(minWeight, 3) };
}

/** Next session, or `{ problem }` saying what to fix. */
export function nextSession({ kind = 'barbell', unit = 'lb', weight, jump, low, size = 'medium', min, max, sets, left = '' }) {
  const { plates } = KINDS[kind];
  const load = parseNumber(weight);
  const small = parseNumber(jump);
  const floor = parseNumber(low);
  const bottom = parseNumber(min);
  const top = parseNumber(max);
  const whole = (n) => Number.isInteger(n) && n >= 1 && n <= MAX_REPS;

  if (!(load > 0)) return { problem: 'Enter the weight you used last time.' };
  if (load > MAX_WEIGHT[unit]) return { problem: `That is more than ${MAX_WEIGHT[unit]} ${unit}. Check the weight.` };
  if (!(small >= 0.1 && small <= 100)) return { problem: plates ? 'Enter the smallest plate you have.' : 'Enter the smallest jump between weights.' };
  if (!(floor > 0)) return { problem: plates ? 'Enter what the empty bar weighs.' : 'Enter the lightest weight there is.' };
  if (load < floor) return { problem: plates ? `That is lighter than the ${w(floor)} ${unit} bar. Enter the total weight, bar included.` : `That is lighter than ${w(floor)} ${unit}, the lightest weight you entered.` };
  if (!whole(bottom) || !whole(top)) return { problem: `Enter your target reps as whole numbers from 1 to ${MAX_REPS}.` };
  if (bottom > top) return { problem: 'The lowest target reps should not be more than the highest.' };
  const done = sets.map(parseNumber);
  const zero = done.indexOf(0);
  if (zero >= 0) return { problem: `Set ${zero + 1} has no full reps, so this rule can&rsquo;t use it. If you couldn&rsquo;t get one rep, don&rsquo;t add weight next time.` };
  const bad = done.findIndex((n) => !whole(n));
  if (bad >= 0) return { problem: `Enter the reps for set ${bad + 1} as a whole number.` };

  const increment = plates
    ? barbellProfile(floor, [small])
    : { kind: 'step', step: small, minWeight: floor, maxWeight: null };
  const rule = ruleForEquipment(kind);
  const sizeClass = rule === 'stack_double_progression' ? size : null;
  const repRange = { min: bottom, max: top };
  const ask = (setsDone, at, last = null) => recommend({
    history: [{
      workoutId: 'last',
      performedAt: 0,
      gymId: null,
      sets: setsDone.map((r, i) => ({ weight: at, reps: r, rir: i === setsDone.length - 1 ? last : null, isWarmup: false, completedAt: 0 })),
    }],
    targetSets: setsDone.length,
    repRange,
    targetRir: last == null ? null : TARGET_LEFT,
    increment,
    rule,
    sizeClass,
    unit,
  });

  const next = ask(done, load, left === '' ? null : Number(left));
  const step = stackJump(load, increment, sizeClass);
  // The same rule, asked about a next session in which a set falls two under the range.
  const down = bottom > 2 ? ask(done.map(() => bottom - 2), next.weight).weight : null;
  return {
    unit, load, repRange, weight: next.weight, reps: next.reps, sets: next.targets.length, basis: next.basis,
    lowest: Math.min(...done),
    jump: rule === 'stack_double_progression' ? step : { ...step, affordable: true },
    down: down != null && down < next.weight ? down : null,
  };
}

/** One sentence: why that weight and those reps. */
export function reason(r) {
  const { unit, repRange: { min, max }, lowest } = r;
  const keep = `Keep the weight and aim for ${r.reps} in every set.`;
  if (r.basis === 'add_weight') {
    const restart = min === max ? `stay at ${reps(min)}` : `start again at ${reps(min)}`;
    if (!r.jump.affordable) return `You&rsquo;ve built up to ${reps(lowest)}, so take the ${Math.round(r.jump.proportion * 100)}% jump to ${w(r.weight)} ${unit} and ${restart}.`;
    return `Every set reached ${reps(max)}, so go up to ${w(r.weight)} ${unit} and ${restart}.`;
  }
  if (r.basis === 'extend_reps') return `Every set reached ${reps(max)}, but the next weight, ${w(r.jump.next)} ${unit}, is ${Math.round(r.jump.proportion * 100)}% heavier, so add a rep first.`;
  if (r.basis === 'back_off') return `Your lowest set was ${reps(lowest)}, more than one short of ${min}, so drop to ${w(r.weight)} ${unit} and build back up.`;
  if (r.basis === 'hold') return `Every set reached ${reps(max)}, but you had nothing left at the end, so repeat it and finish with a rep to spare.`;
  if (lowest >= min) return `Your lowest set was ${reps(lowest)}. ${keep}`;
  if (min > 2 && lowest < min - 1) return `Your lowest set was ${reps(lowest)}, but there is no lighter weight to drop to. ${keep}`;
  return `Your lowest set was ${reps(lowest)}, just under your range. ${keep}`;
}

/** What to do if the next session goes badly, or doesn't happen. */
export function missed(r) {
  const { unit, repRange: { min } } = r;
  const at = `${w(r.weight)} ${unit}`;
  let short = `Stay at ${at} until you get every rep.`;
  if (min > 2) {
    short = `One short of ${min} is fine: stay at ${at}. If any set falls to ${min - 2} or lower, `
      + (r.down != null ? `drop to ${w(r.down)} ${unit} the time after.` : `stay at ${at} and build up, because there is nothing lighter.`);
  }
  return { short, skip: `Do this same session when you&rsquo;re back: ${at} for ${reps(r.reps)}.` };
}

export function answerHtml(r) {
  if (r.problem) return `<p class="calc-answer">${r.problem}</p>`;
  const m = missed(r);
  return `<p class="near-label">Next session</p><p class="big"><strong>${w(r.weight)} ${r.unit} &times; ${r.reps}</strong> <span class="also">${r.reps === 1 ? 'rep' : 'reps'}, ${r.sets} ${r.sets === 1 ? 'set' : 'sets'}</span></p>`
    + `<p>${reason(r)}</p><p class="calc-note"><strong>If you miss reps:</strong> ${m.short}</p><p class="calc-note"><strong>If you skip it:</strong> ${m.skip} Away for weeks? <a href="#missed">Read this first</a>.</p>`;
}

export function labels(kind) {
  const { plates } = KINDS[kind];
  return {
    weight: plates ? 'Weight with bar' : kind === 'dumbbell' ? 'Each dumbbell' : 'Weight last time',
    jump: plates ? 'Smallest plate' : 'Smallest jump',
    low: plates ? 'Bar weight' : kind === 'dumbbell' ? 'Lightest dumbbell' : 'Lightest setting',
  };
}

if (typeof document !== 'undefined' && document.getElementById('po')) {
  const form = document.getElementById('po');
  const $ = (id) => document.getElementById(`po-${id}`);
  const box = weightBox(EXAMPLES);
  // Jumps and lightest weights are kept per equipment and unit: a 2.5 lb plate isn't a 1.1 kg one.
  const typed = {};
  const kind = () => $('kind').value;
  const unit = () => form.elements.unit.value;
  const slot = () => (typed[`${kind()} ${unit()}`] ??= {});
  const setBoxes = [...form.querySelectorAll('[data-set]')];
  const count = () => Number($('sets').value);

  const equipment = () => {
    const names = labels(kind());
    for (const id of ['weight', 'jump', 'low']) form.querySelector(`label[for=po-${id}]`).textContent = names[id];
    const usual = defaults(kind(), unit());
    $('jump').value = slot().jump ?? usual.jump;
    // A rack or stack starts at its first step unless somebody says otherwise.
    $('low').value = slot().low ?? (KINDS[kind()].plates || slot().jump == null ? usual.low : slot().jump);
    $('size').parentElement.hidden = ruleForEquipment(kind()) !== 'stack_double_progression';
  };
  const draw = () => {
    setBoxes.forEach((b, i) => { b.parentElement.hidden = i >= count(); });
    $('out').innerHTML = answerHtml(nextSession({
      kind: kind(), unit: unit(), weight: $('weight').value, jump: $('jump').value, low: $('low').value, size: $('size').value,
      min: $('min').value, max: $('max').value, sets: setBoxes.slice(0, count()).map((b) => b.value), left: $('left').value,
    }));
  };
  form.addEventListener('submit', (e) => { e.preventDefault(); document.activeElement?.blur(); });
  form.addEventListener('input', (e) => {
    const { id, name, value } = e.target;
    if (id === 'po-weight') box.type(value, unit());
    if (id === 'po-low') slot().low = value;
    if (id === 'po-jump') {
      slot().jump = value;
      if (!KINDS[kind()].plates && slot().low == null) $('low').value = value;
    }
    if (name === 'unit') $('weight').value = box.text(unit());
    if (name === 'unit' || id === 'po-kind') equipment();
    draw();
  });
  equipment();
  // A browser that restores the form on Back may have restored a typed weight.
  if ($('weight').value !== EXAMPLES.lb) box.type($('weight').value, unit());
  draw();
}
