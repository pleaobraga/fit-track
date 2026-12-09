import { eq } from 'drizzle-orm';

import { workoutExercises } from '@/db/schema';
import { A1_EXERCISES, exerciseId, seededDb } from '@/testing/routineFixtures';
import { startTestWorkout } from '@/testing/workoutFixtures';

import { ValidationError, type Db } from '../types';
import { finishWorkout } from './workoutLifecycle';
import {
  applyWorkoutEdits,
  completeSet,
  getWorkout,
  setCurrentPosition,
  setExerciseSkipped,
  type WorkoutEditRow,
} from './workouts';

type Row = WorkoutEditRow;

const start = new Date(2026, 10, 30, 18, 0).getTime();

function setup() {
  const db = seededDb();
  const workoutId = startTestWorkout(db, { now: start });
  return { db, workoutId };
}

function workoutOf(db: Db, workoutId: string) {
  const workout = getWorkout(db, workoutId);
  if (!workout) throw new Error('No workout');
  return workout;
}

/** The workout's four exercises as edit rows, in their current order. */
function fourRows(db: Db, workoutId: string): [Row, Row, Row, Row] {
  const rows = workoutOf(db, workoutId).exercises.map((exercise): Row => ({
    workoutExerciseId: exercise.id,
    exerciseId: exercise.exerciseId,
  }));
  const [a, b, c, d] = rows;
  if (rows.length !== 4 || !a || !b || !c || !d) throw new Error('Expected four exercises');
  return [a, b, c, d];
}

/** The item at `index`; fails the test instead of giving undefined. */
function at<T>(items: T[], index: number): T {
  const item = items[index];
  if (item === undefined) throw new Error(`No item at ${index}`);
  return item;
}

function names(db: Db, workoutId: string): string[] {
  return workoutOf(db, workoutId).exercises.map((exercise) => exercise.exerciseName);
}

function markFirstWorkSetDone(db: Db, workoutId: string, index: number): void {
  const set = at(workoutOf(db, workoutId).exercises, index).sets.find((s) => s.kind === 'work');
  if (!set) throw new Error('No work set');
  completeSet(db, set.id, { kind: 'work', loadGrams: 80_000, reps: 10 }, start + 60_000);
}

function expectValidation(action: () => void, field: string, message: string): void {
  let caught: unknown;
  try {
    action();
  } catch (error) {
    caught = error;
  }
  expect(caught).toBeInstanceOf(ValidationError);
  expect((caught as ValidationError).field).toBe(field);
  expect((caught as ValidationError).message).toBe(message);
}

describe('applyWorkoutEdits', () => {
  it('rewrites the order and keeps done sets and the skip with their exercise', () => {
    const { db, workoutId } = setup();
    markFirstWorkSetDone(db, workoutId, 0);
    setExerciseSkipped(db, at(workoutOf(db, workoutId).exercises, 2).id, true);
    const before = workoutOf(db, workoutId);
    const [a, b, c, d] = fourRows(db, workoutId);

    applyWorkoutEdits(db, workoutId, [c, a, d, b]);

    const after = workoutOf(db, workoutId);
    expect(after.exercises.map((e) => e.id)).toEqual([c, a, d, b].map((r) => r.workoutExerciseId));
    // Each exercise keeps its own sets (ids, done state) and its skip.
    for (const exercise of after.exercises) {
      const old = before.exercises.find((e) => e.id === exercise.id);
      expect(exercise).toEqual(old);
    }
    expect(at(after.exercises, 1).sets.filter((s) => s.completedAt !== null)).toHaveLength(1);
    expect(at(after.exercises, 0).skipped).toBe(true);
  });

  it('keeps the exercise in progress when it moves, and when others move around it', () => {
    const { db, workoutId } = setup();
    setCurrentPosition(db, workoutId, 1);
    const [a, b, c, d] = fourRows(db, workoutId);

    // The exercise in progress goes to the end.
    applyWorkoutEdits(db, workoutId, [a, c, d, b]);
    let workout = workoutOf(db, workoutId);
    expect(workout.currentPosition).toBe(3);
    expect(at(workout.exercises, workout.currentPosition).id).toBe(b.workoutExerciseId);

    // Others move around it: it stays the same exercise, at its new number.
    applyWorkoutEdits(db, workoutId, [d, c, a, b]);
    workout = workoutOf(db, workoutId);
    expect(at(workout.exercises, workout.currentPosition).id).toBe(b.workoutExerciseId);

    // Another one moves from after it to before it.
    applyWorkoutEdits(db, workoutId, [b, d, c, a]);
    workout = workoutOf(db, workoutId);
    expect(workout.currentPosition).toBe(0);
    expect(at(workout.exercises, workout.currentPosition).id).toBe(b.workoutExerciseId);
  });

  it('follows the exercise shown as in progress when the stored current one is skipped and moved', () => {
    const { db, workoutId } = setup();
    // The workout stopped on the first exercise, which was skipped: the screen shows the second.
    setExerciseSkipped(db, at(workoutOf(db, workoutId).exercises, 0).id, true);
    const [a, b, c, d] = fourRows(db, workoutId);

    applyWorkoutEdits(db, workoutId, [c, a, d, b], b.workoutExerciseId);

    const workout = workoutOf(db, workoutId);
    expect(workout.currentPosition).toBe(3);
    expect(at(workout.exercises, workout.currentPosition).id).toBe(b.workoutExerciseId);
  });

  it('moves from the stored row when no exercise in progress is given', () => {
    const { db, workoutId } = setup();
    setCurrentPosition(db, workoutId, 1);
    const [a, b, c, d] = fourRows(db, workoutId);

    applyWorkoutEdits(db, workoutId, [a, c, d, b]);

    expect(workoutOf(db, workoutId).currentPosition).toBe(3);
  });

  it('finds the current exercise by its index in the list, as the app reads it, not by the stored position number', () => {
    const { db, workoutId } = setup();
    const [a, b, c, d] = fourRows(db, workoutId);
    // Positions with a gap: 0, 1, 3, 4. The app reads exercises[2], the third one.
    for (const [row, position] of [
      [c, 3],
      [d, 4],
    ] as const) {
      db.update(workoutExercises)
        .set({ position })
        .where(eq(workoutExercises.id, row.workoutExerciseId ?? ''))
        .run();
    }
    setCurrentPosition(db, workoutId, 2);

    applyWorkoutEdits(db, workoutId, [a, c, b, d]);

    const workout = workoutOf(db, workoutId);
    expect(at(workout.exercises, workout.currentPosition).id).toBe(c.workoutExerciseId);
  });

  it('falls back to the neighbours when the exercise in progress given was removed', () => {
    const { db, workoutId } = setup();
    const [a, b, c, d] = fourRows(db, workoutId);

    applyWorkoutEdits(db, workoutId, [a, c, d], b.workoutExerciseId);

    const workout = workoutOf(db, workoutId);
    expect(at(workout.exercises, workout.currentPosition).id).toBe(c.workoutExerciseId);
  });

  it('swaps, removes and adds in one save', () => {
    const { db, workoutId } = setup();
    const [a, b, c, d] = fourRows(db, workoutId);
    const squat = exerciseId(db, 'Agachamento livre');
    const bench = exerciseId(db, 'Supino reto com halteres');
    const incline = exerciseId(db, 'Supino inclinado com halteres');

    applyWorkoutEdits(db, workoutId, [
      { workoutExerciseId: null, exerciseId: bench },
      { ...c, exerciseId: squat },
      a,
      { workoutExerciseId: null, exerciseId: incline },
      d,
    ]);

    const after = workoutOf(db, workoutId);
    expect(after.exercises.map((e) => e.exerciseName)).toEqual([
      'Supino reto com halteres',
      'Agachamento livre',
      A1_EXERCISES[0],
      'Supino inclinado com halteres',
      A1_EXERCISES[3],
    ]);
    // Swapped: remembers the original and clears the planned values of its sets.
    expect(at(after.exercises, 1).originalExerciseName).toBe(A1_EXERCISES[2]);
    expect(at(after.exercises, 1).id).toBe(c.workoutExerciseId);
    expect(at(after.exercises, 1).sets.map((s) => s.kind)).toEqual(['warmup', 'work', 'work']);
    expect(at(after.exercises, 1).sets.every((s) => s.plannedLoadGrams === null)).toBe(true);
    // Removed: b is gone with its sets.
    expect(after.exercises.some((e) => e.id === b.workoutExerciseId)).toBe(false);
    // Added: two pending work sets, not planned.
    for (const index of [0, 3]) {
      expect(at(after.exercises, index).originalExerciseName).toBeNull();
      expect(at(after.exercises, index).sets).toHaveLength(2);
      expect(at(after.exercises, index).sets.every((s) => s.kind === 'work' && !s.planned)).toBe(
        true,
      );
      expect(at(after.exercises, index).sets.every((s) => s.completedAt === null)).toBe(true);
    }
  });

  it('keeps the first original across swaps made in later saves', () => {
    const { db, workoutId } = setup();
    const rows = fourRows(db, workoutId);
    applyWorkoutEdits(db, workoutId, [
      { ...rows[0], exerciseId: exerciseId(db, 'Agachamento livre') },
      ...rows.slice(1),
    ]);
    applyWorkoutEdits(db, workoutId, [
      { ...rows[0], exerciseId: exerciseId(db, 'Supino reto com halteres') },
      ...rows.slice(1),
    ]);
    const first = at(workoutOf(db, workoutId).exercises, 0);
    expect(first.exerciseName).toBe('Supino reto com halteres');
    expect(first.originalExerciseName).toBe(A1_EXERCISES[0]);
  });

  it('moves the exercise in progress to the next one when it is removed, or the previous when it was last', () => {
    const { db, workoutId } = setup();
    const [a, , c, d] = fourRows(db, workoutId);

    // In progress is b (1); it is removed: c, which came after it, takes over, now at 1.
    setCurrentPosition(db, workoutId, 1);
    applyWorkoutEdits(db, workoutId, [a, c, d]);
    let workout = workoutOf(db, workoutId);
    expect(workout.currentPosition).toBe(1);
    expect(at(workout.exercises, 1).id).toBe(c.workoutExerciseId);

    // In progress is the last one (d, at 2); it is removed: the previous one, c, takes over.
    setCurrentPosition(db, workoutId, 2);
    applyWorkoutEdits(db, workoutId, [a, c]);
    workout = workoutOf(db, workoutId);
    expect(workout.currentPosition).toBe(1);
    expect(at(workout.exercises, 1).id).toBe(c.workoutExerciseId);

    // Removed together with the ones right after it: the next one that stays, even if further on.
    const { db: db2, workoutId: id2 } = setup();
    const [a2, , , d2] = fourRows(db2, id2);
    setCurrentPosition(db2, id2, 1);
    applyWorkoutEdits(db2, id2, [d2, a2]);
    const workout2 = workoutOf(db2, id2);
    expect(at(workout2.exercises, workout2.currentPosition).id).toBe(d2.workoutExerciseId);
  });

  it('takes the previous one that stays when nothing stays after the one in progress', () => {
    const { db, workoutId } = setup();
    const [a, b] = fourRows(db, workoutId);
    setCurrentPosition(db, workoutId, 2);
    // c (in progress) and d go; b was the last that stayed before c in the old order, even
    // though the new order puts a after it.
    applyWorkoutEdits(db, workoutId, [b, a]);
    const workout = workoutOf(db, workoutId);
    expect(workout.currentPosition).toBe(0);
    expect(at(workout.exercises, 0).id).toBe(b.workoutExerciseId);
  });

  it('continues from the right exercise after the app is reopened', () => {
    const { db, workoutId } = setup();
    const [a, b, c, d] = fourRows(db, workoutId);
    setCurrentPosition(db, workoutId, 2);
    applyWorkoutEdits(db, workoutId, [c, d, a, b]);

    // A fresh read, as the app does after reopening.
    const reopened = workoutOf(db, workoutId);
    expect(reopened.currentPosition).toBe(0);
    expect(at(reopened.exercises, reopened.currentPosition).id).toBe(c.workoutExerciseId);
  });

  it('refuses to remove or swap an exercise with a done set, writing nothing', () => {
    const { db, workoutId } = setup();
    markFirstWorkSetDone(db, workoutId, 1);
    setCurrentPosition(db, workoutId, 2);
    const before = workoutOf(db, workoutId);
    const [a, b, c, d] = fourRows(db, workoutId);
    const squat = exerciseId(db, 'Agachamento livre');

    // Other edits come first in the list, so a late refusal would leave them half done.
    expectValidation(
      () => applyWorkoutEdits(db, workoutId, [{ ...a, exerciseId: squat }, d, c]),
      'exercise',
      'Este exercício já tem séries feitas e não pode ser tirado.',
    );
    expect(workoutOf(db, workoutId)).toEqual(before);

    expectValidation(
      () =>
        applyWorkoutEdits(db, workoutId, [
          d,
          { ...b, exerciseId: squat },
          c,
          a,
          { workoutExerciseId: null, exerciseId: squat },
        ]),
      'exercise',
      'Este exercício já tem séries feitas e não pode ser trocado.',
    );
    expect(workoutOf(db, workoutId)).toEqual(before);
  });

  it('leaves the workout exactly as it was when a late step fails', () => {
    const { db, workoutId } = setup();
    setCurrentPosition(db, workoutId, 1);
    const before = workoutOf(db, workoutId);
    const [a, , c, d] = fourRows(db, workoutId);
    const squat = exerciseId(db, 'Agachamento livre');

    // The removal, the swap and the reorder go through; the add fails on an unknown exercise.
    expect(() =>
      applyWorkoutEdits(db, workoutId, [
        d,
        { ...c, exerciseId: squat },
        { workoutExerciseId: null, exerciseId: 'no-such-exercise' },
        a,
      ]),
    ).toThrow();

    expect(workoutOf(db, workoutId)).toEqual(before);
    expect(names(db, workoutId)).toEqual(A1_EXERCISES);
  });

  it('refuses to leave the workout without exercises, and an ended workout', () => {
    const { db, workoutId } = setup();
    const before = workoutOf(db, workoutId);
    expectValidation(
      () => applyWorkoutEdits(db, workoutId, []),
      'exercises',
      'O treino precisa de pelo menos um exercício.',
    );
    expect(workoutOf(db, workoutId)).toEqual(before);

    const rows = fourRows(db, workoutId);
    markFirstWorkSetDone(db, workoutId, 0);
    expect(finishWorkout(db, workoutId)).not.toBe('discarded');
    const ended = workoutOf(db, workoutId);
    expectValidation(
      () => applyWorkoutEdits(db, workoutId, [rows[1], rows[0], rows[2], rows[3]]),
      'workout',
      'Este treino já foi encerrado.',
    );
    expect(workoutOf(db, workoutId)).toEqual(ended);
  });

  it('refuses an exercise of another workout and a repeated one, writing nothing', () => {
    const { db, workoutId: otherId } = setup();
    markFirstWorkSetDone(db, otherId, 0);
    finishWorkout(db, otherId);
    const workoutId = startTestWorkout(db, { now: new Date(2026, 11, 2, 18, 0).getTime() });
    const mine = fourRows(db, workoutId);
    const theirs = fourRows(db, otherId);
    const before = workoutOf(db, workoutId);
    const otherBefore = workoutOf(db, otherId);

    expect(() => applyWorkoutEdits(db, workoutId, [mine[1], theirs[0], mine[0]])).toThrow(
      /is not in workout/i,
    );
    expect(() => applyWorkoutEdits(db, workoutId, [mine[0], mine[0], mine[1]])).toThrow(/twice/i);
    expect(workoutOf(db, workoutId)).toEqual(before);
    expect(workoutOf(db, otherId)).toEqual(otherBefore);
  });
});

describe('applyWorkoutEdits with groups (mockup 245)', () => {
  it('writes the group of every row, an added one included, and keeps a group not given', () => {
    const { db, workoutId } = setup();
    const [a, b, c, d] = fourRows(db, workoutId);
    const squat = exerciseId(db, 'Agachamento livre');
    applyWorkoutEdits(db, workoutId, [
      { ...a, group: null },
      { ...c, group: { key: 1, kind: 'bi_set' } },
      { ...b, group: { key: 1, kind: 'bi_set' } },
      d,
      { workoutExerciseId: null, exerciseId: squat, group: null },
    ]);
    const groups = workoutOf(db, workoutId).exercises.map((item) => item.group?.kind ?? null);
    expect(groups).toEqual([null, 'bi_set', 'bi_set', null, null]);

    // A row with no `group` keeps what is stored.
    const rows = workoutOf(db, workoutId).exercises.map((item): Row => ({
      workoutExerciseId: item.id,
      exerciseId: item.exerciseId,
    }));
    applyWorkoutEdits(db, workoutId, rows);
    expect(workoutOf(db, workoutId).exercises.map((item) => item.group?.kind ?? null)).toEqual(
      groups,
    );
  });

  it('dissolves a group left with one member', () => {
    const { db, workoutId } = setup();
    const [a, b, c, d] = fourRows(db, workoutId);
    applyWorkoutEdits(db, workoutId, [
      { ...a, group: { key: 1, kind: 'bi_set' } },
      { ...b, group: null },
      c,
      d,
    ]);
    expect(workoutOf(db, workoutId).exercises.every((item) => (item.group ?? null) === null)).toBe(
      true,
    );
  });
});
