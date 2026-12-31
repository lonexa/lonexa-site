// Steady Increment's own warmup code, written by scripts/steady-increment-calculators.mjs. Do not edit.
import {                        snapWeight } from './increments.js';
import { roundTo } from './types.js';

const RAMPS                                                      = {
  0: [],
  1: [{ percent: 0.6, reps: 5 }],
  2: [
    { percent: 0.5, reps: 5 },
    { percent: 0.75, reps: 3 },
  ],
  3: [
    { percent: 0.4, reps: 8 },
    { percent: 0.6, reps: 5 },
    { percent: 0.8, reps: 3 },
  ],
  4: [
    { percent: 0.4, reps: 8 },
    { percent: 0.55, reps: 5 },
    { percent: 0.7, reps: 3 },
    { percent: 0.85, reps: 2 },
  ],
  5: [
    { percent: 0.35, reps: 8 },
    { percent: 0.5, reps: 5 },
    { percent: 0.65, reps: 4 },
    { percent: 0.8, reps: 2 },
    { percent: 0.9, reps: 1 },
  ],
};

function defaultCount(workingWeight        , minWeight        )         {
  const floor = Math.max(minWeight, 1);
  const ratio = workingWeight / floor;
  if (ratio < 1.35) return 1;
  if (ratio < 2) return 2;
  if (ratio < 3) return 3;
  if (ratio < 4.5) return 4;
  return 5;
}

export function generateWarmup(options               )              {
  const { workingWeight, increment, includeBar = true } = options;

  if (workingWeight == null || !(workingWeight > 0)) return [];

  const requested =
    options.count ?? defaultCount(workingWeight, increment.minWeight || increment.step);
  const count = Math.max(0, Math.min(6, Math.round(requested)));
  if (count === 0) return [];

  const ramp = RAMPS[Math.min(count, 5)] ?? RAMPS[3] ;

  const out              = [];
  const barWeight = increment.minWeight;

  if (includeBar && barWeight > 0 && workingWeight > barWeight * 1.5) {
    out.push({
      weight: barWeight,
      reps: 10,
      percent: roundTo(barWeight / workingWeight, 3),
      isBarOnly: true,
    });
  }

  let previous = barWeight;
  for (const rung of ramp) {
    const snapped = snapWeight(workingWeight * rung.percent, increment, 'nearest');

    if (snapped <= previous) continue;
    if (snapped >= workingWeight) break;

    out.push({
      weight: snapped,
      reps: rung.reps,
      percent: roundTo(snapped / workingWeight, 3),
      isBarOnly: false,
    });
    previous = snapped;
  }

  return out;
}
