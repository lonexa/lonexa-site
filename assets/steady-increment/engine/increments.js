// Steady Increment's own increments code, written by scripts/steady-increment-calculators.mjs. Do not edit.
import {            roundTo } from './types.js';

const EPS = 1e-9;

export function barbellProfile(
  barWeight        ,
  plates                   ,
  maxWeight                ,
)                   {
  const usable = plates.filter((p) => p > 0);
  const minPlate = usable.length ? Math.min(...usable) : 2.5;
  return {
    kind: 'step',
    step: roundTo(minPlate * 2, 3),
    minWeight: barWeight,
    maxWeight: maxWeight ?? null,
  };
}

export function ladderProfile(weights                   )                   {
  const sorted = [...new Set(weights.filter((w) => w > 0))].sort((a, b) => a - b);
  return {
    kind: 'ladder',
    step: sorted.length > 1 ? roundTo(sorted[1]  - sorted[0] , 3) : 0,
    minWeight: sorted[0] ?? 0,
    maxWeight: sorted[sorted.length - 1] ?? null,
    ladder: sorted,
  };
}

export function defaultIncrementFor(
  equipment        ,
  unit       = 'lb',
)                   {
  const lb = unit === 'lb';
  const e = equipment.toLowerCase();

  if (e.includes('smith')) {
    return lb
      ? barbellProfile(25, [2.5, 5, 10, 25, 35, 45])
      : barbellProfile(11, [1.25, 2.5, 5, 10, 15, 20]);
  }
  if (e.includes('barbell') || e.includes('e-z') || e.includes('ez')) {
    return lb
      ? barbellProfile(45, [2.5, 5, 10, 25, 35, 45])
      : barbellProfile(20, [1.25, 2.5, 5, 10, 15, 20]);
  }
  if (e.includes('dumbbell')) {
    return { kind: 'step', step: lb ? 5 : 2, minWeight: lb ? 5 : 2, maxWeight: null };
  }
  if (e.includes('kettlebell')) {
    return lb
      ? ladderProfile([9, 13, 18, 26, 35, 44, 53, 62, 70, 79, 88])
      : ladderProfile([4, 6, 8, 12, 16, 20, 24, 28, 32, 36, 40]);
  }
  if (e.includes('cable') || e.includes('machine')) {

    return { kind: 'step', step: lb ? 10 : 5, minWeight: lb ? 10 : 5, maxWeight: null };
  }
  if (e.includes('band')) {
    return { kind: 'step', step: 1, minWeight: 0, maxWeight: null };
  }

  return { kind: 'step', step: lb ? 2.5 : 1, minWeight: 0, maxWeight: null };
}

export function availableWeights(
  profile                  ,
  limit = 200,
)           {
  if (profile.kind === 'ladder' && profile.ladder?.length) {
    return [...profile.ladder].slice(0, limit);
  }
  if (!(profile.step > 0)) return [];
  const out           = [];
  const max = profile.maxWeight ?? profile.minWeight + profile.step * (limit - 1);
  for (let i = 0; i < limit; i++) {
    const w = roundTo(profile.minWeight + i * profile.step, 3);
    if (w > max + EPS) break;
    out.push(w);
  }
  return out;
}

export function snapWeight(
  target        ,
  profile                  ,
  direction                = 'nearest',
)         {
  if (!Number.isFinite(target)) return profile.minWeight;

  if (profile.kind === 'ladder' && profile.ladder?.length) {
    return snapToLadder(target, profile.ladder, direction);
  }

  if (!(profile.step > 0)) return roundTo(target, 3);

  const { step, minWeight } = profile;
  const k = (target - minWeight) / step;
  let n        ;
  if (direction === 'up') n = Math.ceil(k - EPS);
  else if (direction === 'down') n = Math.floor(k + EPS);
  else n = Math.round(k);

  let out = minWeight + Math.max(0, n) * step;
  if (profile.maxWeight != null && out > profile.maxWeight) {

    const maxN = Math.floor((profile.maxWeight - minWeight) / step + EPS);
    out = minWeight + Math.max(0, maxN) * step;
  }
  return roundTo(out, 3);
}

function snapToLadder(
  target        ,
  ladder                   ,
  direction               ,
)         {
  const sorted = [...ladder].sort((a, b) => a - b);
  if (!sorted.length) return roundTo(target, 3);

  if (direction === 'up') {
    return sorted.find((w) => w >= target - EPS) ?? sorted[sorted.length - 1] ;
  }
  if (direction === 'down') {
    for (let i = sorted.length - 1; i >= 0; i--) {
      if (sorted[i]  <= target + EPS) return sorted[i] ;
    }
    return sorted[0] ;
  }
  let best = sorted[0] ;
  let bestDist = Math.abs(best - target);
  for (const w of sorted) {
    const d = Math.abs(w - target);

    if (d < bestDist) {
      best = w;
      bestDist = d;
    }
  }
  return best;
}

export function nextWeightUp(
  current        ,
  profile                  ,
)                {
  if (profile.kind === 'ladder' && profile.ladder?.length) {
    const sorted = [...profile.ladder].sort((a, b) => a - b);
    return sorted.find((w) => w > current + EPS) ?? null;
  }

  const snapped = snapWeight(current, profile, 'up');
  const candidate =
    snapped > current + EPS
      ? snapped
      : snapWeight(current + (profile.step || 1), profile, 'up');

  if (!(candidate > current + EPS)) return null;
  if (profile.maxWeight != null && candidate > profile.maxWeight + EPS) return null;
  return candidate;
}

export function nextWeightDown(
  current        ,
  profile                  ,
)                {
  if (profile.kind === 'ladder' && profile.ladder?.length) {
    const sorted = [...profile.ladder].sort((a, b) => a - b);
    for (let i = sorted.length - 1; i >= 0; i--) {
      if (sorted[i]  < current - EPS) return sorted[i] ;
    }
    return null;
  }

  const snapped = snapWeight(current, profile, 'down');
  const candidate =
    snapped < current - EPS
      ? snapped
      : snapWeight(current - (profile.step || 1), profile, 'down');

  return candidate < current - EPS ? candidate : null;
}
