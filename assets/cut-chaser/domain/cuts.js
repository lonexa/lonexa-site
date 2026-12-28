// The app's src/domain/cuts.ts with type annotations stripped by
// scripts/cut-chaser-cut-card.mjs. Do not edit.


/**
 * Where a time stands against a ladder of cuts.
 *
 * A cut is made when the time is equal to or faster than it: 29.19 on a
 * 29.19 cut is made, 29.20 is not. Faster is smaller.
 */











/** Slowest first; on a tie, the national level before a custom name, so the ladder is stable. */
export function sortLadder(cuts                )        {
  return [...cuts].sort((a, b) => b.cs - a.cs || (a.kind === b.kind ? a.name.localeCompare(b.name) : a.kind === 'national' ? -1 : 1));
}

export function standing(timeCs               , cuts                )           {
  const ladder = sortLadder(cuts).map((cut) => ({
    cut,
    made: timeCs !== null && timeCs <= cut.cs,
    gapCs: timeCs === null ? 0 : timeCs - cut.cs,
  }));
  if (timeCs === null) {
    const first = ladder[0]?.cut ?? null;
    return { made: null, next: first, gapCs: null, ladder };
  }
  let made             = null;
  for (const step of ladder) if (step.made) made = step.cut;
  const nextStep = ladder.find((s) => !s.made) ?? null;
  return {
    made,
    next: nextStep?.cut ?? null,
    gapCs: nextStep ? nextStep.gapCs : null,
    ladder,
  };
}

/** The percentage of the way from one cut to the next, for a bar: 0 at the made cut (or the slowest), 1 at the next. */
export function progressToNext(timeCs        , s          )                {
  if (!s.next) return null;
  const from = s.made?.cs ?? Math.max(timeCs, s.next.cs + 1);
  const span = from - s.next.cs;
  if (span <= 0) return 0;
  const p = (from - timeCs) / span;
  return Math.min(1, Math.max(0, p));
}
