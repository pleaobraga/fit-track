import { formatSetTime, spokenSetTime, type Measure } from '@/domain/measure';
import { describeSets } from '@/domain/routines/validate';

import type { SetKind, WorkoutExercise } from './types';

export function isDone(set: { completedAt: number | null }): boolean {
  return set.completedAt !== null;
}

/**
 * The one definition of a done exercise, for the screens that ask or count by it: at least one
 * done work set (warm-ups alone, or nothing done, is not done), or, for an exercise that has no
 * work set at all, at least one done set. Such an exercise is planned only with warm-up sets (a
 * treadmill warm-up, say), or had its work sets removed during the workout: it has nothing else to
 * do, so being done with what it has is done. `skipped` does not matter.
 *
 * The analyses keep their own, stricter rule on purpose ("a session needs a done work set"): they
 * measure work, and an exercise with no work set has none to measure.
 */
export function isExerciseDone(exercise: {
  sets: readonly { kind: SetKind; completedAt: number | null }[];
}): boolean {
  if (exercise.sets.some((set) => set.kind === 'work')) {
    return exercise.sets.some((set) => set.kind === 'work' && isDone(set));
  }
  return exercise.sets.some(isDone);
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

const KIND_LABEL: Record<SetKind, string> = { warmup: 'Aquec.', work: 'Trab.' };

/**
 * "Aquec. 1", "Trab. 2": the name of a set under its dumbbell, capitalised like the markers of
 * Séries previstas (point 8). Counts inside a line stay lowercase ("1 aquec. + 3 trab.").
 */
export function setLabel(sets: { kind: SetKind }[], index: number): string {
  const kind = sets[index]?.kind ?? 'work';
  return `${KIND_LABEL[kind]} ${setOrdinal(sets, index)}`;
}

/** "9 séries: 4 aquec. + 5 trab."; "1 série: 1 trab." */
export function describeSetCount(sets: { kind: SetKind }[]): string {
  const noun = sets.length === 1 ? 'série' : 'séries';
  const drafts = sets.map((set) => ({ kind: set.kind, loadGrams: null, reps: null }));
  return `${sets.length} ${noun}: ${describeSets(drafts)}`;
}

type DoneLineSet = {
  kind: SetKind;
  measure: Measure;
  seconds: number | null;
  completedAt: number | null;
};

function doneLine(sets: readonly DoneLineSet[], timeOf: (seconds: number) => string): string {
  const done = sets.filter(isDone).length;
  const line = `${done} de ${sets.length} ${sets.length === 1 ? 'série' : 'séries'}`;
  const doneWork = sets.filter((set) => set.kind === 'work' && isDone(set));
  if (doneWork.length === 0 || doneWork.some((set) => set.measure !== 'time')) return line;
  const total = doneWork.reduce((sum, set) => sum + (set.seconds ?? 0), 0);
  return `${line} · tempo total ${timeOf(total)}`;
}

/**
 * The line of the card of a done exercise: "4 de 4 séries" (done of all, "1 de 1 série" in the
 * singular); when every done work set is measured by time, "3 de 3 séries · tempo total 2:15".
 */
export function exerciseDoneLine(sets: readonly DoneLineSet[]): string {
  return doneLine(sets, formatSetTime);
}

/** The same line with the time in words ("2 min 15 s"), for a screen reader. */
export function spokenExerciseDoneLine(sets: readonly DoneLineSet[]): string {
  return doneLine(sets, spokenSetTime);
}
