import { applyParts, toggleExtra } from '@/domain/techniques/ops';
import type { Technique } from '@/domain/techniques/types';
import type { RoutineDraft } from '@/domain/routines/types';
import { exerciseDraft, routineDraft, seededDb, exerciseId } from '@/testing/routineFixtures';
import { launchTestPastWorkout, startTestWorkout } from '@/testing/workoutFixtures';

import type { Db } from '../types';
import { setsWork } from '@/domain/analysis/work';

import { listWorkSetsBetween } from './analysisQueries';
import { saveRoutine } from './routines';
import { workOfWorkouts } from './workoutQueries';
import { finishWorkout, pauseWorkout } from './workoutLifecycle';
import { completePart, correctPart, separateGroupToday, setSetTechnique } from './workoutParts';
import { applyWorkoutEdits, completeSet, getWorkout, replaceWorkoutExercise } from './workouts';

const T0 = new Date(2026, 11, 9, 7, 0).getTime();

function dropSet(): Technique {
  const technique = applyParts(null, 'drop_set', {
    plannedLoadGrams: 60000,
    plannedReps: 8,
    loadGrams: null,
    reps: null,
  });
  const loads = [60000, 47500, 35000];
  const reps = [8, 6, 5];
  return {
    ...technique,
    parts: {
      ...technique.parts!,
      items: technique.parts!.items.map((part, index) => ({
        ...part,
        plannedLoadGrams: loads[index] ?? null,
        plannedReps: reps[index] ?? null,
      })),
    },
  };
}

/** "Ficha T": leg press with a warm-up and a drop set, then a bi-set of two exercises. */
function routineWithTechniques(db: Db): string {
  const base = routineDraft(db);
  const draft: RoutineDraft = {
    ...base,
    name: 'Ficha T',
    variations: [
      {
        name: null,
        exercises: [
          exerciseDraft(db, 'Leg press 45°', [
            { kind: 'warmup', loadGrams: 20000, reps: 12 },
            { kind: 'work', loadGrams: 60000, reps: 8, technique: dropSet() },
          ]),
          { ...exerciseDraft(db, 'Remada curvada com barra'), group: { key: 1, kind: 'bi_set' } },
          { ...exerciseDraft(db, 'Puxada alta pela frente'), group: { key: 1, kind: 'bi_set' } },
        ],
      },
    ],
  };
  return saveRoutine(db, { draft }).id;
}

function start(db: Db) {
  const routineId = routineWithTechniques(db);
  const id = startTestWorkout(db, { routineId, now: T0 });
  const workout = getWorkout(db, id)!;
  const set = workout.exercises[0]!.sets[1]!;
  return { id, routineId, workout, setId: set.id };
}

const setOf = (db: Db, workoutId: string, exercise = 0, index = 1) =>
  getWorkout(db, workoutId)!.exercises[exercise]!.sets[index]!;

describe('a workout with techniques and groups', () => {
  it('starts with every part pending and the planned summary', () => {
    const db = seededDb();
    const { workout } = start(db);
    const set = workout.exercises[0]!.sets[1]!;
    expect(set.technique?.parts?.items.map((part) => part.completedAt)).toEqual([null, null, null]);
    expect(set).toMatchObject({ plannedLoadGrams: 60000, plannedReps: 19, completedAt: null });
    expect(workout.exercises[0]!.sets[0]!.technique).toBeNull();
    expect(workout.exercises[1]!.group).toEqual({ key: 1, kind: 'bi_set' });
    expect(workout.exercises[0]!.group).toBeNull();
  });

  it('concludes the parts one by one and is done with the last', () => {
    const db = seededDb();
    const { id, setId } = start(db);
    completePart(db, setId, 0, { loadGrams: 60000, reps: 8 }, T0 + 60_000);
    expect(setOf(db, id)).toMatchObject({ reps: 8, loadGrams: 60000, completedAt: null });
    completePart(db, setId, 1, { loadGrams: 47500, reps: 6 }, T0 + 70_000);
    expect(setOf(db, id).reps).toBe(14);
    completePart(db, setId, 2, { loadGrams: 35000, reps: 5 }, T0 + 80_000);
    expect(setOf(db, id)).toMatchObject({ reps: 19, completedAt: T0 + 80_000 });
    expect(getWorkout(db, id)!.lastSetAt).toBe(T0 + 80_000);
  });

  it('leaves a part already done alone', () => {
    const db = seededDb();
    const { id, setId } = start(db);
    completePart(db, setId, 0, { loadGrams: 60000, reps: 8 }, T0 + 60_000);
    completePart(db, setId, 0, { loadGrams: 10000, reps: 1 }, T0 + 61_000);
    expect(setOf(db, id).technique?.parts?.items[0]).toMatchObject({
      loadGrams: 60000,
      reps: 8,
      completedAt: T0 + 60_000,
    });
  });

  it('refuses a part while the workout is paused', () => {
    const db = seededDb();
    const { id, setId } = start(db);
    pauseWorkout(db, id, T0 + 10_000);
    expect(() => completePart(db, setId, 0, { loadGrams: 60000, reps: 8 }, T0 + 20_000)).toThrow(
      'O treino está pausado.',
    );
  });

  it('refuses completeSet on a set with parts', () => {
    const db = seededDb();
    const { setId } = start(db);
    expect(() => completeSet(db, setId, { kind: 'work', loadGrams: 60000, reps: 8 })).toThrow();
  });

  it('corrects a done part', () => {
    const db = seededDb();
    const { id, setId } = start(db);
    completePart(db, setId, 0, { loadGrams: 60000, reps: 8 }, T0 + 60_000);
    correctPart(db, setId, 0, { loadGrams: 62500, reps: 9 });
    expect(setOf(db, id)).toMatchObject({ loadGrams: 62500, reps: 9 });
    expect(setOf(db, id).technique?.parts?.items[0]?.completedAt).toBe(T0 + 60_000);
  });

  it('turns parts on and off over a done plain set and gives its numbers back', () => {
    const db = seededDb();
    const { id } = start(db);
    const plain = setOf(db, id, 1, 1);
    completeSet(db, plain.id, { kind: 'work', loadGrams: 50000, reps: 10 }, T0 + 30_000);
    const technique = applyParts(null, 'rest_pause', {
      plannedLoadGrams: plain.plannedLoadGrams,
      plannedReps: plain.plannedReps,
      loadGrams: 50000,
      reps: 10,
    });
    setSetTechnique(db, plain.id, technique, T0 + 40_000);
    const on = setOf(db, id, 1, 1);
    expect(on.technique?.parts?.items[0]).toMatchObject({
      loadGrams: 50000,
      reps: 10,
      completedAt: T0 + 30_000,
    });
    // a part still to do: the set is open again
    expect(on.completedAt).toBeNull();
    setSetTechnique(db, plain.id, null, T0 + 50_000);
    expect(setOf(db, id, 1, 1)).toMatchObject({
      loadGrams: 50000,
      reps: 10,
      completedAt: T0 + 30_000,
      technique: null,
    });
  });

  it('keeps an extra without touching the numbers of a plain set', () => {
    const db = seededDb();
    const { id } = start(db);
    const plain = setOf(db, id, 1, 1);
    setSetTechnique(db, plain.id, toggleExtra(null, 'partials'));
    expect(setOf(db, id, 1, 1)).toMatchObject({
      plannedLoadGrams: plain.plannedLoadGrams,
      plannedReps: plain.plannedReps,
    });
    expect(setOf(db, id, 1, 1).technique?.extras).toHaveLength(1);
  });

  it('ends the set at a part concluded with 0 repetitions, keeping that part', () => {
    const db = seededDb();
    const { id, setId } = start(db);
    completePart(db, setId, 0, { loadGrams: 60000, reps: 8 }, T0 + 60_000);
    completePart(db, setId, 1, { loadGrams: 47500, reps: 0 }, T0 + 90_000);
    const set = setOf(db, id);
    expect(set.technique?.parts?.items.map((part) => part.reps)).toEqual([8, 0]);
    expect(set).toMatchObject({ reps: 8, completedAt: T0 + 90_000 });
    expect(getWorkout(db, id)!.lastSetAt).toBe(T0 + 90_000);
  });

  it('refuses 0 repetitions on the first part', () => {
    const db = seededDb();
    const { setId } = start(db);
    expect(() => completePart(db, setId, 0, { loadGrams: 60000, reps: 0 }, T0 + 60_000)).toThrow(
      'A primeira parte precisa de pelo menos 1 repetição.',
    );
  });

  it('ends a workout with a set of one part done of three as a done set of one part', () => {
    const db = seededDb();
    const { id, setId } = start(db);
    completePart(db, setId, 0, { loadGrams: 60000, reps: 8 }, T0 + 60_000);
    finishWorkout(db, id);
    const set = setOf(db, id);
    expect(set.technique?.parts?.items).toHaveLength(1);
    expect(set).toMatchObject({ reps: 8, completedAt: T0 + 60_000 });
  });

  it('keeps the group on a swap and dissolves it when a member is taken off', () => {
    const db = seededDb();
    const { id, workout } = start(db);
    const member = workout.exercises[1]!;
    replaceWorkoutExercise(db, member.id, exerciseId(db, 'Rosca direta com barra'));
    expect(getWorkout(db, id)!.exercises[1]!.group).toEqual({ key: 1, kind: 'bi_set' });
    applyWorkoutEdits(
      db,
      id,
      workout.exercises
        .filter((_, index) => index !== 2)
        .map((exercise) => ({
          workoutExerciseId: exercise.id,
          exerciseId: getWorkout(db, id)!.exercises.find((e) => e.id === exercise.id)!.exerciseId,
        })),
    );
    expect(getWorkout(db, id)!.exercises.every((exercise) => exercise.group === null)).toBe(true);
  });

  it('separates a group for today only', () => {
    const db = seededDb();
    const { id } = start(db);
    separateGroupToday(db, id, 1);
    expect(getWorkout(db, id)!.exercises.every((exercise) => exercise.group === null)).toBe(true);
  });

  it('copies techniques and groups into a workout launched for a past day', () => {
    const db = seededDb();
    const routineId = routineWithTechniques(db);
    const id = launchTestPastWorkout(db, { routineId, date: '2026-12-01', today: '2026-12-09' });
    const workout = getWorkout(db, id)!;
    expect(workout.exercises[0]!.sets[1]!.technique?.parts?.kind).toBe('drop_set');
    expect(workout.exercises[1]!.group).toEqual({ key: 1, kind: 'bi_set' });
  });

  it('gives the same work in the week volume and in the workout analysis', () => {
    const db = seededDb();
    const { id, setId } = start(db);
    completePart(db, setId, 0, { loadGrams: 60000, reps: 8 }, T0 + 60_000);
    completePart(db, setId, 1, { loadGrams: 47500, reps: 6 }, T0 + 70_000);
    completePart(db, setId, 2, { loadGrams: 35000, reps: 5 }, T0 + 80_000);
    finishWorkout(db, id);
    const date = getWorkout(db, id)!.date;
    const expected = 60000 * 8 + 47500 * 6 + 35000 * 5;
    expect(workOfWorkouts(db, [id]).get(id)).toBe(expected);
    expect(setsWork(listWorkSetsBetween(db, date, date))).toBe(expected);
  });
});
