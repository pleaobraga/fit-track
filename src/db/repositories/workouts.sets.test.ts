import { count, eq } from 'drizzle-orm';

import { A1_EXERCISES, exerciseId, seededDb } from '@/testing/routineFixtures';
import { startTestWorkout } from '@/testing/workoutFixtures';

import { exercises, workoutExercises, workouts, workoutSets } from '../schema';
import { ValidationError, type Db } from '../types';
import { getExercise, setExerciseLoadType } from './exercises';
import { finishWorkout } from './workoutLifecycle';
import {
  addCompletedSet,
  applyWorkoutEdits,
  addWorkoutExercises,
  completeSet,
  correctSet,
  getWorkout,
  removeSet,
  replaceWorkoutExercise,
  setCurrentPosition,
  setExerciseSkipped,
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

describe('correctSet and removeSet', () => {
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

  it('removes a pending or a done set and closes the gap; refuses the last set', () => {
    const { db, workoutId } = setup();
    const exercise = firstExercise(db, workoutId);
    const [warmup, first, second] = exercise.sets.map((s) => s.id);
    const positionsOf = () =>
      db
        .select({ position: workoutSets.position })
        .from(workoutSets)
        .where(eq(workoutSets.workoutExerciseId, exercise.id))
        .orderBy(workoutSets.position)
        .all()
        .map((row) => row.position);

    completeSet(db, warmup!, work, start + minute);
    removeSet(db, warmup!);
    expect(firstExercise(db, workoutId).sets.map((s) => s.id)).toEqual([first, second]);
    expect(positionsOf()).toEqual([0, 1]);

    removeSet(db, second!);
    expect(firstExercise(db, workoutId).sets.map((s) => s.id)).toEqual([first]);
    expect(positionsOf()).toEqual([0]);

    expectValidation(() => removeSet(db, first!), 'O exercício precisa de pelo menos uma série.');
    expect(firstExercise(db, workoutId).sets.map((s) => s.id)).toEqual([first]);
  });

  it('removes a done set of a running workout without moving its clock', () => {
    const { db, workoutId } = setup();
    const [warmup, first] = setIds(db, workoutId);
    completeSet(db, warmup!, work, start + 5 * minute);
    completeSet(db, first!, work, start + 9 * minute);
    removeSet(db, first!);

    const workout = getWorkout(db, workoutId);
    expect(firstExercise(db, workoutId).sets.map((s) => s.id)).not.toContain(first);
    expect(workout?.lastSetAt).toBe(start + 9 * minute);
    expect(workout?.elapsedAtLastSetMs).toBe(9 * minute);
    expect(workout?.status).toBe('in_progress');
  });

  it('removes a done set of an ended workout, keeping its status, start, end and duration', () => {
    const { db, workoutId } = setup();
    const [warmup, first] = setIds(db, workoutId);
    completeSet(db, warmup!, work, start + 5 * minute);
    completeSet(db, first!, work, start + 9 * minute);
    finishWorkout(db, workoutId);
    const before = getWorkout(db, workoutId);

    removeSet(db, first!);

    const workout = getWorkout(db, workoutId);
    expect(firstExercise(db, workoutId).sets.map((s) => s.id)).not.toContain(first);
    expect(workout).toMatchObject({
      status: before?.status,
      startedAt: before?.startedAt,
      endedAt: before?.endedAt,
      elapsedMs: before?.elapsedMs,
      lastSetAt: before?.lastSetAt,
      elapsedAtLastSetMs: before?.elapsedAtLastSetMs,
    });
    expect(workout?.status).not.toBe('in_progress');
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

describe('sets measured by time', () => {
  const timed = (seconds: number, loadGrams = 0): SetValues => ({
    kind: 'work',
    measure: 'time',
    loadGrams,
    seconds,
  });

  function makeTimed(db: Db, name: string): string {
    const id = exerciseId(db, name);
    db.update(exercises).set({ measure: 'time' }).where(eq(exercises.id, id)).run();
    return id;
  }

  it('keeps storing repetitions for a call without a measure', () => {
    const { db, workoutId } = setup();
    const [warmup, first, second] = setIds(db, workoutId);

    completeSet(db, warmup!, work, start + minute);
    completeSet(db, first!, { ...work, measure: 'reps' }, start + 2 * minute);
    const added = addCompletedSet(
      db,
      firstExercise(db, workoutId).id,
      { ...work, index: 3 },
      start + 3 * minute,
    );
    completeSet(db, second!, timed(30), start + 4 * minute);
    correctSet(db, second!, work);

    const sets = firstExercise(db, workoutId).sets;
    expect(sets).toHaveLength(4);
    for (const set of sets) {
      expect(set).toMatchObject({ measure: 'reps', loadGrams: 82_500, reps: 8, seconds: null });
    }
    expect(sets[3]?.id).toBe(added.id);
    const row = db.select().from(workoutSets).where(eq(workoutSets.id, warmup!)).get();
    expect(row).toMatchObject({ measure: 'reps', plannedSeconds: null, seconds: null, reps: 8 });
  });

  it('completes a timed set with its seconds and no repetitions', () => {
    const { db, workoutId } = setup();
    const [warmup] = setIds(db, workoutId);

    completeSet(db, warmup!, timed(45, 5_000), start + 5 * minute);

    expect(firstExercise(db, workoutId).sets[0]).toMatchObject({
      kind: 'work',
      measure: 'time',
      loadGrams: 5_000,
      seconds: 45,
      reps: null,
      completedAt: start + 5 * minute,
      plannedReps: 12,
    });
    const workout = getWorkout(db, workoutId);
    expect(workout?.lastSetAt).toBe(start + 5 * minute);
  });

  it('completes one set by time in an exercise by repetitions, leaving the others as they were', () => {
    const { db, workoutId } = setup();
    const [warmup, first, second] = setIds(db, workoutId);
    completeSet(db, warmup!, work, start + minute);

    completeSet(db, first!, timed(60), start + 2 * minute);

    const sets = firstExercise(db, workoutId).sets;
    expect(sets[0]).toMatchObject({ measure: 'reps', reps: 8, seconds: null });
    expect(sets[1]).toMatchObject({ measure: 'time', reps: null, seconds: 60, loadGrams: 0 });
    expect(sets[2]).toMatchObject({
      measure: 'reps',
      reps: null,
      seconds: null,
      completedAt: null,
      plannedReps: 10,
    });
    expect(sets[2]?.id).toBe(second);
  });

  it('adds an extra timed set and corrects a set from time to repetitions', () => {
    const { db, workoutId } = setup();
    const [warmup, first] = setIds(db, workoutId);
    completeSet(db, warmup!, work, start + minute);

    const added = addCompletedSet(
      db,
      firstExercise(db, workoutId).id,
      { ...timed(90, 2_000), index: 1 },
      start + 2 * minute,
    );

    let sets = firstExercise(db, workoutId).sets;
    expect(sets.map((s) => s.id)).toEqual([warmup, added.id, first, sets[3]?.id]);
    expect(sets[1]).toMatchObject({
      measure: 'time',
      loadGrams: 2_000,
      seconds: 90,
      reps: null,
      planned: false,
      completedAt: start + 2 * minute,
    });

    correctSet(db, added.id, { kind: 'work', loadGrams: 10_000, reps: 12 });
    sets = firstExercise(db, workoutId).sets;
    expect(sets[1]).toMatchObject({
      measure: 'reps',
      loadGrams: 10_000,
      reps: 12,
      seconds: null,
      completedAt: start + 2 * minute,
    });

    correctSet(db, added.id, timed(30, 10_000));
    expect(firstExercise(db, workoutId).sets[1]).toMatchObject({
      measure: 'time',
      reps: null,
      seconds: 30,
    });
  });

  it('refuses seconds out of the limits: "Carga ou tempo inválidos."', () => {
    const { db, workoutId } = setup();
    const [warmup, first] = setIds(db, workoutId);
    const message = 'Carga ou tempo inválidos.';

    for (const values of [
      timed(0),
      timed(6000),
      timed(-5),
      timed(45.5),
      timed(Number.NaN),
      timed(45, -1),
      timed(45, 999_901),
      timed(45, 1000.5),
    ]) {
      expectValidation(() => completeSet(db, warmup!, values, start + minute), message);
    }
    expect(firstExercise(db, workoutId).sets[0]?.completedAt).toBeNull();
    expectValidation(
      () =>
        addCompletedSet(
          db,
          firstExercise(db, workoutId).id,
          { ...timed(6000), index: 0 },
          start + minute,
        ),
      message,
    );
    completeSet(db, first!, work, start + minute);
    expectValidation(() => correctSet(db, first!, timed(0)), message);
    expect(firstExercise(db, workoutId).sets[1]).toMatchObject({ measure: 'reps', reps: 8 });

    completeSet(db, warmup!, timed(1), start + 2 * minute);
    correctSet(db, warmup!, timed(5999));
    expect(firstExercise(db, workoutId).sets[0]).toMatchObject({ measure: 'time', seconds: 5999 });
  });

  it('gives swapped and added exercises the measure of their exercise, also through applyWorkoutEdits', () => {
    const { db, workoutId } = setup();
    const plank = makeTimed(db, 'Voador');
    const crunch = makeTimed(db, 'Supino reto com halteres');
    const squat = exerciseId(db, 'Agachamento livre');
    const [a, b, c, d] = getWorkout(db, workoutId)?.exercises ?? [];

    // Swap and add by the single-exercise calls.
    replaceWorkoutExercise(db, a!.id, plank);
    addWorkoutExercises(db, workoutId, [crunch, squat]);
    let after = getWorkout(db, workoutId)?.exercises ?? [];
    expect(after[0]?.sets.map((s) => [s.measure, s.plannedReps, s.plannedSeconds])).toEqual([
      ['time', null, null],
      ['time', null, null],
      ['time', null, null],
    ]);
    expect(after[4]?.sets.map((s) => s.measure)).toEqual(['time', 'time']);
    expect(after[5]?.sets.map((s) => s.measure)).toEqual(['reps', 'reps']);

    // A swap back to repetitions: the sets follow the new exercise and lose planned seconds.
    db.update(workoutSets)
      .set({ plannedSeconds: 40 })
      .where(eq(workoutSets.workoutExerciseId, a!.id))
      .run();
    replaceWorkoutExercise(db, a!.id, squat);
    after = getWorkout(db, workoutId)?.exercises ?? [];
    expect(after[0]?.sets.every((s) => s.measure === 'reps' && s.plannedSeconds === null)).toBe(
      true,
    );

    // The same rule through the single transaction of the review screen.
    db.update(workoutSets)
      .set({ plannedSeconds: 30 })
      .where(eq(workoutSets.workoutExerciseId, b!.id))
      .run();
    applyWorkoutEdits(db, workoutId, [
      { workoutExerciseId: null, exerciseId: crunch },
      { workoutExerciseId: b!.id, exerciseId: plank },
      { workoutExerciseId: c!.id, exerciseId: c!.exerciseId },
      { workoutExerciseId: d!.id, exerciseId: squat },
      { workoutExerciseId: null, exerciseId: squat },
    ]);
    after = getWorkout(db, workoutId)?.exercises ?? [];
    expect(after.map((e) => e.sets.map((s) => s.measure))).toEqual([
      ['time', 'time'],
      ['time', 'time', 'time'],
      ['reps', 'reps', 'reps'],
      ['reps', 'reps', 'reps'],
      ['reps', 'reps'],
    ]);
    expect(after[1]?.sets.every((s) => s.plannedSeconds === null)).toBe(true);
  });
});

describe('load type of a set', () => {
  const legPress = (db: Db) => exerciseId(db, 'Leg press 45°');

  function setById(db: Db, workoutId: string, setId: string) {
    const found = getWorkout(db, workoutId)
      ?.exercises.flatMap((e) => e.sets)
      .find((s) => s.id === setId);
    if (!found) throw new Error('No set');
    return found;
  }

  it('records a set with the load type given, else with the one the exercise has now', () => {
    const { db, workoutId } = setup();
    const [first, second, third] = setIds(db, workoutId);
    setExerciseLoadType(db, legPress(db), 'per_side');

    // none given: the exercise's type now, not the one the row was born with
    expect(setById(db, workoutId, first!).loadType).toBe('total');
    completeSet(db, first!, work, start + minute);
    expect(setById(db, workoutId, first!)).toMatchObject({
      loadGrams: 82_500,
      loadType: 'per_side',
    });

    // given: the given one wins over the exercise's
    completeSet(db, second!, { ...work, loadType: 'total' }, start + 2 * minute);
    expect(setById(db, workoutId, second!)).toMatchObject({ loadGrams: 82_500, loadType: 'total' });

    // an extra set: the same two rules
    const added = addCompletedSet(db, firstExercise(db, workoutId).id, { ...work, index: 3 });
    expect(setById(db, workoutId, added.id).loadType).toBe('per_side');
    const addedTotal = addCompletedSet(db, firstExercise(db, workoutId).id, {
      ...work,
      loadType: 'total',
      index: 4,
    });
    expect(setById(db, workoutId, addedTotal.id).loadType).toBe('total');

    // the set left pending keeps the type it was born with
    expect(setById(db, workoutId, third!).loadType).toBe('total');
  });

  it('leaves the planned load of a set alone when it is recorded the other way', () => {
    const { db, workoutId } = setup();
    const [, second] = setIds(db, workoutId);
    expect(setById(db, workoutId, second!).plannedLoadGrams).toBe(80_000);

    completeSet(db, second!, { kind: 'work', loadGrams: 40_000, reps: 10, loadType: 'per_side' });

    expect(setById(db, workoutId, second!)).toMatchObject({
      plannedLoadGrams: 80_000,
      loadGrams: 40_000,
      loadType: 'per_side',
    });
  });

  it('corrects only the load type of a done set, without converting its load nor touching the exercise', () => {
    const { db, workoutId } = setup();
    const [first] = setIds(db, workoutId);
    completeSet(db, first!, { kind: 'warmup', loadGrams: 20_000, reps: 12 }, start + minute);
    const before = setById(db, workoutId, first!);

    correctSet(db, first!, { kind: 'warmup', loadGrams: 20_000, reps: 12, loadType: 'per_side' });

    expect(setById(db, workoutId, first!)).toMatchObject({
      loadGrams: 20_000,
      loadType: 'per_side',
      plannedLoadGrams: before.plannedLoadGrams,
      completedAt: before.completedAt,
    });
    expect(getExercise(db, legPress(db))?.loadType).toBe('total');
  });

  it('keeps the load type of a done set when a correction does not say it', () => {
    const { db, workoutId } = setup();
    const [first] = setIds(db, workoutId);
    completeSet(
      db,
      first!,
      { kind: 'warmup', loadGrams: 20_000, reps: 12, loadType: 'per_side' },
      start + minute,
    );
    // the exercise is a total load now: the correction still keeps the set's own type
    expect(getExercise(db, legPress(db))?.loadType).toBe('total');

    correctSet(db, first!, { kind: 'warmup', loadGrams: 22_500, reps: 10 });

    expect(setById(db, workoutId, first!)).toMatchObject({
      loadGrams: 22_500,
      loadType: 'per_side',
    });
  });

  it('gives swapped and added exercises the load type of their exercise, also through applyWorkoutEdits', () => {
    const { db, workoutId } = setup();
    const fly = exerciseId(db, 'Voador');
    const squat = exerciseId(db, 'Agachamento livre');
    setExerciseLoadType(db, fly, 'per_side');
    setExerciseLoadType(db, squat, 'per_side');
    const [a, b, c, d] = getWorkout(db, workoutId)?.exercises ?? [];
    const typesOf = () =>
      getWorkout(db, workoutId)?.exercises.map((e) => e.sets.map((s) => s.loadType));

    replaceWorkoutExercise(db, a!.id, fly);
    addWorkoutExercises(db, workoutId, [squat]);
    expect(typesOf()).toEqual([
      ['per_side', 'per_side', 'per_side'],
      ['total', 'total', 'total'],
      ['total', 'total', 'total'],
      ['total', 'total', 'total'],
      ['per_side', 'per_side'],
    ]);

    // swapped to a total exercise again: the rows follow the new exercise
    replaceWorkoutExercise(db, a!.id, a!.exerciseId);
    expect(typesOf()?.[0]).toEqual(['total', 'total', 'total']);

    applyWorkoutEdits(db, workoutId, [
      { workoutExerciseId: null, exerciseId: fly },
      { workoutExerciseId: b!.id, exerciseId: squat },
      { workoutExerciseId: c!.id, exerciseId: c!.exerciseId },
      { workoutExerciseId: d!.id, exerciseId: d!.exerciseId },
    ]);
    expect(typesOf()).toEqual([
      ['per_side', 'per_side'],
      ['per_side', 'per_side', 'per_side'],
      ['total', 'total', 'total'],
      ['total', 'total', 'total'],
    ]);
  });
});
