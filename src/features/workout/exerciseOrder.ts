import type { WorkoutExercise } from '@/domain/workouts/types';

/** The closest exercise before `position` that was not skipped; null when there is none. */
export function previousPosition(exercises: WorkoutExercise[], position: number): number | null {
  for (let index = Math.min(position, exercises.length) - 1; index >= 0; index -= 1) {
    if (!exercises[index]?.skipped) return index;
  }
  return null;
}

/** The closest exercise after `position` that was not skipped; null when there is none. */
export function nextPosition(exercises: WorkoutExercise[], position: number): number | null {
  for (let index = Math.max(position, -1) + 1; index < exercises.length; index += 1) {
    if (!exercises[index]?.skipped) return index;
  }
  return null;
}

/** Where to go after skipping the exercise at `position`: the next one, else the previous one. */
export function positionAfterSkip(exercises: WorkoutExercise[], position: number): number | null {
  return nextPosition(exercises, position) ?? previousPosition(exercises, position);
}

/** The exercise in progress: `current`, or the first not skipped when it was skipped; null when none. */
export function positionInProgress(exercises: WorkoutExercise[], current: number): number | null {
  if (exercises[current] && !exercises[current].skipped) return current;
  const first = exercises.findIndex((exercise) => !exercise.skipped);
  return first === -1 ? null : first;
}
