// Steady Increment's own stall code, written by scripts/steady-increment-calculators.mjs. Do not edit.
import {                 bestE1rm } from './rm.js';

import { roundTo, workingSets } from './types.js';

const DEFAULTS = { threshold: 5, minImprovementPct: 0.005 };

const BACK_OFF_RATIO = 0.85;

function topWeight(session                 )                {
  let top                = null;
  for (const set of workingSets(session.sets)) {
    if (set.weight != null && (top == null || set.weight > top)) top = set.weight;
  }
  return top;
}

export function detectStall(
  history                            ,
  options               = {},
)              {
  const threshold = options.threshold ?? DEFAULTS.threshold;
  const minImprovement = options.minImprovementPct ?? DEFAULTS.minImprovementPct;
  const formula = options.formula ?? 'epley';

  const sessions = history.filter((s) => workingSets(s.sets).length > 0);

  const empty              = {
    isStalled: false,
    sessionsSinceBest: 0,
    bestE1rm: 0,
    currentE1rm: 0,
    bestWeight: null,
    backOffSessions: 0,
    lastWasBackOff: false,
    remedy: null,
    message: '',
  };
  if (sessions.length === 0) return empty;

  const scores = sessions.map((s) => bestE1rm(s.sets, formula));
  const weights = sessions.map(topWeight);
  const currentE1rm = scores[0] ?? 0;

  const chronological = [...scores].reverse();
  const chronologicalWeights = [...weights].reverse();
  let best = -Infinity;
  let lastBestIndex = 0;
  for (let i = 0; i < chronological.length; i++) {
    const v = chronological[i] ?? 0;
    if (v > (best === -Infinity ? -Infinity : best * (1 + minImprovement))) {
      best = v;
      lastBestIndex = i;
    }
  }
  if (best === -Infinity) best = 0;

  const bestWeight = chronologicalWeights[lastBestIndex] ?? null;
  const backOffFloor = bestWeight != null ? bestWeight * BACK_OFF_RATIO : null;
  const isBackOff = (i        )          => {
    if (backOffFloor == null) return false;
    const w = chronologicalWeights[i];
    return w != null && w < backOffFloor;
  };

  let sessionsSinceBest = 0;
  let priorRuns = 0;
  let inRun = false;
  for (let i = lastBestIndex + 1; i < chronological.length; i++) {
    if (isBackOff(i)) {
      if (!inRun) {
        priorRuns++;
        inRun = true;
      }
      continue;
    }
    inRun = false;
    sessionsSinceBest++;
  }

  let backOffSessions = 0;
  for (let i = chronological.length - 1; i > lastBestIndex; i--) {
    if (!isBackOff(i)) break;
    backOffSessions++;
  }
  const lastWasBackOff = backOffSessions > 0;

  const priorStalls =
    options.priorStalls ?? Math.max(0, lastWasBackOff ? priorRuns - 1 : priorRuns);

  const partial              = {
    ...empty,
    sessionsSinceBest,
    bestE1rm: roundTo(best, 2),
    currentE1rm: roundTo(currentE1rm, 2),
    bestWeight,
    backOffSessions,
    lastWasBackOff,
  };

  if (sessions.length <= threshold) return partial;

  const isStalled = sessionsSinceBest >= threshold;
  if (!isStalled) return partial;

  const remedy              =
    priorStalls === 0 ? 'deload' : priorStalls === 1 ? 'change_rep_range' : 'swap_exercise';

  return { ...partial, isStalled: true, remedy, message: messageFor(remedy, sessionsSinceBest) };
}

function messageFor(remedy             , sessions        )         {
  const lead = `No new best in ${sessions} sessions.`;
  switch (remedy) {
    case 'deload':
      return `${lead} This lift has stopped moving.`;
    case 'change_rep_range':
      return (
        `${lead} Backing off did not move it. Starting next session, shift the ` +
        `rep range - if you have been in 8-10, try 5-7 or 12-15.`
      );
    case 'swap_exercise':
      return (
        `${lead} This movement has stopped paying. Starting next session, swap ` +
        `it for a close variation and keep the muscle, not the exercise.`
      );
  }
}
