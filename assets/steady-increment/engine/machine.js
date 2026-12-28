// Steady Increment's own machine code, written by scripts/steady-increment-calculators.mjs. Do not edit.
import {                        nextWeightDown, nextWeightUp } from './increments.js';
import {                roundTo } from './types.js';

export const MAX_PROPORTIONAL_JUMP = 0.1;

export const REP_EXTENSION_CEILING = 4;

const JUMP_CEILINGS                            = {
  large: 0.12,
  medium: 0.1,
  small: 0.06,
  stability: 0.05,

  cardio: 0.1,
};

export function jumpCeilingFor(sizeClass                              )         {
  return sizeClass ? (JUMP_CEILINGS[sizeClass] ?? MAX_PROPORTIONAL_JUMP) : MAX_PROPORTIONAL_JUMP;
}

const REP_EXTENSIONS                            = {
  large: 2,
  medium: 4,
  small: 6,
  stability: 8,
  cardio: 4,
};

export function repExtensionFor(sizeClass                              )         {
  return sizeClass ? (REP_EXTENSIONS[sizeClass] ?? REP_EXTENSION_CEILING) : REP_EXTENSION_CEILING;
}

export function stackJump(
  current        ,
  increment                  ,
  sizeClass                   ,
)            {
  if (current <= 0) return { next: null, proportion: 0, affordable: true };

  const next = nextWeightUp(current, increment);
  if (next == null || next <= current) {
    return { next: null, proportion: 0, affordable: false };
  }

  const proportion = roundTo((next - current) / current, 4);
  return { next, proportion, affordable: proportion <= jumpCeilingFor(sizeClass) };
}

export function decideOnStack(input

 )                {
  const { currentWeight, lowestReps, repRange, increment, sizeClass = null, singleLimb = false } = input;
  const extendedCeiling = repRange.max + repExtensionFor(sizeClass);

  if (lowestReps < repRange.max) {
    return {
      action: 'add_reps',
      weight: currentWeight,
      reps: lowestReps + 1,
      rationale: `Last session your lowest set was ${lowestReps} reps. Same weight, go for ${lowestReps + 1} reps.`,
    };
  }

  const jump = stackJump(currentWeight, increment, sizeClass);

  if (jump.next == null) {
    return {
      action: 'extend_reps',
      weight: currentWeight,
      reps: lowestReps + 1,
      rationale: singleLimb
        ? `Top of the stack, even one side at a time. Go for ${lowestReps + 1} reps a side.`
        : `Top of the stack — there is no heavier pin. Go for ${lowestReps + 1} reps, or run it one arm (or one leg) at a time to double the load.`,
    };
  }

  if (jump.affordable) {
    return {
      action: 'add_weight',
      weight: jump.next,
      reps: repRange.min,
      rationale: `Last session every set hit ${repRange.max} reps. Move up to ${trim(jump.next)} and start again at ${repRange.min} reps.`,
    };
  }

  if (lowestReps >= extendedCeiling) {
    return {
      action: 'add_weight',
      weight: jump.next,
      reps: repRange.min,
      rationale: `The next pin up is ${trim(jump.next)} — a ${Math.round(jump.proportion * 100)}% jump, and the smallest this stack makes. Take it, and drop to ${repRange.min} reps to absorb it.`,
    };
  }

  return {
    action: 'extend_reps',
    weight: currentWeight,
    reps: lowestReps + 1,
    rationale: `The next pin up is ${Math.round(jump.proportion * 100)}% heavier — too big a step. Stay at ${trim(currentWeight)} and go for ${lowestReps + 1} reps instead.`,
  };
}

export function stackDeload(
  currentWeight        ,
  increment                  ,
  pins = 2,
)         {
  let weight = currentWeight;
  for (let i = 0; i < pins; i++) {
    const down = nextWeightDown(weight, increment);

    if (down == null || down >= weight) break;
    weight = down;
  }
  return weight;
}

export const STACK_LOADED_EQUIPMENT = ['machine', 'cable', 'smith machine']         ;

export function ruleForEquipment(
  equipment                           ,
)                                                    {
  return equipment != null &&
    (STACK_LOADED_EQUIPMENT                     ).includes(equipment)
    ? 'stack_double_progression'
    : 'double_progression';
}

function trim(value        )         {
  return Number.isInteger(value) ? String(value) : value.toFixed(1);
}
