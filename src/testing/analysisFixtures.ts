import { finishWorkout } from '@/db/repositories/workoutLifecycle';
import { addCompletedSet, completeSet, getWorkout } from '@/db/repositories/workouts';
import type { SetValues } from '@/db/repositories/workouts';
import type { Db } from '@/db/types';

import { startTestWorkout } from './workoutFixtures';

const MINUTE = 60_000;

export type DoneExercise = { exercise: string; sets: SetValues[] };

/**
 * Starts a workout of the variation at `start`, does the listed exercises in the listed order
 * (the n-th values go to the n-th set of that exercise, extra values become extra sets), the
 * first set at `start` and each next one a minute after the previous, and ends it: the workout ends
 * at its last set, so its duration follows from `start` and the number of sets, not from the real
 * clock. Gives its id.
 * Without `routineId` it saves "Ficha A" first, like `startTestWorkout`: a test with several
 * workouts of one routine passes the same `routineId` to every call. For tests only.
 */
export function finishTestWorkout(
  db: Db,
  opts: { routineId?: string; variationIndex?: number; start: Date; done: DoneExercise[] },
): string {
  const startedAt = opts.start.getTime();
  const id = startTestWorkout(db, {
    routineId: opts.routineId,
    variationIndex: opts.variationIndex,
    now: startedAt,
  });
  const exercises = getWorkout(db, id)?.exercises ?? [];
  let clock = startedAt;
  for (const { exercise: name, sets } of opts.done) {
    const exercise = exercises.find((item) => item.exerciseName === name);
    if (!exercise) throw new Error(`Exercise not in the workout: ${name}`);
    sets.forEach((values, index) => {
      const planned = exercise.sets[index];
      if (planned) completeSet(db, planned.id, values, clock);
      else addCompletedSet(db, exercise.id, { ...values, index }, clock);
      clock += MINUTE;
    });
  }
  finishWorkout(db, id);
  return id;
}
