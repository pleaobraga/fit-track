import { convertLoad, type LoadType } from '@/domain/loadType';
import type { Measure } from '@/domain/measure';

import { isDone, setOrdinal } from './progress';
import type { Slot } from './selection';
import type { SetKind, WorkoutSet } from './types';

export type PastSet = {
  kind: SetKind;
  measure: Measure;
  done: boolean;
  loadGrams: number | null;
  /** How `loadGrams` was written. */
  loadType: LoadType;
  reps: number | null;
  seconds: number | null;
  plannedLoadGrams: number | null;
  plannedReps: number | null;
  plannedSeconds: number | null;
};

/** The exercise as it was in one earlier workout, sets in order. */
export type LastTime = { startedAt: number; sets: PastSet[] };

export type PrefillInput = {
  sets: WorkoutSet[]; // today's sets of the exercise, in order
  kind: SetKind; // of the set to fill
  ordinal: number; // 1-based position within its kind (Slot.ordinal)
  planned: { loadGrams: number | null; reps: number | null; seconds: number | null }; // nulls for a tentative set
  lastSameVariation: LastTime | null;
  lastAnywhere: LastTime | null;
  /**
   * The last time of the exercise in another place. It counts only while `lastAnywhere` is null (the first
   * workout of the exercise at this place), after the last times here and before the planned load.
   * Absent: null.
   */
  lastElsewhere?: LastTime | null;
  /**
   * The planned values come from the place's own list of the routine: with nothing from the last times
   * here, they count before the last time elsewhere. Absent: false (the routine's own plan, the last step).
   */
  plannedAtPlace?: boolean;
};

export type Prefill = { loadGrams: number | null; reps: number | null };

type Field = 'load' | 'reps';

/** The set of the same kind and ordinal in an earlier workout, if it exists. */
function equivalentSet(last: LastTime | null, kind: SetKind, ordinal: number): PastSet | null {
  if (!last) return null;
  const sets = last.sets;
  for (let index = 0; index < sets.length; index += 1) {
    const set = sets[index];
    if (set && set.kind === kind && setOrdinal(sets, index) === ordinal) return set;
  }
  return null;
}

function doneValue(set: PastSet | null, field: Field): number | null {
  if (!set || !set.done) return null;
  return field === 'load' ? set.loadGrams : set.reps;
}

function plannedValue(set: PastSet, field: Field): number | null {
  return field === 'load' ? set.plannedLoadGrams : set.plannedReps;
}

type Source = { value: number; from: 'plan-changed' | 'last' | 'plan' | 'today'; last?: LastTime };

/** Today's most recent done set of `kind` before `ordinal`: the one with the highest ordinal. */
function previousDoneToday(sets: WorkoutSet[], kind: SetKind, ordinal: number): WorkoutSet | null {
  let previous: WorkoutSet | null = null;
  let previousOrdinal = 0;
  sets.forEach((set, index) => {
    if (set.kind !== kind || !isDone(set)) return;
    const own = setOrdinal(sets, index);
    if (own < ordinal && own > previousOrdinal) {
      previous = set;
      previousOrdinal = own;
    }
  });
  return previous;
}

function resolve(
  field: Field,
  input: PrefillInput,
  previousToday: WorkoutSet | null,
): Source | null {
  const { kind, ordinal, planned, lastSameVariation, lastAnywhere } = input;
  const lastElsewhere = input.lastElsewhere ?? null;
  const plannedNow = field === 'load' ? planned.loadGrams : planned.reps;
  const sameVariation = equivalentSet(lastSameVariation, kind, ordinal);
  const anywhere = equivalentSet(lastAnywhere, kind, ordinal);

  if (sameVariation && plannedNow !== null && plannedValue(sameVariation, field) !== plannedNow) {
    return { value: plannedNow, from: 'plan-changed' };
  }
  const fromSameVariation = doneValue(sameVariation, field);
  if (fromSameVariation !== null && lastSameVariation) {
    return { value: fromSameVariation, from: 'last', last: lastSameVariation };
  }
  const fromAnywhere = doneValue(anywhere, field);
  if (fromAnywhere !== null && lastAnywhere) {
    return { value: fromAnywhere, from: 'last', last: lastAnywhere };
  }
  // The planned load of the place's own list counts before the last time elsewhere.
  if (input.plannedAtPlace === true && plannedNow !== null)
    return { value: plannedNow, from: 'plan' };
  if (lastAnywhere === null && lastElsewhere) {
    const fromElsewhere = doneValue(equivalentSet(lastElsewhere, kind, ordinal), field);
    if (fromElsewhere !== null) return { value: fromElsewhere, from: 'last', last: lastElsewhere };
  }
  if (plannedNow !== null) return { value: plannedNow, from: 'plan' };
  const today = previousToday && (field === 'load' ? previousToday.loadGrams : previousToday.reps);
  if (today !== null && today !== undefined) return { value: today, from: 'today' };
  return null;
}

/**
 * Today's load difference: when the load comes from a last time, and the previous set of this
 * kind was done today with a load different from what it was last time, the same difference
 * is applied (never below zero).
 */
function applyTodaysDifference(
  source: Source,
  input: PrefillInput,
  previousToday: WorkoutSet | null,
): number {
  const unchanged = source.value;
  if (source.from !== 'last' || !source.last || !previousToday) return unchanged;
  if (previousToday.loadGrams === null) return unchanged;

  const previousIndex = input.sets.indexOf(previousToday);
  const previousOrdinal = setOrdinal(input.sets, previousIndex);
  const lastLoad = doneValue(equivalentSet(source.last, input.kind, previousOrdinal), 'load');
  if (lastLoad === null) return unchanged;

  const difference = previousToday.loadGrams - lastLoad;
  if (difference === 0) return unchanged;
  return Math.max(0, source.value + difference);
}

/** Load and reps a set comes pre-filled with, each from the first source that has a value. */
export function prefillSet(input: PrefillInput): Prefill {
  const previousToday = previousDoneToday(input.sets, input.kind, input.ordinal);
  const load = resolve('load', input, previousToday);
  const reps = resolve('reps', input, previousToday);
  return {
    loadGrams: load ? applyTodaysDifference(load, input, previousToday) : null,
    reps: reps ? reps.value : null,
  };
}

/**
 * The seconds the keypad of "digitar o tempo" opens with: those of the equivalent set when it was
 * done by time, first in the same variation, then in any routine, then the time the place's own list
 * plans, then (only for a first workout at a place) in another place; else the planned time; else null.
 * The card itself never comes with a time filled in.
 */
export function prefillSeconds(input: PrefillInput): number | null {
  const { kind, ordinal, lastSameVariation, lastAnywhere, planned } = input;
  const lastElsewhere = input.lastElsewhere ?? null;
  const timedSeconds = (last: LastTime | null): number | null => {
    const set = equivalentSet(last, kind, ordinal);
    return set && set.done && set.measure === 'time' ? set.seconds : null;
  };
  return (
    timedSeconds(lastSameVariation) ??
    timedSeconds(lastAnywhere) ??
    (input.plannedAtPlace === true ? planned.seconds : null) ??
    (lastAnywhere === null ? timedSeconds(lastElsewhere) : null) ??
    planned.seconds
  );
}

/** The done load of a set written in `to`; a null load stays null. */
function doneLoadIn(grams: number | null, from: LoadType | undefined, to: LoadType): number | null {
  return grams === null ? null : convertLoad(grams, from ?? 'total', to);
}

/** What a set was last time, in the measure it was done by. */
export type LastValues = {
  measure: Measure;
  /** How `loadGrams` is written. Absent: 'total'. */
  loadType?: LoadType;
  loadGrams: number | null;
  reps: number | null;
  seconds: number | null;
};

/** What to write under each plate in the "last time" row: "65 × 10" parts, or null for "não fez". */
export function lastTimeValues(
  slots: Pick<Slot, 'kind' | 'ordinal'>[],
  last: LastTime | null,
): (LastValues | null)[] {
  return slots.map((slot) => {
    const equivalent = equivalentSet(last, slot.kind, slot.ordinal);
    if (!equivalent || !equivalent.done) return null;
    return {
      measure: equivalent.measure,
      loadType: equivalent.loadType,
      loadGrams: equivalent.loadGrams,
      reps: equivalent.reps,
      seconds: equivalent.seconds,
    };
  });
}

/** A last-time value with its load written in `to`. */
export function valuesIn(values: LastValues, to: LoadType): LastValues {
  return { ...values, loadType: to, loadGrams: doneLoadIn(values.loadGrams, values.loadType, to) };
}

/** The last time with the done load of each of its sets written in `to` (planned loads are left as they are). */
export function lastTimeIn(last: LastTime | null, to: LoadType): LastTime | null {
  if (!last) return null;
  return {
    ...last,
    sets: last.sets.map((set) => ({
      ...set,
      loadType: to,
      loadGrams: doneLoadIn(set.loadGrams, set.loadType, to),
    })),
  };
}

/** Today's sets with the done load of each written in `to` (planned loads are left as they are). */
export function setsIn(sets: readonly WorkoutSet[], to: LoadType): WorkoutSet[] {
  return sets.map((set) => ({
    ...set,
    loadType: to,
    loadGrams: doneLoadIn(set.loadGrams, set.loadType, to),
  }));
}
