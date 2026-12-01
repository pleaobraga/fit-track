import { getRoutineDraft } from '@/db/repositories/routines';
import { startWorkout } from '@/db/repositories/workouts';
import type { Db } from '@/db/types';

import { saveTestRoutine } from './routineFixtures';

/**
 * Starts a workout from a variation of the routine, as planned, and gives its id. Saves the
 * test routine "Ficha A" first when no `routineId` is given. For tests only.
 */
export function startTestWorkout(
  db: Db,
  opts: { routineId?: string; variationIndex?: number; now?: number } = {},
): string {
  const routineId = opts.routineId ?? saveTestRoutine(db);
  const variationIndex = opts.variationIndex ?? 0;
  const stored = getRoutineDraft(db, routineId);
  const variation = stored?.draft.variations[variationIndex];
  if (!variation) throw new Error(`Variation not found: ${routineId} ${variationIndex}`);
  return startWorkout(
    db,
    {
      routineId,
      variationIndex,
      exercises: variation.exercises.map((exercise) => ({
        exerciseId: exercise.exerciseId,
        originalExerciseId: null,
        sets: exercise.sets,
      })),
    },
    opts.now,
  ).id;
}
