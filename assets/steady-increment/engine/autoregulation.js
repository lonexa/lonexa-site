// Steady Increment's own autoregulation code, written by scripts/steady-increment-calculators.mjs. Do not edit.
import {                 clamp, roundTo, workingSets } from './types.js';

const NEUTRAL                 = {
  modifier: 1,
  observedRir: null,
  targetRir: null,
  reason: null,
};

const RIR_TOLERANCE = 1;

const PERCENT_PER_REP = 0.03;
const MAX_ADJUSTMENT = 0.08;

export function autoRegulate(
  recentSets                      ,
  targetRir               ,
)                 {
  if (targetRir == null) return NEUTRAL;

  const rated = workingSets(recentSets).filter((s) => s.rir != null);

  if (rated.length < 3) return { ...NEUTRAL, targetRir };

  const observed = roundTo(
    rated.reduce((sum, s) => sum + (s.rir ?? 0), 0) / rated.length,
    2,
  );
  const error = observed - targetRir;

  if (Math.abs(error) <= RIR_TOLERANCE) {
    return { modifier: 1, observedRir: observed, targetRir, reason: null };
  }

  const raw = 1 + error * PERCENT_PER_REP;
  const modifier = roundTo(clamp(raw, 1 - MAX_ADJUSTMENT, 1 + MAX_ADJUSTMENT), 4);

  return {
    modifier,
    observedRir: observed,
    targetRir,
    reason:
      error > 0
        ? `You have been leaving about ${observed.toFixed(1)} reps in reserve against a target of ${targetRir}. Going slightly heavier.`
        : `You have been closer to failure than the ${targetRir} reps in reserve this calls for. Easing the weight back.`,
  };
}
