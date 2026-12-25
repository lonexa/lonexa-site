// Steady Increment's own plates code, written by scripts/steady-increment-calculators.mjs. Do not edit.
import { roundTo } from './types.js';

export const DEFAULT_PLATES_LB = [45, 35, 25, 10, 5, 2.5];
export const DEFAULT_PLATES_KG = [25, 20, 15, 10, 5, 2.5, 1.25];

export const DEFAULT_BAR_LB = 45;
export const DEFAULT_BAR_KG = 20;

const ASSUMED_PAIRS = 8;

export function defaultInventory(unit              = 'lb')                 {
  const denominations = unit === 'lb' ? DEFAULT_PLATES_LB : DEFAULT_PLATES_KG;
  return {
    barWeight: unit === 'lb' ? DEFAULT_BAR_LB : DEFAULT_BAR_KG,
    pairs: denominations.map((weight) => ({ weight, count: ASSUMED_PAIRS })),
  };
}

const EPS = 1e-6;

const SCALE = 100;

function gcd(a        , b        )         {
  return b === 0 ? a : gcd(b, a % b);
}

export function calculatePlates(target        , inventory                )            {
  const barWeight = inventory.barWeight;

  if (!Number.isFinite(target) || target <= barWeight + EPS) {
    return {
      perSide: [],
      achieved: barWeight,
      shortfall: roundTo(Math.max(0, target - barWeight), 3),
      barWeight,
      belowBar: target < barWeight - EPS,
    };
  }

  const perSideTarget = (target - barWeight) / 2;

  const denominations = [...inventory.pairs]
    .filter((p) => p.weight > 0 && p.count > 0)
    .sort((a, b) => b.weight - a.weight);

  if (denominations.length === 0) {
    return {
      perSide: [],
      achieved: barWeight,
      shortfall: roundTo(target - barWeight, 3),
      barWeight,
      belowBar: false,
    };
  }

  const scaled = denominations.map((d) => Math.round(d.weight * SCALE));
  const unit = scaled.reduce((a, b) => gcd(a, b));
  const units = scaled.map((s) => s / unit);
  const cap = Math.floor((perSideTarget * SCALE + EPS * SCALE) / unit);

  if (cap <= 0) {
    return {
      perSide: [],
      achieved: barWeight,
      shortfall: roundTo(target - barWeight, 3),
      barWeight,
      belowBar: false,
    };
  }

  const n = denominations.length;

  const minPlates               = [];
  for (let i = 0; i <= n; i++) minPlates.push(new Int32Array(cap + 1).fill(-1));
  minPlates[n] [0] = 0;

  for (let i = n - 1; i >= 0; i--) {
    const u = units[i] ;
    const maxCount = denominations[i] .count;
    const current = minPlates[i] ;
    const next = minPlates[i + 1] ;
    for (let j = 0; j <= cap; j++) {
      let best = -1;
      for (let k = 0; k <= maxCount; k++) {
        const used = k * u;
        if (used > j) break;
        const rest = next[j - used] ;
        if (rest < 0) continue;
        const total = rest + k;
        if (best < 0 || total < best) best = total;
      }
      current[j] = best;
    }
  }

  let bestUnits = 0;
  for (let j = cap; j >= 0; j--) {
    if (minPlates[0] [j]  >= 0) {
      bestUnits = j;
      break;
    }
  }

  const perSide                                      = [];
  let remaining = bestUnits;
  for (let i = 0; i < n; i++) {
    const u = units[i] ;
    const maxCount = denominations[i] .count;
    const target_ = minPlates[i] [remaining] ;
    let chosen = 0;
    for (let k = maxCount; k >= 0; k--) {
      const used = k * u;
      if (used > remaining) continue;
      const rest = minPlates[i + 1] [remaining - used] ;
      if (rest >= 0 && rest + k === target_) {
        chosen = k;
        break;
      }
    }
    if (chosen > 0) {
      perSide.push({ weight: denominations[i] .weight, count: chosen });
      remaining -= chosen * u;
    }
  }

  const achieved = roundTo(barWeight + ((bestUnits * unit) / SCALE) * 2, 3);

  return {
    perSide,
    achieved,
    shortfall: roundTo(target - achieved, 3),
    barWeight,
    belowBar: false,
  };
}

export function formatPlateLoad(load           )         {
  if (load.perSide.length === 0) return 'bar only';
  return load.perSide
    .flatMap((p) => Array.from({ length: p.count }, () => trimNumber(p.weight)))
    .join(' / ');
}

function trimNumber(n        )         {
  return Number.isInteger(n) ? String(n) : String(roundTo(n, 2));
}

export function inventoryFrom(
  barWeight        ,
  plates                   ,
  counts                         ,
)                 {
  return {
    barWeight,
    pairs: [...new Set(plates.filter((p) => p > 0))]
      .sort((a, b) => b - a)
      .map((weight) => ({ weight, count: counts?.[weight] ?? ASSUMED_PAIRS })),
  };
}
