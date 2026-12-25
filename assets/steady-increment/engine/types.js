// Steady Increment's own types code, written by scripts/steady-increment-calculators.mjs. Do not edit.
export function workingSets(sets                      )              {
  return sets.filter(
    (s) => !s.isWarmup && s.reps != null && s.reps > 0,
  );
}

export function roundTo(value        , decimals = 2)         {
  if (!Number.isFinite(value)) return 0;
  const f = 10 ** decimals;
  return Math.round((value + Number.EPSILON * Math.sign(value)) * f) / f;
}

export function clamp(v        , lo        , hi        )         {
  return v < lo ? lo : v > hi ? hi : v;
}
