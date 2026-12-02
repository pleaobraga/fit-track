import { isDone, isExerciseDone } from './progress';
import type { WorkoutExercise } from './types';

export type NotDoneReason = 'skipped' | 'warmup_only' | 'not_done';

/** An exercise and its position in the whole workout: the routes open exercises by it. */
export type ShownExercise = { exercise: WorkoutExercise; position: number };
export type NotDoneExercise = ShownExercise & { reason: NotDoneReason };

export const NOTHING_DONE_TEXT = 'Nenhum exercício feito.';

function reasonOf(exercise: WorkoutExercise): NotDoneReason {
  if (exercise.skipped) return 'skipped';
  return exercise.sets.some(isDone) ? 'warmup_only' : 'not_done';
}

/**
 * The done exercises, with only their done sets (a skipped one that had a work set done shows
 * those sets, no longer as skipped), and the others with the reason they are not done, both in
 * list order. `position` is the index in the whole workout.
 */
export function splitDone(exercises: readonly WorkoutExercise[]): {
  done: ShownExercise[];
  notDone: NotDoneExercise[];
} {
  const done: ShownExercise[] = [];
  const notDone: NotDoneExercise[] = [];
  exercises.forEach((exercise, position) => {
    if (isExerciseDone(exercise)) {
      done.push({
        exercise: { ...exercise, skipped: false, sets: exercise.sets.filter(isDone) },
        position,
      });
    } else {
      notDone.push({ exercise, position, reason: reasonOf(exercise) });
    }
  });
  return { done, notDone };
}

/** "1 exercício não feito", "2 exercícios não feitos". */
export function notDoneTitle(count: number): string {
  return count === 1 ? '1 exercício não feito' : `${count} exercícios não feitos`;
}

export function notDoneReasonText(reason: NotDoneReason): string {
  switch (reason) {
    case 'skipped':
      return 'pulado';
    case 'warmup_only':
      return 'só aquecimento';
    case 'not_done':
      return 'não feito';
  }
}
