import { count, eq } from 'drizzle-orm';

import { A1_EXERCISES, exerciseId, seededDb } from '@/testing/routineFixtures';
import { startTestWorkout } from '@/testing/workoutFixtures';

import { workoutExercises, workouts, workoutSets } from '../schema';
import { ValidationError, type Db } from '../types';
import {
  addCompletedSet,
  addWorkoutExercises,
  completeSet,
  correctSet,
  getWorkout,
  removeSet,
  replaceWorkoutExercise,
  setCurrentPosition,
  setExerciseSkipped,
  uncompleteSet,
  type SetValues,
} from './workouts';

const start = new Date(2026, 10, 30, 18, 0).getTime();
const minute = 60_000;

const work: SetValues = { kind: 'work', loadGrams: 82_500, reps: 8 };

function setup() {
  const db = seededDb();
  const workoutId = startTestWorkout(db, { now: start });
  return { db, workoutId };
}

function firstExercise(db: Db, workoutId: string) {
  const exercise = getWorkout(db, workoutId)?.exercises[0];
  if (!exercise) throw new Error('No exercise');
  return exercise;
}

function setIds(db: Db, workoutId: string): string[] {
  return firstExercise(db, workoutId).sets.map((s) => s.id);
}

function setStatus(db: Db, workoutId: string, patch: Partial<typeof workouts.$inferInsert>) {
  db.update(workouts).set(patch).where(eq(workouts.id, workoutId)).run();
}

function expectValidation(action: () => void, message: string): void {
  let caught: unknown;
  try {
    action();
  } catch (error) {
    caught = error;
  }
  expect(caught).toBeInstanceOf(ValidationError);
  expect((caught as ValidationError).message).toBe(message);
}

function rowCounts(db: Db) {
  return [workoutExercises, workoutSets].map(
    (table) => db.select({ total: count() }).from(table).get()?.total ?? 0,
  );
}

describe('completeSet', () => {
  it('records a set at once: a fresh read of the workout shows it', () => {
    const { db, workoutId } = setup();
    const [, firstWork] = setIds(db, workoutId);

    completeSet(db, firstWork!, work, start + 5 * minute);

    const set = firstExercise(db, workoutId).sets[1];
    expect(set).toMatchObject({
      kind: 'work',
      loadGrams: 82_500,
      reps: 8,
      completedAt: start + 5 * minute,
      planned: true,
      plannedLoadGrams: 80_000,
      plannedReps: 10,
    });
  });

  it('stores the kind it receives', () => {
    const { db, workoutId } = setup();
    const [warmup] = setIds(db, workoutId);

    completeSet(db, warmup!, { kind: 'work', loadGrams: 20_000, reps: 12 }, start + minute);

    expect(firstExercise(db, workoutId).sets[0]?.kind).toBe('work');
  });

  it('moves the workout clock to the set: lastSetAt and elapsedAtLastSetMs', () => {
    const { db, workoutId } = setup();
    const [warmup, first] = setIds(db, workoutId);

    completeSet(db, warmup!, work, start + 5 * minute);
    let workout = getWorkout(db, workoutId);
    expect(workout?.lastSetAt).toBe(start + 5 * minute);
    expect(workout?.elapsedAtLastSetMs).toBe(5 * minute);

    completeSet(db, first!, work, start + 9 * minute);
    workout = getWorkout(db, workoutId);
    expect(workout?.lastSetAt).toBe(start + 9 * minute);
    expect(workout?.elapsedAtLastSetMs).toBe(9 * minute);
    expect(workout?.elapsedMs).toBe(0);
    expect(workout?.endedAt).toBeNull();
  });

  it('records nothing twice when the same set is completed twice', () => {
    const { db, workoutId } = setup();
    const [warmup] = setIds(db, workoutId);

    completeSet(db, warmup!, work, start + 5 * minute);
    completeSet(db, warmup!, { kind: 'warmup', loadGrams: 1000, reps: 1 }, start + 6 * minute);

    const set = firstExercise(db, workoutId).sets[0];
    expect(set).toMatchObject({ kind: 'work', loadGrams: 82_500, reps: 8 });
    expect(set?.completedAt).toBe(start + 5 * minute);
    expect(getWorkout(db, workoutId)?.lastSetAt).toBe(start + 5 * minute);
  });

  it('refuses to record while the workout is paused', () => {
    const { db, workoutId } = setup();
    const [warmup] = setIds(db, workoutId);
    setStatus(db, workoutId, { pausedAt: start + 2 * minute, elapsedMs: 2 * minute });

    expectValidation(
      () => completeSet(db, warmup!, work, start + 3 * minute),
      'O treino está pausado.',
    );

    expect(firstExercise(db, workoutId).sets[0]?.completedAt).toBeNull();
    expect(getWorkout(db, workoutId)?.lastSetAt).toBeNull();
  });

  it('stamps a set completed after the end with the workout end, leaving the clock alone', () => {
    const { db, workoutId } = setup();
    const [warmup, first] = setIds(db, workoutId);
    completeSet(db, warmup!, work, start + 5 * minute);
    setStatus(db, workoutId, {
      status: 'completed',
      endedAt: start + 5 * minute,
      elapsedMs: 5 * minute,
    });

    completeSet(db, first!, work, start + 60 * minute);

    expect(firstExercise(db, workoutId).sets[1]?.completedAt).toBe(start + 5 * minute);
    const workout = getWorkout(db, workoutId);
    expect(workout?.lastSetAt).toBe(start + 5 * minute);
    expect(workout?.elapsedAtLastSetMs).toBe(5 * minute);
    expect(workout?.endedAt).toBe(start + 5 * minute);
    expect(workout?.elapsedMs).toBe(5 * minute);
  });

  it('rejects loads and reps out of range, and fractional values', () => {
    const { db, workoutId } = setup();
    const [warmup] = setIds(db, workoutId);
    const message = 'Carga ou repetições inválidas.';

    for (const values of [
      { ...work, loadGrams: -1 },
      { ...work, loadGrams: 999_901 },
      { ...work, loadGrams: 1000.5 },
      { ...work, reps: 0 },
      { ...work, reps: 1000 },
      { ...work, reps: 8.5 },
      { ...work, reps: Number.NaN },
    ]) {
      expectValidation(() => completeSet(db, warmup!, values, start + minute), message);
    }
    expect(firstExercise(db, workoutId).sets[0]?.completedAt).toBeNull();

    completeSet(db, warmup!, { kind: 'work', loadGrams: 0, reps: 1 }, start + minute);
    expect(firstExercise(db, workoutId).sets[0]).toMatchObject({ loadGrams: 0, reps: 1 });
    expectValidation(
      () => correctSet(db, warmup!, { kind: 'work', loadGrams: 999_901, reps: 5 }),
      message,
    );
    expectValidation(
      () =>
        addCompletedSet(
          db,
          firstExercise(db, workoutId).id,
          { ...work, reps: 1000, index: 0 },
          start + 2 * minute,
        ),
      message,
    );
    correctSet(db, warmup!, { kind: 'work', loadGrams: 999_900, reps: 999 });
    expect(firstExercise(db, workoutId).sets[0]).toMatchObject({ loadGrams: 999_900, reps: 999 });
  });

  it('leaves nothing half written when a step fails', () => {
    const { db, workoutId } = setup();
    const before = JSON.stringify(getWorkout(db, workoutId));
    const counts = rowCounts(db);

    expect(() => completeSet(db, 'unknown-set', work, start + minute)).toThrow();
    expect(() =>
      addCompletedSet(db, 'unknown-exercise', { ...work, index: 0 }, start + minute),
    ).toThrow();
    expect(() => correctSet(db, 'unknown-set', work)).toThrow();
    expect(() => uncompleteSet(db, 'unknown-set')).toThrow();
    expect(() => removeSet(db, 'unknown-set')).toThrow();
    expect(() => setExerciseSkipped(db, 'unknown-exercise', true)).toThrow();
    expect(() => replaceWorkoutExercise(db, 'unknown-exercise', 'x')).toThrow();
    expect(() => addWorkoutExercises(db, 'unknown-workout', ['x'])).toThrow();
    expect(() => setCurrentPosition(db, 'unknown-workout', 1)).toThrow();

    expect(JSON.stringify(getWorkout(db, workoutId))).toBe(before);
    expect(rowCounts(db)).toEqual(counts);
  });
});

describe('addCompletedSet', () => {
  it('inserts a tentative set at its index, shifting the later ones', () => {
    const { db, workoutId } = setup();
    const exercise = firstExercise(db, workoutId);
    const originalIds = exercise.sets.map((s) => s.id);

    const { id } = addCompletedSet(
      db,
      exercise.id,
      { kind: 'warmup', loadGrams: 40_000, reps: 6, index: 1 },
      start + 4 * minute,
    );

    const sets = firstExercise(db, workoutId).sets;
    expect(sets.map((s) => s.kind)).toEqual(['warmup', 'warmup', 'work', 'work']);
    expect(sets.map((s) => s.id)).toEqual([originalIds[0], id, originalIds[1], originalIds[2]]);
    expect(sets[1]).toMatchObject({
      planned: false,
      plannedLoadGrams: null,
      plannedReps: null,
      loadGrams: 40_000,
      reps: 6,
      completedAt: start + 4 * minute,
    });
    const positions = db
      .select({ position: workoutSets.position })
      .from(workoutSets)
      .where(eq(workoutSets.workoutExerciseId, exercise.id))
      .orderBy(workoutSets.position)
      .all()
      .map((row) => row.position);
    expect(positions).toEqual([0, 1, 2, 3]);
    const workout = getWorkout(db, workoutId);
    expect(workout?.lastSetAt).toBe(start + 4 * minute);
    expect(workout?.elapsedAtLastSetMs).toBe(4 * minute);
  });

  it('appends at the end when the index is the set count', () => {
    const { db, workoutId } = setup();
    const exercise = firstExercise(db, workoutId);

    const { id } = addCompletedSet(db, exercise.id, { ...work, index: 3 }, start + minute);

    expect(firstExercise(db, workoutId).sets.map((s) => s.id)[3]).toBe(id);
    expect(() => addCompletedSet(db, exercise.id, { ...work, index: 5 }, start + minute)).toThrow();
  });

  it('refuses while paused and stamps the end after the workout ended', () => {
    const { db, workoutId } = setup();
    const exercise = firstExercise(db, workoutId);
    setStatus(db, workoutId, { pausedAt: start + minute });
    expectValidation(
      () => addCompletedSet(db, exercise.id, { ...work, index: 0 }, start + 2 * minute),
      'O treino está pausado.',
    );
    expect(firstExercise(db, workoutId).sets).toHaveLength(3);

    setStatus(db, workoutId, {
      status: 'incomplete',
      pausedAt: null,
      endedAt: start + 3 * minute,
      lastSetAt: start + 3 * minute,
      elapsedAtLastSetMs: 3 * minute,
    });
    const { id } = addCompletedSet(db, exercise.id, { ...work, index: 0 }, start + 90 * minute);

    const added = firstExercise(db, workoutId).sets.find((s) => s.id === id);
    expect(added?.completedAt).toBe(start + 3 * minute);
    expect(getWorkout(db, workoutId)?.lastSetAt).toBe(start + 3 * minute);
  });
});

describe('correctSet, uncompleteSet and removeSet', () => {
  it('corrects a done set without changing when it was done', () => {
    const { db, workoutId } = setup();
    const [warmup] = setIds(db, workoutId);
    completeSet(db, warmup!, work, start + 5 * minute);

    correctSet(db, warmup!, { kind: 'warmup', loadGrams: 25_000, reps: 10 });

    expect(firstExercise(db, workoutId).sets[0]).toMatchObject({
      kind: 'warmup',
      loadGrams: 25_000,
      reps: 10,
      completedAt: start + 5 * minute,
    });
    const workout = getWorkout(db, workoutId);
    expect(workout?.lastSetAt).toBe(start + 5 * minute);
    expect(workout?.elapsedAtLastSetMs).toBe(5 * minute);
  });

  it('refuses to correct a set that is not done', () => {
    const { db, workoutId } = setup();
    const [warmup] = setIds(db, workoutId);

    expect(() => correctSet(db, warmup!, work)).toThrow(ValidationError);
    expect(firstExercise(db, workoutId).sets[0]?.loadGrams).toBeNull();
  });

  it('returns a done set to pending', () => {
    const { db, workoutId } = setup();
    const [warmup] = setIds(db, workoutId);
    completeSet(db, warmup!, work, start + 5 * minute);

    uncompleteSet(db, warmup!);

    expect(firstExercise(db, workoutId).sets[0]).toMatchObject({
      loadGrams: null,
      reps: null,
      completedAt: null,
      planned: true,
      plannedLoadGrams: 20_000,
      plannedReps: 12,
    });
    expect(getWorkout(db, workoutId)?.lastSetAt).toBe(start + 5 * minute);
    expect(getWorkout(db, workoutId)?.elapsedAtLastSetMs).toBe(5 * minute);
  });

  it('removes a pending set and closes the gap; refuses a done set and the last set', () => {
    const { db, workoutId } = setup();
    const exercise = firstExercise(db, workoutId);
    const [warmup, first, second] = exercise.sets.map((s) => s.id);

    completeSet(db, warmup!, work, start + minute);
    expectValidation(() => removeSet(db, warmup!), 'Desfaça a série antes de remover.');

    removeSet(db, first!);
    const sets = firstExercise(db, workoutId).sets;
    expect(sets.map((s) => s.id)).toEqual([warmup, second]);
    const positions = db
      .select({ position: workoutSets.position })
      .from(workoutSets)
      .where(eq(workoutSets.workoutExerciseId, exercise.id))
      .orderBy(workoutSets.position)
      .all()
      .map((row) => row.position);
    expect(positions).toEqual([0, 1]);

    uncompleteSet(db, warmup!);
    removeSet(db, warmup!);
    expectValidation(() => removeSet(db, second!), 'O exercício precisa de pelo menos uma série.');
    expect(firstExercise(db, workoutId).sets.map((s) => s.id)).toEqual([second]);
  });
});

describe('changing the exercises', () => {
  it('skips and unskips an exercise', () => {
    const { db, workoutId } = setup();
    const { id } = firstExercise(db, workoutId);

    setExerciseSkipped(db, id, true);
    expect(firstExercise(db, workoutId).skipped).toBe(true);
    expect(getWorkout(db, workoutId)?.exercises[1]?.skipped).toBe(false);

    setExerciseSkipped(db, id, false);
    expect(firstExercise(db, workoutId).skipped).toBe(false);
  });

  it('replaces an exercise keeping the first original and clearing the planned values', () => {
    const { db, workoutId } = setup();
    const { id } = firstExercise(db, workoutId);
    const squat = exerciseId(db, 'Agachamento livre');
    const press = exerciseId(db, 'Supino reto com halteres');

    replaceWorkoutExercise(db, id, squat);
    let exercise = firstExercise(db, workoutId);
    expect(exercise.exerciseName).toBe('Agachamento livre');
    expect(exercise.originalExerciseName).toBe(A1_EXERCISES[0]);
    expect(exercise.sets.map((s) => s.kind)).toEqual(['warmup', 'work', 'work']);
    expect(exercise.sets.every((s) => s.plannedLoadGrams === null && s.plannedReps === null)).toBe(
      true,
    );

    replaceWorkoutExercise(db, id, press);
    exercise = firstExercise(db, workoutId);
    expect(exercise.exerciseName).toBe('Supino reto com halteres');
    expect(exercise.originalExerciseName).toBe(A1_EXERCISES[0]);
  });

  it('refuses to replace an exercise that already has a done set', () => {
    const { db, workoutId } = setup();
    const exercise = firstExercise(db, workoutId);
    completeSet(db, exercise.sets[0]!.id, work, start + minute);

    expectValidation(
      () => replaceWorkoutExercise(db, exercise.id, exerciseId(db, 'Agachamento livre')),
      'Este exercício já tem séries feitas e não pode ser trocado.',
    );

    const after = firstExercise(db, workoutId);
    expect(after.exerciseName).toBe(A1_EXERCISES[0]);
    expect(after.originalExerciseName).toBeNull();
    expect(after.sets[1]?.plannedLoadGrams).toBe(80_000);
  });

  it('appends exercises with two pending work sets each', () => {
    const { db, workoutId } = setup();
    const squat = exerciseId(db, 'Agachamento livre');
    const press = exerciseId(db, 'Supino reto com halteres');

    addWorkoutExercises(db, workoutId, [squat, press]);

    const exercises = getWorkout(db, workoutId)?.exercises ?? [];
    expect(exercises.map((e) => e.exerciseName)).toEqual([
      ...A1_EXERCISES,
      'Agachamento livre',
      'Supino reto com halteres',
    ]);
    for (const added of exercises.slice(4)) {
      expect(added.skipped).toBe(false);
      expect(added.sets).toHaveLength(2);
      expect(
        added.sets.every(
          (s) =>
            s.kind === 'work' &&
            !s.planned &&
            s.plannedLoadGrams === null &&
            s.plannedReps === null &&
            s.loadGrams === null &&
            s.reps === null &&
            s.completedAt === null,
        ),
      ).toBe(true);
    }
  });

  it('remembers the exercise the user is on', () => {
    const { db, workoutId } = setup();

    setCurrentPosition(db, workoutId, 2);

    expect(getWorkout(db, workoutId)?.currentPosition).toBe(2);
  });
});
