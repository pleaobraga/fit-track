import type { Workout } from '@/domain/workouts/types';
import { isDone } from '@/domain/workouts/progress';

import { exercisePositions, exerciseStartedAt } from './position';
import { setsWork } from './work';

export type ExerciseWork = {
  id: string; // workout exercise id
  name: string;
  groupName: string;
  work: number;
  /** Total seconds of its done work sets by time; null when it has none. */
  timedSeconds: number | null;
};

export type WorkoutBreakdown = {
  work: number;
  byExercise: ExerciseWork[];
  byGroup: { group: string; work: number }[];
  /** Some done work set is measured by time (a warm-up by time does not count). */
  hasTimedSets: boolean;
};

/**
 * The work of a workout by exercise (in the order they were done, then the ones with no done work
 * set, a warm-up alone included, in list order) and by muscle group. Timed sets stay out of the work; a group whose exercises have
 * only timed sets is left out of `byGroup`.
 */
export function workoutBreakdown(
  workout: Pick<Workout, 'pastEntry' | 'exercises'>,
): WorkoutBreakdown {
  const positions = exercisePositions(
    workout.exercises.map((exercise, index) => ({
      key: exercise.id,
      listPosition: index,
      firstDoneAt: exerciseStartedAt(exercise.sets),
    })),
    workout.pastEntry,
  );
  const done = workout.exercises
    .filter((exercise) => positions.has(exercise.id))
    .sort((a, b) => (positions.get(a.id) ?? 0) - (positions.get(b.id) ?? 0));
  const notDone = workout.exercises.filter((exercise) => !positions.has(exercise.id));
  const ordered = [...done, ...notDone];

  const groupWork = new Map<string, number>();
  const byExercise: ExerciseWork[] = ordered.map((exercise) => {
    const work = setsWork(exercise.sets);
    const timed = exercise.sets.filter(
      (set) => set.kind === 'work' && set.measure === 'time' && isDone(set) && set.seconds !== null,
    );
    if (exercise.sets.some((set) => set.measure === 'reps')) {
      groupWork.set(exercise.groupName, (groupWork.get(exercise.groupName) ?? 0) + work);
    }
    return {
      id: exercise.id,
      name: exercise.exerciseName,
      groupName: exercise.groupName,
      work,
      timedSeconds:
        timed.length === 0 ? null : timed.reduce((total, set) => total + (set.seconds ?? 0), 0),
    };
  });

  return {
    work: byExercise.reduce((total, item) => total + item.work, 0),
    byExercise,
    byGroup: [...groupWork].map(([group, work]) => ({ group, work })),
    hasTimedSets: workout.exercises.some((exercise) =>
      exercise.sets.some((set) => set.kind === 'work' && set.measure === 'time' && isDone(set)),
    ),
  };
}
