// Steady Increment's own rm code, written by scripts/steady-increment-calculators.mjs. Do not edit.
import {                 roundTo, workingSets } from './types.js';

export const EPLEY_DIVISOR = 30;

const BRZYCKI_MAX_REPS = 36;

export function e1rm(
  weight        ,
  reps        ,
  formula            = 'epley',
)         {
  if (!(weight > 0) || !(reps > 0)) return 0;
  if (formula === 'brzycki') {
    if (reps > BRZYCKI_MAX_REPS) return 0;
    return (weight * 36) / (37 - reps);
  }
  return weight * (1 + reps / EPLEY_DIVISOR);
}

export function rmAtReps(
  oneRm        ,
  targetReps        ,
  formula            = 'epley',
)         {
  if (!(oneRm > 0) || !(targetReps > 0)) return 0;
  if (formula === 'brzycki') {
    if (targetReps > BRZYCKI_MAX_REPS) return 0;
    return (oneRm * (37 - targetReps)) / 36;
  }
  return oneRm / (1 + targetReps / EPLEY_DIVISOR);
}

export function rmAt(
  weight        ,
  reps        ,
  targetReps        ,
  formula            = 'epley',
)         {
  return rmAtReps(e1rm(weight, reps, formula), targetReps, formula);
}

export function repsToFailure(reps        , rir                           )         {
  return reps + (rir ?? 0);
}

export function e1rmFromSet(
  set           ,
  formula            = 'epley',
  useRir = true,
)         {
  if (set.totalE1rm != null) return set.totalE1rm;
  if (set.weight == null || set.reps == null) return 0;
  const reps = useRir ? repsToFailure(set.reps, set.rir) : set.reps;
  return e1rm(set.weight, reps, formula);
}

export function isBodyweightSet(set           )          {
  return set.totalE1rm != null && set.limbFactor == null;
}

export function bestE1rm(
  sets                      ,
  formula            = 'epley',
  useRir = true,
)         {
  let best = 0;
  for (const s of workingSets(sets)) {
    const v = e1rmFromSet(s, formula, useRir);
    if (v > best) best = v;
  }
  return best;
}

export function sessionVolume(sets                      )         {
  let total = 0;
  for (const s of workingSets(sets)) {
    if (s.weight != null && s.reps != null) total += s.weight * s.reps;
  }
  return roundTo(total, 2);
}

export function bodyweightOneRepMax(options

 )                {
  const { addedWeight, reps, rir = null, bodyweightLb, factor = 1 } = options;
  if (!(reps > 0) || !(bodyweightLb > 0)) return null;

  const carried = bodyweightLb * factor;
  const total = carried + addedWeight;

  if (!(total > 0)) return null;

  return e1rm(total, repsToFailure(reps, rir)) - carried;
}

export function bestBodyweightOneRepMax(
  sets                                                                                                  ,
  bodyweightLb        ,
  factor = 1,
)                {
  let best                = null;
  for (const set of sets) {
    if (set.isWarmup || set.reps == null) continue;
    const value = bodyweightOneRepMax({

      addedWeight: set.weight ?? 0,
      reps: set.reps,
      rir: set.rir,
      bodyweightLb,
      factor,
    });
    if (value != null && (best == null || value > best)) best = value;
  }
  return best;
}
