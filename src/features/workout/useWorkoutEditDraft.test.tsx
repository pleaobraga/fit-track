import { act, renderHook } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import { DbProvider } from '@/db/DbProvider';
import {
  completeSet,
  getWorkout,
  setCurrentPosition,
  setExerciseSkipped,
} from '@/db/repositories/workouts';
import type { Db } from '@/db/types';
import type { Workout } from '@/domain/workouts/types';
import { exerciseId, routineDraft, saveTestRoutine, seededDb } from '@/testing/routineFixtures';
import { startTestWorkout } from '@/testing/workoutFixtures';

import { useWorkoutEditDraft } from './useWorkoutEditDraft';

function wrapperFor(db: Db) {
  return function Wrapper({ children }: { children: ReactNode }) {
    return <DbProvider db={db}>{children}</DbProvider>;
  };
}

function read(db: Db, id: string): Workout {
  const workout = getWorkout(db, id);
  if (!workout) throw new Error(`No workout ${id}`);
  return workout;
}

/** A workout in progress; the first exercise has its warm-up done, the third one is in progress. */
async function setup() {
  const db = seededDb();
  const id = startTestWorkout(db);
  const first = read(db, id).exercises[0]?.sets[0];
  completeSet(db, first?.id ?? '', { kind: 'warmup', loadGrams: 20_000, reps: 12 });
  setCurrentPosition(db, id, 2);
  const workout = read(db, id);
  const hook = await renderHook(() => useWorkoutEditDraft(workout), { wrapper: wrapperFor(db) });
  return { db, id, workout, ...hook };
}

const names = (rows: { exerciseName: string }[]) => rows.map((row) => row.exerciseName);

describe('useWorkoutEditDraft', () => {
  it('starts from the workout, marks done sets and the exercise in progress', async () => {
    const { result, workout } = await setup();
    expect(result.current.editing).toBe(false);
    expect(result.current.rows).toEqual([]);

    await act(async () => result.current.start());

    const { rows } = result.current;
    expect(result.current.editing).toBe(true);
    expect(result.current.changed).toBe(false);
    expect(rows.map((row) => row.key)).toEqual(workout.exercises.map((item) => item.id));
    expect(names(rows)).toEqual(workout.exercises.map((item) => item.exerciseName));
    expect(rows[0]).toMatchObject({
      workoutExerciseId: workout.exercises[0]?.id,
      groupName: 'Quadríceps',
      hasDoneSet: true,
      skipped: false,
      inProgress: false,
    });
    expect(rows[0]?.sets).toEqual([
      { kind: 'warmup', done: true },
      { kind: 'work', done: false },
      { kind: 'work', done: false },
    ]);
    expect(rows.map((row) => row.hasDoneSet)).toEqual([true, false, false, false]);
    expect(rows.map((row) => row.inProgress)).toEqual([false, false, true, false]);
  });

  it('takes the first exercise not skipped as the one in progress when the current one was skipped', async () => {
    const db = seededDb();
    const id = startTestWorkout(db);
    setExerciseSkipped(db, read(db, id).exercises[0]?.id ?? '', true);
    const workout = read(db, id);
    const { result } = await renderHook(() => useWorkoutEditDraft(workout), {
      wrapper: wrapperFor(db),
    });

    await act(async () => result.current.start());

    expect(result.current.rows.map((row) => row.skipped)).toEqual([true, false, false, false]);
    expect(result.current.rows.map((row) => row.inProgress)).toEqual([false, true, false, false]);
  });

  it('moves, swaps, removes and adds in the draft only', async () => {
    const { db, id, workout, result } = await setup();
    const voador = exerciseId(db, 'Voador');
    const squat = exerciseId(db, 'Agachamento livre');
    await act(async () => result.current.start());

    await act(async () => result.current.move(3, 1));
    expect(names(result.current.rows)).toEqual([
      'Leg press 45°',
      'Rosca direta com barra',
      'Remada curvada com barra',
      'Puxada alta pela frente',
    ]);
    expect(result.current.changed).toBe(true);

    const [, , remada] = result.current.rows;
    await act(async () => result.current.replace(remada?.key ?? '', voador));
    expect(result.current.rows[2]).toMatchObject({
      exerciseId: voador,
      exerciseName: 'Voador',
      groupName: 'Peito',
      workoutExerciseId: remada?.workoutExerciseId,
      hasDoneSet: false,
    });
    // The sets stay as they were: only the exercise changes.
    expect(result.current.rows[2]?.sets).toEqual(remada?.sets);

    await act(async () => result.current.remove(result.current.rows[1]?.key ?? ''));
    expect(names(result.current.rows)).toEqual([
      'Leg press 45°',
      'Voador',
      'Puxada alta pela frente',
    ]);

    await act(async () => result.current.add([squat]));
    const added = result.current.rows[3];
    expect(added).toMatchObject({
      key: 'added-0',
      workoutExerciseId: null,
      exerciseId: squat,
      exerciseName: 'Agachamento livre',
      hasDoneSet: false,
      skipped: false,
      inProgress: false,
      sets: [
        { kind: 'work', done: false },
        { kind: 'work', done: false },
      ],
    });

    // Nothing was written.
    expect(read(db, id)).toEqual(workout);
  });

  it('is not changed when a row is swapped and then swapped back, or moved and moved back', async () => {
    const { db, result } = await setup();
    await act(async () => result.current.start());
    const [, second] = result.current.rows;
    const original = second?.exerciseId ?? '';

    await act(async () => result.current.replace(second?.key ?? '', exerciseId(db, 'Voador')));
    expect(result.current.changed).toBe(true);
    await act(async () => result.current.replace(second?.key ?? '', original));
    expect(result.current.changed).toBe(false);

    await act(async () => result.current.move(1, 2));
    await act(async () => result.current.move(2, 1));
    expect(result.current.changed).toBe(false);
  });

  it('refuses to swap or remove a row with a done set, and to remove the last row', async () => {
    const { db, result } = await setup();
    await act(async () => result.current.start());
    const [done] = result.current.rows;

    await act(async () => result.current.replace(done?.key ?? '', exerciseId(db, 'Voador')));
    await act(async () => result.current.remove(done?.key ?? ''));

    expect(result.current.rows[0]).toEqual(done);
    expect(result.current.rows).toHaveLength(4);
    expect(result.current.changed).toBe(false);

    // Three go; the last one standing cannot.
    for (let step = 0; step < 3; step += 1) {
      await act(async () => result.current.remove(result.current.rows[1]?.key ?? ''));
    }
    expect(result.current.rows).toHaveLength(1);
    await act(async () => result.current.remove(result.current.rows[0]?.key ?? ''));
    expect(result.current.rows).toHaveLength(1);
  });

  it('refuses to remove the only row of a workout without a done set', async () => {
    const db = seededDb();
    const id = startTestWorkout(db);
    const workout = read(db, id);
    const { result } = await renderHook(() => useWorkoutEditDraft(workout), {
      wrapper: wrapperFor(db),
    });
    await act(async () => result.current.start());
    for (let step = 0; step < 3; step += 1) {
      await act(async () => result.current.remove(result.current.rows[0]?.key ?? ''));
    }

    await act(async () => result.current.remove(result.current.rows[0]?.key ?? ''));

    expect(names(result.current.rows)).toEqual(['Rosca direta com barra']);
  });

  it('throws for an unknown exercise and changes nothing', async () => {
    const { result } = await setup();
    await act(async () => result.current.start());
    const [, second] = result.current.rows;

    expect(() => result.current.replace(second?.key ?? '', 'missing')).toThrow(/not found/);
    expect(() => result.current.add(['missing'])).toThrow(/not found/);

    expect(result.current.changed).toBe(false);
    expect(result.current.rows).toHaveLength(4);
  });

  it('gives the final rows to save, with null ids for the added ones', async () => {
    const { db, workout, result } = await setup();
    const voador = exerciseId(db, 'Voador');
    const squat = exerciseId(db, 'Agachamento livre');
    await act(async () => result.current.start());
    await act(async () => result.current.move(3, 0));
    await act(async () => result.current.replace(result.current.rows[2]?.key ?? '', voador));
    await act(async () => result.current.add([squat]));

    const ids = workout.exercises.map((item) => item.id);
    expect(result.current.toEdits()).toEqual([
      { workoutExerciseId: ids[3], exerciseId: workout.exercises[3]?.exerciseId, group: null },
      { workoutExerciseId: ids[0], exerciseId: workout.exercises[0]?.exerciseId, group: null },
      { workoutExerciseId: ids[1], exerciseId: voador, group: null },
      { workoutExerciseId: ids[2], exerciseId: workout.exercises[2]?.exerciseId, group: null },
      { workoutExerciseId: null, exerciseId: squat, group: null },
    ]);
  });

  it('discards the draft', async () => {
    const { result } = await setup();
    await act(async () => result.current.start());
    await act(async () => result.current.move(0, 3));
    expect(result.current.changed).toBe(true);

    await act(async () => result.current.discard());

    expect(result.current.editing).toBe(false);
    expect(result.current.rows).toEqual([]);
    expect(result.current.changed).toBe(false);
  });
});

describe('useWorkoutEditDraft with groups (mockup 245 · opção 1)', () => {
  /** "Ficha A" with its 2nd and 3rd exercises in a bi-set. */
  async function grouped() {
    const db = seededDb();
    const draft = routineDraft(db);
    const variation = draft.variations[0]!;
    const routineId = saveTestRoutine(db, {
      ...draft,
      variations: [
        {
          ...variation,
          exercises: variation.exercises.map((exercise, index) =>
            index === 1 || index === 2
              ? { ...exercise, group: { key: 1, kind: 'bi_set' as const } }
              : exercise,
          ),
        },
        ...draft.variations.slice(1),
      ],
    });
    const id = startTestWorkout(db, { routineId });
    const workout = read(db, id);
    const hook = await renderHook(() => useWorkoutEditDraft(workout), { wrapper: wrapperFor(db) });
    await act(async () => hook.result.current.start());
    return { db, workout, ...hook };
  }
  const kinds = (rows: { group: { kind: string } | null }[]) =>
    rows.map((row) => row.group?.kind ?? null);

  it('starts with the groups of the workout', async () => {
    const { result } = await grouped();
    expect(kinds(result.current.rows)).toEqual([null, 'bi_set', 'bi_set', null]);
    expect(result.current.changed).toBe(false);
  });

  it('moves a group whole, and a member dragged away stays with its group', async () => {
    const { result, workout } = await grouped();
    const names0 = names(workout.exercises);
    await act(async () => result.current.moveGroup(1, 4));
    expect(names(result.current.rows)).toEqual([names0[0], names0[3], names0[1], names0[2]]);
    await act(async () => result.current.move(2, 0));
    expect(kinds(result.current.rows)).toEqual(['bi_set', 'bi_set', null, null]);
  });

  it('joins, separates and changes a group, and the change alone counts as changed', async () => {
    const { result } = await grouped();
    await act(async () => result.current.separateGroup(1));
    expect(kinds(result.current.rows)).toEqual([null, null, null, null]);
    expect(result.current.changed).toBe(true);
    await act(async () => result.current.joinExercises([0, 3], 'superset'));
    expect(kinds(result.current.rows)).toEqual(['superset', 'superset', null, null]);
    await act(async () => result.current.setGroupKind(1, 'pre_exhaustion'));
    expect(kinds(result.current.rows)).toEqual(['pre_exhaustion', 'pre_exhaustion', null, null]);
  });

  it('dissolves a bi-set when one of the two is taken out, and gives the groups to save', async () => {
    const { result } = await grouped();
    await act(async () => result.current.remove(result.current.rows[2]!.key));
    expect(kinds(result.current.rows)).toEqual([null, null, null]);
    expect(result.current.toEdits().map((row) => row.group)).toEqual([null, null, null]);
  });

  it('keeps a swapped member in its group', async () => {
    const { db, result } = await grouped();
    await act(async () =>
      result.current.replace(result.current.rows[1]!.key, exerciseId(db, 'Voador')),
    );
    expect(kinds(result.current.rows)).toEqual([null, 'bi_set', 'bi_set', null]);
  });
});
