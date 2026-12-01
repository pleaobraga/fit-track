import { and, desc, eq, inArray, ne } from 'drizzle-orm';

import { workoutBreakdown, type WorkoutBreakdown } from '@/domain/analysis/workoutBreakdown';
import type { Workout } from '@/domain/workouts/types';

import { workouts } from '../schema';
import type { Db } from '../types';
import { placedBefore, workOfWorkouts } from './workoutQueries';
import { getWorkout } from './workouts';

export type WorkoutAnalysis = WorkoutBreakdown & {
  workout: Workout;
  /** The work of the previous ended workout of the same routine and variation; null if none. */
  previousWork: number | null;
};

/** The id of the ended workout of the same routine and variation that comes just before. */
function previousWorkoutId(db: Db, workout: Workout): string | null {
  const previous = db
    .select({ id: workouts.id })
    .from(workouts)
    .where(
      and(
        eq(workouts.routineId, workout.routineId),
        eq(workouts.variationIndex, workout.variationIndex),
        ne(workouts.id, workout.id),
        inArray(workouts.status, ['completed', 'incomplete']),
        placedBefore(workout),
      ),
    )
    .orderBy(desc(workouts.date), desc(workouts.startedAt))
    .limit(1)
    .get();
  return previous?.id ?? null;
}

/** Null for a missing workout and for the one in progress. */
export function getWorkoutAnalysis(db: Db, id: string): WorkoutAnalysis | null {
  const workout = getWorkout(db, id);
  if (!workout || workout.status === 'in_progress') return null;
  const previousId = previousWorkoutId(db, workout);
  return {
    ...workoutBreakdown(workout),
    workout,
    previousWork:
      previousId === null ? null : (workOfWorkouts(db, [previousId]).get(previousId) ?? 0),
  };
}
