import type { Workout, WorkoutExercise, WorkoutSet } from '@/domain/workouts/types';

import { exerciseWorkAgainst } from './exerciseAgainst';

function set(loadGrams: number, reps: number, kind: 'work' | 'warmup' = 'work'): WorkoutSet {
  return {
    id: `${kind}-${loadGrams}-${reps}`,
    kind,
    measure: 'reps',
    planned: true,
    plannedLoadGrams: loadGrams,
    plannedReps: reps,
    plannedSeconds: null,
    loadGrams,
    reps,
    seconds: null,
    completedAt: 1,
    loadType: 'total',
  };
}

function exercise(id: string, exerciseId: string, sets: WorkoutSet[]): WorkoutExercise {
  return {
    id,
    exerciseId,
    exerciseName: exerciseId,
    groupName: 'Quadríceps',
    originalExerciseName: null,
    defaultMeasure: 'reps',
    defaultLoadType: 'total',
    skipped: false,
    sets,
  };
}

const workout = (...exercises: WorkoutExercise[]): Pick<Workout, 'exercises'> => ({ exercises });

describe('exerciseWorkAgainst', () => {
  it('compares each exercise with the same exercise the time before', () => {
    const now = workout(
      exercise('w1', 'leg', [set(20000, 10, 'warmup'), set(100000, 10), set(100000, 10)]),
      exercise('w2', 'curl', [set(30000, 10)]),
      exercise('w3', 'new', [set(10000, 10)]),
    );
    const before = workout(
      exercise('p1', 'leg', [set(90000, 10), set(90000, 10)]),
      exercise('p2', 'curl', [set(30000, 10)]),
    );
    const diffs = exerciseWorkAgainst(now, before);
    expect(diffs.get('w1')?.direction).toBe('up');
    expect(diffs.get('w1')?.text).toBe('200 kg');
    expect(diffs.get('w2')?.direction).toBe('same');
    expect(diffs.get('w3')).toBeNull();
  });

  it('gives no comparison without a previous workout', () => {
    const now = workout(exercise('w1', 'leg', [set(100000, 10)]));
    expect(exerciseWorkAgainst(now, null).get('w1')).toBeNull();
  });
});
