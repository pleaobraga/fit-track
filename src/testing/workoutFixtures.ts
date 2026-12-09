import { eq } from 'drizzle-orm';

import { createPastWorkout } from '@/db/repositories/pastWorkouts';
import { getRoutineDraftAt } from '@/db/repositories/placeRoutines';
import { getRoutineDraft } from '@/db/repositories/routines';
import { startWorkout } from '@/db/repositories/workouts';
import { workouts } from '@/db/schema';
import type { Db } from '@/db/types';

import { saveTestRoutine } from './routineFixtures';

/**
 * Starts a workout from a variation of the routine, as planned, and gives its id. Saves the
 * test routine "Ficha A" first when no `routineId` is given. For tests only.
 */
export function startTestWorkout(
  db: Db,
  opts: {
    routineId?: string;
    variationIndex?: number;
    now?: number;
    placeId?: string | null;
  } = {},
): string {
  const routineId = opts.routineId ?? saveTestRoutine(db);
  const variationIndex = opts.variationIndex ?? 0;
  const stored = getRoutineDraftAt(db, routineId, opts.placeId ?? null);
  const variation = stored?.draft.variations[variationIndex];
  if (!variation) throw new Error(`Variation not found: ${routineId} ${variationIndex}`);
  return startWorkout(
    db,
    {
      routineId,
      variationIndex,
      placeId: opts.placeId,
      exercises: variation.exercises.map((exercise) => ({
        exerciseId: exercise.exerciseId,
        originalExerciseId: null,
        sets: exercise.sets,
        group: exercise.group ?? null,
      })),
    },
    opts.now,
  ).id;
}

/**
 * Launches a workout of the first variation of the routine for a past day, as the review screen
 * does: not concluded, every set pending, times unknown. Saves "Ficha A" first when no
 * `routineId` is given. For tests only.
 */
export function launchTestPastWorkout(
  db: Db,
  opts: { routineId?: string; date: string; today: string },
): string {
  const routineId = opts.routineId ?? saveTestRoutine(db);
  const variation = getRoutineDraft(db, routineId)?.draft.variations[0];
  if (!variation) throw new Error(`Variation not found: ${routineId} 0`);
  return createPastWorkout(
    db,
    {
      routineId,
      variationIndex: 0,
      date: opts.date,
      exercises: variation.exercises.map((exercise) => ({
        exerciseId: exercise.exerciseId,
        originalExerciseId: null,
        sets: exercise.sets,
        group: exercise.group ?? null,
      })),
    },
    opts.today,
  ).id;
}

/**
 * Runs `create` (which starts or launches a workout dated `date`) as if that day had no workout
 * yet, then leaves the day with both: the data of an older version, which allowed two workouts
 * on a day. For tests only.
 */
export function withSecondWorkoutOn<T>(db: Db, date: string, create: () => T): T {
  const placeholder = 'old-data';
  db.update(workouts).set({ date: placeholder }).where(eq(workouts.date, date)).run();
  try {
    return create();
  } finally {
    db.update(workouts).set({ date }).where(eq(workouts.date, placeholder)).run();
  }
}
