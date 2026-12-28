// Steady Increment's own startingWeight code, written by scripts/steady-increment-calculators.mjs. Do not edit.
import {                        nextWeightDown, nextWeightUp, snapWeight } from './increments.js';

import {                           roundTo } from './types.js';

export const STARTING_LOADS_LB

  = {
  machine: { large: 90, medium: 50, small: 20, stability: 10 },
  cable: { large: 40, medium: 30, small: 15, stability: 10 },
  dumbbell: { large: 20, medium: 15, small: 10, stability: 5 },
  kettlebell: { large: 26, medium: 18, small: 13, stability: 9 },

  barbell: { large: 0, medium: 0, small: 0, stability: 0 },
};

const LB_PER_KG = 2.20462;

export function startingFamily(
  equipment                           ,
)                                        {
  if (!equipment) return null;
  const e = equipment.toLowerCase();

  if (e.includes('smith')) return 'barbell';
  if (e.includes('barbell') || e.includes('ez') || e.includes('e-z')) return 'barbell';
  if (e.includes('dumbbell')) return 'dumbbell';
  if (e.includes('kettlebell')) return 'kettlebell';
  if (e.includes('cable')) return 'cable';
  if (e.includes('machine')) return 'machine';
  return null;
}

export function startingWeight(input                     )                {
  const family = startingFamily(input.equipment);
  if (family == null) return null;
  if (input.sizeClass === 'cardio') return null;
  const size                  = input.sizeClass ?? 'medium';
  const lb = STARTING_LOADS_LB[family][size];
  const target = input.unit === 'kg' ? lb / LB_PER_KG : lb;
  const snapped = snapWeight(target, input.increment, 'down');
  const floor = input.increment.minWeight;
  const weight = Math.max(snapped, floor);

  return weight > 0 ? roundTo(weight, 3) : null;
}

export function startingRationale(weight        , reps        )         {
  return (
    `First time on this one, so start light: ${trim(weight)} for ${reps}. ` +
    'Each next set adjusts from how the last one went, and from next session the app takes over.'
  );
}

export const FINDING_MAX_JUMP = 0.25;

export const FINDING_ASSUMED_RIR = 3;

export function findingSetAdjustment(input                 )                   {
  const { weight, reps, repRange, increment } = input;
  const rir = input.rir ?? null;
  const hold                   = { weight, change: 'hold', text: null };
  if (!(weight > 0) || !(reps > 0)) return hold;

  if (reps < repRange.min) {
    const e1rm = weight * (1 + reps / 30);
    const target = e1rm / (1 + repRange.max / 30);
    let next = snapWeight(target, increment, 'down');
    if (!(next < weight)) next = nextWeightDown(weight, increment) ?? weight;
    if (!(next < weight)) return hold;
    return { weight: next, change: 'down', text: `Heavy for a first go — next set ${trim(next)}.` };
  }

  const hard = rir != null && rir < 2;
  if (reps < repRange.max || hard) return hold;

  const toFailure = reps + (rir ?? FINDING_ASSUMED_RIR);
  const e1rm = weight * (1 + toFailure / 30);

  const target = e1rm / (1 + (repRange.max + 1) / 30);
  const ceiling = weight * (1 + FINDING_MAX_JUMP);
  let next = snapWeight(Math.min(target, ceiling), increment, 'down');
  if (!(next > weight)) {
    const step = nextWeightUp(weight, increment);
    next = step != null && step <= ceiling + 1e-9 ? step : weight;
  }
  if (!(next > weight)) return hold;
  return { weight: next, change: 'up', text: `Light enough — next set ${trim(next)}.` };
}

function trim(value        )         {
  return Number.isInteger(value) ? String(value) : String(roundTo(value, 2));
}
