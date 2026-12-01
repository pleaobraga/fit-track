import { describeSets } from '@/domain/routines/validate';

import type { SetKind, WorkoutExercise } from './types';

export function isDone(set: { completedAt: number | null }): boolean {
  return set.completedAt !== null;
}

export function hasAnyDoneSet(exercises: WorkoutExercise[]): boolean {
  return exercises.some((exercise) => exercise.sets.some(isDone));
}

/** At least one set is done and every exercise that was not skipped has all its sets done. */
export function isWorkoutComplete(exercises: WorkoutExercise[]): boolean {
  if (!hasAnyDoneSet(exercises)) return false;
  return exercises.every((exercise) => exercise.skipped || exercise.sets.every(isDone));
}

/** 1-based position of the set at `index` among the sets of its own kind. */
export function setOrdinal(sets: { kind: SetKind }[], index: number): number {
  const kind = sets[index]?.kind;
  return sets.slice(0, index + 1).filter((set) => set.kind === kind).length;
}

/** "9 séries: 4 aquec. + 5 trab."; "1 série: 1 trab." */
export function describeSetCount(sets: { kind: SetKind }[]): string {
  const noun = sets.length === 1 ? 'série' : 'séries';
  const drafts = sets.map((set) => ({ kind: set.kind, loadGrams: null, reps: null }));
  return `${sets.length} ${noun}: ${describeSets(drafts)}`;
}
