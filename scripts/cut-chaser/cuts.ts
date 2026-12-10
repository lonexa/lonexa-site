import type { Cut } from './standards.ts';

/**
 * Where a time stands against a ladder of cuts.
 *
 * A cut is made when the time is equal to or faster than it: 29.19 on a
 * 29.19 cut is made, 29.20 is not. Faster is smaller.
 */
export interface Standing {
  /** The fastest cut the time makes, or null if it makes none. */
  made: Cut | null;
  /** The slowest cut the time does not yet make: the next one to chase. */
  next: Cut | null;
  /** Hundredths still to drop to make `next`; null if there is no next cut. */
  gapCs: number | null;
  /** Every cut, slowest first, each marked made or not. */
  ladder: { cut: Cut; made: boolean; gapCs: number }[];
}

/** Slowest first; on a tie, the national level before a custom name, so the ladder is stable. */
export function sortLadder(cuts: readonly Cut[]): Cut[] {
  return [...cuts].sort((a, b) => b.cs - a.cs || (a.kind === b.kind ? a.name.localeCompare(b.name) : a.kind === 'national' ? -1 : 1));
}

export function standing(timeCs: number | null, cuts: readonly Cut[]): Standing {
  const ladder = sortLadder(cuts).map((cut) => ({
    cut,
    made: timeCs !== null && timeCs <= cut.cs,
    gapCs: timeCs === null ? 0 : timeCs - cut.cs,
  }));
  if (timeCs === null) {
    const first = ladder[0]?.cut ?? null;
    return { made: null, next: first, gapCs: null, ladder };
  }
  let made: Cut | null = null;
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
export function progressToNext(timeCs: number, s: Standing): number | null {
  if (!s.next) return null;
  const from = s.made?.cs ?? Math.max(timeCs, s.next.cs + 1);
  const span = from - s.next.cs;
  if (span <= 0) return 0;
  const p = (from - timeCs) / span;
  return Math.min(1, Math.max(0, p));
}
