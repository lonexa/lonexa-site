// Steady Increment's own progression code, written by scripts/steady-increment-calculators.mjs. Do not edit.
import {                        nextWeightDown, nextWeightUp, snapWeight } from './increments.js';
import {                 decideOnStack, stackDeload } from './machine.js';

import {                      autoRegulate } from './autoregulation.js';
import {                 bestE1rm, e1rmFromSet } from './rm.js';
import {                   detectStall } from './stall.js';
import { startingRationale, startingWeight } from './startingWeight.js';
import {

  clamp,
  roundTo,
  workingSets,
} from './types.js';

const DEFAULT_RULE                  = 'double_progression';

const DELOAD_FACTOR = 0.6;

const DELOAD_FLOOR = 0.55;

const RE_APPROACH_FRACTION = 1 / 3;

export function recommend(input                  )                    {
  const modeOf = (set           ) => set.limbFactor ?? null;
  const last = input.history.find((s) => workingSets(s.sets).length > 0);
  const lastWorking = last ? workingSets(last.sets) : [];
  const mode = lastWorking.length ? modeOf(lastWorking[lastWorking.length - 1] ) : null;

  const history = input.history.map((session) => ({
    ...session,
    sets: session.sets.filter((set) => set.isWarmup || modeOf(set) === mode),
  }));
  const result = recommendWithinMode({ ...input, history }, mode != null);
  if (mode == null) return { ...result, limbFactor: null };
  return {
    ...result,
    limbFactor: mode,
    rationale: `One side at a time, as last session - these numbers are per side. ${result.rationale}`,
  };
}

function recommendWithinMode(input                  , singleLimb         )                 {
  const {
    history,
    targetSets,
    repRange,
    increment,
    targetRir = null,
    rule = DEFAULT_RULE,
    readinessModifier = 1,
    formula = 'epley',
    linearStep = null,
    priorStalls = 0,
    sizeClass = null,
    mesocycle = null,
    autoRegulateFromRir = true,
    equipment = null,
    unit = 'lb',
  } = input;

  const sessions = history.filter((s) => workingSets(s.sets).length > 0);
  const last = sessions[0];

  if (!last) {

    const start = singleLimb
      ? null
      : startingWeight({ equipment, sizeClass, increment, unit });
    return noHistory(targetSets, repRange, start);
  }

  const lastSets = workingSets(last.sets);
  const topSet = heaviestSet(lastSets, formula);
  const lastWeight = topSet?.weight ?? null;
  const lastReps = topSet?.reps ?? repRange.min;

  const previous = {
    weight: lastWeight,
    reps: lastReps,
    e1rm: roundTo(bestE1rm(last.sets, formula), 2),
  };

  const stall = detectStall(sessions, { formula, priorStalls });

  if (stall.lastWasBackOff && stall.bestWeight != null && lastWeight != null) {
    const anchor = stall.bestWeight;
    if (lastWeight < anchor) {
      const step = (anchor - lastWeight) * RE_APPROACH_FRACTION;

      const target = Math.min(anchor, snapWeight(lastWeight + step, increment, 'up'));
      return {
        ...build(targetSets, target, repRange.max),
        basis: 're_approach',
        rationale:
          `Lighter session done. Back up to ${target} today, ` +
          `climbing to ${anchor}.`,
        previous,
        stall: stall.isStalled ? stall : null,
        readinessApplied: false,
      };
    }
  }

  const deloadAnchor = stall.bestWeight ?? lastWeight;
  if (stall.isStalled && stall.remedy === 'deload' && deloadAnchor != null) {

    const raw =
      rule === 'stack_double_progression'
        ? stackDeload(deloadAnchor, increment)
        : snapWeight(deloadAnchor * DELOAD_FACTOR, increment, 'down');
    const deloadWeight = Math.max(raw, snapWeight(deloadAnchor * DELOAD_FLOOR, increment, 'up'));
    return {
      ...build(targetSets, deloadWeight, repRange.max),
      basis: 'deload',
      rationale:
        `${stall.message} Today is lighter on purpose: ${deloadWeight} for ` +
        `${repRange.max}. Back to normal loading next session.`,
      previous,
      stall,
      readinessApplied: false,
    };
  }

  const decision = decide({
    rule,
    lastSets,
    lastWeight,
    lastReps,
    repRange,
    targetRir,
    increment,
    linearStep,
    sizeClass,
    singleLimb,
  });

  const regulation                 = autoRegulateFromRir
    ? autoRegulate(
        sessions.slice(0, 3).flatMap((s) => s.sets),
        targetRir,
      )
    : { modifier: 1, observedRir: null, targetRir, reason: null };

  const combinedModifier =
    readinessModifier * (mesocycle?.loadModifier ?? 1) * regulation.modifier;
  let finalWeight = decision.weight;
  let readinessApplied = false;
  if (finalWeight != null && combinedModifier !== 1) {

    const target = finalWeight * combinedModifier;
    const nearest = snapWeight(target, increment, 'nearest');
    const adjusted =
      combinedModifier < 1 && nearest >= finalWeight ? snapWeight(target, increment, 'down') : nearest;
    if (adjusted !== finalWeight) {
      finalWeight = adjusted;
      readinessApplied = true;
    }
  }

  let reps = decision.reps;
  const easedToday = readinessModifier < 1 && readinessApplied;
  if (easedToday && reps > lastReps && decision.weight === lastWeight) {
    reps = Math.max(repRange.min, lastReps);
  }

  return {
    ...build(targetSets, finalWeight, reps),
    basis: decision.basis,
    rationale: buildRationale(
      decision.rationale,
      readinessApplied,
      regulation,
      easedToday ? { from: decision.weight, to: finalWeight, reps, heldRep: reps !== decision.reps } : null,
    ),
    previous,
    stall: stall.isStalled ? stall : null,
    readinessApplied,
  };
}

function buildRationale(
  base        ,
  readinessApplied         ,
  regulation                ,

  eased                                                                                    = null,
)         {
  if (regulation.reason) return `${base} ${regulation.reason}`;
  if (eased && eased.from != null && eased.to != null) {
    const held = eased.heldRep ? ` and ${eased.reps} reps rather than chasing one more` : '';
    return `${base} Eased for today's check-in: ${eased.to} instead of ${eased.from}${held}.`;
  }
  if (readinessApplied) return `${base} Adjusted for today's check-in.`;
  return base;
}

function decide(a            )           {
  const {
    rule,
    lastSets,
    lastWeight,
    lastReps,
    repRange,
    targetRir,
    increment,
    linearStep,
    sizeClass,
    singleLimb,
  } = a;

  if (rule === 'none') {
    return {
      weight: lastWeight,
      reps: lastReps,
      basis: 'hold',
      rationale: 'Repeating last session.',
    };
  }

  if (rule === 'linear_reps') {
    const reps = Math.min(lastReps + 1, repRange.max);
    return reps > lastReps
      ? {
          weight: lastWeight,
          reps,
          basis: 'add_reps',
          rationale: 'Add a rep: ' + reps + ' at the same weight.',
        }
      : {
          weight: lastWeight,
          reps,
          basis: 'hold',
          rationale: 'Hold at ' + reps + ' reps.',
        };
  }

  if (rule === 'linear_weight' && lastWeight != null) {
    const step = linearStep ?? increment.step;
    const next = snapWeight(lastWeight + step, increment, 'up');
    return {
      weight: next,
      reps: repRange.min,
      basis: 'add_weight',
      rationale: 'Linear progression: ' + next + ' this session.',
    };
  }

  if (rule === 'stack_double_progression' && lastWeight != null && lastSets.length > 0) {
    const lowestReps = Math.min(...lastSets.map((s) => s.reps ?? 0));
    const rirOk =
      targetRir == null || lastSets.every((s) => s.rir == null || s.rir >= targetRir);

    if (lowestReps >= repRange.min && rirOk) {
      const decision = decideOnStack({
        currentWeight: lastWeight,
        lowestReps,
        repRange,
        increment,
        sizeClass,
        singleLimb,
      });
      return {
        weight: decision.weight,
        reps: decision.reps,
        basis:
          decision.action === 'add_weight'
            ? 'add_weight'
            : decision.action === 'extend_reps'
              ? 'extend_reps'
              : decision.action === 'add_reps'
                ? 'add_reps'
                : 'hold',
        rationale: decision.rationale,
      };
    }
  }

  const allAtTop =
    lastSets.length > 0 && lastSets.every((s) => (s.reps ?? 0) >= repRange.max);
  const rirSatisfied =
    targetRir == null || lastSets.every((s) => s.rir == null || s.rir >= targetRir);

  if (allAtTop && rirSatisfied && lastWeight != null) {
    const next = nextWeightUp(lastWeight, increment);
    if (next != null) {
      return {
        weight: next,
        reps: repRange.min,
        basis: 'add_weight',
        rationale:
          'Last session every set hit ' +
          repRange.max +
          ' reps. Move up to ' +
          next +
          ' and start again at ' +
          repRange.min +
          ' reps.',
      };
    }
    return {
      weight: lastWeight,
      reps: repRange.max,
      basis: 'hold',
      rationale: 'Top of the available weight — hold here and keep the reps.',
    };
  }

  const repCounts = lastSets.map((s) => s.reps ?? 0);
  const worstReps = repCounts.length ? Math.min(...repCounts) : 0;
  if (lastWeight != null && worstReps > 0 && worstReps < repRange.min - 1) {
    const down = nextWeightDown(lastWeight, increment);
    if (down != null) {
      return {
        weight: down,
        reps: repRange.min,
        basis: 'back_off',
        rationale:
          'Last session a set fell to ' +
          worstReps +
          ' reps, under the ' +
          repRange.min +
          '-rep floor. Back off to ' +
          down +
          ' and rebuild.',
      };
    }
  }

  const driver = worstReps > 0 ? worstReps : lastReps;
  const targetReps = clamp(driver + 1, repRange.min, repRange.max);

  if (targetReps > driver) {
    return {
      weight: lastWeight,
      reps: targetReps,
      basis: 'add_reps',
      rationale: 'Same weight as last session, one more rep: ' + targetReps + ' reps.',
    };
  }
  return {
    weight: lastWeight,
    reps: targetReps,
    basis: 'hold',
    rationale: 'Hold at ' + targetReps + ' reps and clear it on every set this time.',
  };
}

function heaviestSet(sets                      , formula           )                   {
  let best                   = null;
  let bestScore = -1;
  for (const s of sets) {
    const score = e1rmFromSet(s, formula);
    if (score > bestScore) {
      bestScore = score;
      best = s;
    }
  }
  return best;
}

function build(
  targetSets        ,
  weight               ,
  reps        ,
)                                                         {
  const targets              = [];
  for (let i = 0; i < Math.max(1, targetSets); i++) {
    targets.push({ setIndex: i, weight, reps });
  }
  return { targets, weight, reps };
}

function noHistory(
  targetSets        ,
  repRange          ,
  start                = null,
)                 {
  return {
    ...build(targetSets, start, repRange.max),
    basis: 'no_history',
    rationale:
      start != null
        ? startingRationale(start, repRange.max)
        : 'First time logging this. Pick a weight you can control for ' +
          repRange.max +
          " reps - we'll take over from next session.",
    previous: null,
    stall: null,
    readinessApplied: false,
  };
}

export function readExerciseSession(input

 )              {
  const { repRange, hasHistory, lighterOnPurpose = false } = input;
  const working = input.sets.filter((s) => s.reps != null && s.reps > 0);
  if (working.length === 0) return 'unknown';
  if (lighterOnPurpose) return 'unknown';
  if (!hasHistory) return 'first_time';

  const reps = working.map((s) => s.reps ?? 0);
  if (reps.every((r) => r >= repRange.max)) return 'add_weight';

  const worst = Math.min(...reps);
  if (worst < repRange.min - 1) return 'too_heavy';

  return 'add_reps';
}
