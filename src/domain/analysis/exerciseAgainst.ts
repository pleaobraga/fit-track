import type { Workout } from '@/domain/workouts/types';

import { workDiff, type Diff } from './comparison';
import { roundedKilograms, setsWork } from './work';

/**
 * The work of each exercise of a workout against the same exercise in `previous` (the previous
 * time of the variation), by workout exercise id: the rounded kilograms are compared, so the arrow
 * never contradicts the numbers shown. Null for an exercise that `previous` did not have, or when
 * there is no previous workout.
 */
export function exerciseWorkAgainst(
  workout: Pick<Workout, 'exercises'>,
  previous: Pick<Workout, 'exercises'> | null,
): Map<string, Diff | null> {
  const before = new Map<string, number>();
  for (const exercise of previous?.exercises ?? []) {
    before.set(
      exercise.exerciseId,
      (before.get(exercise.exerciseId) ?? 0) + setsWork(exercise.sets),
    );
  }
  return new Map(
    workout.exercises.map((exercise) => {
      const old = before.get(exercise.exerciseId);
      if (old === undefined) return [exercise.id, null];
      const delta = roundedKilograms(setsWork(exercise.sets)) - roundedKilograms(old);
      return [exercise.id, workDiff(delta * 1000)];
    }),
  );
}
