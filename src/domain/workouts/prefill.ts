import { formatLoad } from '@/domain/load';

import { isDone, setOrdinal } from './progress';
import type { Slot } from './selection';
import type { SetKind, WorkoutSet } from './types';

export type PastSet = {
  kind: SetKind;
  done: boolean;
  loadGrams: number | null;
  reps: number | null;
  plannedLoadGrams: number | null;
  plannedReps: number | null;
};

/** The exercise as it was in one earlier workout, sets in order. */
export type LastTime = { startedAt: number; sets: PastSet[] };

export type PrefillInput = {
  sets: WorkoutSet[]; // today's sets of the exercise, in order
  kind: SetKind; // of the set to fill
  ordinal: number; // 1-based position within its kind (Slot.ordinal)
  planned: { loadGrams: number | null; reps: number | null }; // nulls for a tentative set
  lastSameVariation: LastTime | null;
  lastAnywhere: LastTime | null;
};

export type Prefill = { loadGrams: number | null; reps: number | null; note: string | null };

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
): { loadGrams: number; note: string | null } {
  const unchanged = { loadGrams: source.value, note: null };
  if (source.from !== 'last' || !source.last || !previousToday) return unchanged;
  if (previousToday.loadGrams === null) return unchanged;

  const previousIndex = input.sets.indexOf(previousToday);
  const previousOrdinal = setOrdinal(input.sets, previousIndex);
  const lastLoad = doneValue(equivalentSet(source.last, input.kind, previousOrdinal), 'load');
  if (lastLoad === null) return unchanged;

  const difference = previousToday.loadGrams - lastLoad;
  if (difference === 0) return unchanged;
  const direction = difference > 0 ? 'mais' : 'menos';
  return {
    loadGrams: Math.max(0, source.value + difference),
    note: `última vez ${formatLoad(source.value)} kg, ${direction} ${formatLoad(Math.abs(difference))} de hoje`,
  };
}

/** Load and reps a set comes pre-filled with, each from the first source that has a value. */
export function prefillSet(input: PrefillInput): Prefill {
  const previousToday = previousDoneToday(input.sets, input.kind, input.ordinal);
  const load = resolve('load', input, previousToday);
  const reps = resolve('reps', input, previousToday);
  const adjusted = load ? applyTodaysDifference(load, input, previousToday) : null;
  return {
    loadGrams: adjusted ? adjusted.loadGrams : null,
    reps: reps ? reps.value : null,
    note: adjusted ? adjusted.note : null,
  };
}

/** What to write under each plate in the "last time" row: "65 × 10" parts, or null for "não fez". */
export function lastTimeValues(
  slots: Pick<Slot, 'kind' | 'ordinal'>[],
  last: LastTime | null,
): ({ loadGrams: number | null; reps: number | null } | null)[] {
  return slots.map((slot) => {
    const equivalent = equivalentSet(last, slot.kind, slot.ordinal);
    if (!equivalent || !equivalent.done) return null;
    return { loadGrams: equivalent.loadGrams, reps: equivalent.reps };
  });
}
