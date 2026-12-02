import { count, eq } from 'drizzle-orm';

import {
  A1_EXERCISES,
  exerciseDraft,
  exerciseId,
  saveTestRoutine,
  seededDb,
  workSet,
} from '@/testing/routineFixtures';
import { startTestWorkout } from '@/testing/workoutFixtures';
import { workoutTitle } from '@/domain/workouts/titles';

import { exercises, workoutExercises, workouts, workoutSets } from '../schema';
import { ValidationError, type Db } from '../types';
import { setExerciseLoadType } from './exercises';
import { registerAbsence } from './planning';
import { createPlace, renamePlace } from './places';
import { archiveRoutine, getRoutineDraft, saveRoutine } from './routines';
import { updateSettings } from './settings';
import { closeStaleWorkout, deleteWorkout, finishWorkout, reopenWorkout } from './workoutLifecycle';
import {
  completeSet,
  getActiveWorkout,
  getWorkout,
  nextVariationIndex,
  startWorkout,
  variationDueOn,
  type StartWorkoutInput,
} from './workouts';

const at = new Date(2026, 10, 30, 18, 42).getTime();
const nextDay = new Date(2026, 11, 1, 18, 42).getTime();

function finish(db: Db, id: string, status: 'completed' | 'incomplete' = 'completed'): void {
  db.update(workouts).set({ status, endedAt: at }).where(eq(workouts.id, id)).run();
}

function rowCount(db: Db, table: typeof workouts | typeof workoutExercises | typeof workoutSets) {
  return db.select({ total: count() }).from(table).get()?.total ?? 0;
}

describe('startWorkout', () => {
  it('stores the number alone as the label of a routine that is not "Ficha X", which old workouts do not have', () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db, {
      name: 'Peito e costas',
      variations: [
        { exercises: [exerciseDraft(db, 'Voador')] },
        { exercises: [exerciseDraft(db, 'Voador')] },
      ],
    });
    const id = startTestWorkout(db, { routineId, now: at });

    const workout = getWorkout(db, id);
    expect(workout?.variationLabel).toBe('1');
    expect(workoutTitle(workout as NonNullable<typeof workout>)).toBe('Peito e costas, variação 1');

    // A workout stored before the label was shortened keeps its title.
    db.update(workouts)
      .set({ variationLabel: 'Peito e costas 1' })
      .where(eq(workouts.id, id))
      .run();
    const old = getWorkout(db, id);
    expect(workoutTitle(old as NonNullable<typeof old>)).toBe(
      'Peito e costas, variação Peito e costas 1',
    );
  });

  it('copies the variation into the workout: exercises in order, sets with planned values', () => {
    const db = seededDb();
    const id = startTestWorkout(db, { now: at });

    const workout = getWorkout(db, id);
    expect(workout?.exercises.map((e) => e.exerciseName)).toEqual(A1_EXERCISES);
    const [first] = workout?.exercises ?? [];
    expect(first?.sets).toHaveLength(3);
    expect(first?.sets.map((s) => [s.kind, s.planned, s.plannedLoadGrams, s.plannedReps])).toEqual([
      ['warmup', true, 20000, 12],
      ['work', true, 80000, 10],
      ['work', true, 80000, 10],
    ]);
    expect(first?.sets.every((s) => s.loadGrams === null && s.reps === null)).toBe(true);
    expect(first?.sets.every((s) => s.completedAt === null)).toBe(true);
    expect(first?.skipped).toBe(false);
    expect(first?.originalExerciseName).toBeNull();
    expect(workout?.exercises.map((e) => e.groupName)).toEqual([
      'Quadríceps',
      'Costas',
      'Costas',
      'Bíceps',
    ]);
  });

  it('stores the routine name, version, variation label and count', () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    const id = startTestWorkout(db, { routineId, variationIndex: 1, now: at });

    expect(getWorkout(db, id)).toMatchObject({
      routineId,
      routineName: 'Ficha A',
      routineVersion: 1,
      variationIndex: 1,
      variationLabel: 'A2',
      variationCount: 2,
    });
  });

  it('uses the routine rest time, or the default from settings when the routine has none', () => {
    const db = seededDb();
    updateSettings(db, { defaultRestSeconds: 150 });
    const own = startTestWorkout(db, { now: at });
    expect(getWorkout(db, own)?.restSeconds).toBe(60);
    finish(db, own);

    const routineId = saveTestRoutine(db, { name: 'Ficha B', restSeconds: null });
    const fallback = startTestWorkout(db, { routineId, now: nextDay });
    expect(getWorkout(db, fallback)?.restSeconds).toBe(150);
  });

  it('estimates the duration from the set count', () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db, { restSeconds: 90 });
    const id = startWorkout(
      db,
      {
        routineId,
        variationIndex: 0,
        exercises: [
          {
            exerciseId: exerciseId(db, 'Voador'),
            originalExerciseId: null,
            sets: [workSet, workSet],
          },
          {
            exerciseId: exerciseId(db, 'Rosca direta com barra'),
            originalExerciseId: null,
            sets: [workSet, workSet],
          },
        ],
      },
      at,
    ).id;

    // 4 sets x 60 s + 3 rests x 90 s
    expect(getWorkout(db, id)?.estimatedSeconds).toBe(510);
  });

  it('starts in progress, at position 0, with the local date of the start', () => {
    const db = seededDb();
    const late = new Date(2026, 10, 30, 23, 59).getTime();
    const id = startTestWorkout(db, { now: late });

    expect(getWorkout(db, id)).toMatchObject({
      status: 'in_progress',
      currentPosition: 0,
      date: '2026-11-30',
      startedAt: late,
      endedAt: null,
      pausedAt: null,
      segmentStartedAt: late,
      elapsedMs: 0,
      lastSetAt: null,
      elapsedAtLastSetMs: 0,
    });
    expect(getActiveWorkout(db)?.id).toBe(id);
  });

  describe('measure of each exercise', () => {
    function makeTimed(db: Db, name: string): string {
      const id = exerciseId(db, name);
      db.update(exercises).set({ measure: 'time' }).where(eq(exercises.id, id)).run();
      return id;
    }

    it('copies the measure of each exercise and the planned seconds into a started workout', () => {
      const db = seededDb();
      const routineId = saveTestRoutine(db);
      const plank = makeTimed(db, 'Rosca direta com barra');
      const id = startWorkout(
        db,
        {
          routineId,
          variationIndex: 0,
          exercises: [
            {
              exerciseId: exerciseId(db, 'Leg press 45°'),
              originalExerciseId: null,
              // a stray `seconds` on a repetitions exercise is not copied
              sets: [{ kind: 'work', loadGrams: 80000, reps: 10, seconds: 30 }],
            },
            {
              exerciseId: plank,
              originalExerciseId: null,
              // a stray `reps` on a timed exercise is not copied either
              sets: [
                { kind: 'work', loadGrams: 5000, reps: 12, seconds: 45 },
                { kind: 'work', loadGrams: null, reps: null, seconds: null },
                { kind: 'work', loadGrams: null, reps: null },
              ],
            },
          ],
        },
        at,
      ).id;

      const [reps, timed] = getWorkout(db, id)?.exercises ?? [];
      expect(reps?.sets[0]).toMatchObject({
        measure: 'reps',
        plannedReps: 10,
        plannedSeconds: null,
        seconds: null,
      });
      expect(timed?.defaultMeasure).toBe('time');
      expect(
        timed?.sets.map((s) => [s.measure, s.plannedLoadGrams, s.plannedReps, s.plannedSeconds]),
      ).toEqual([
        ['time', 5000, null, 45],
        ['time', null, null, null],
        ['time', null, null, null],
      ]);
      expect(timed?.sets.every((s) => s.reps === null && s.seconds === null)).toBe(true);
    });

    it('takes the measure of the exercise swapped in on the review screen', () => {
      const db = seededDb();
      const routineId = saveTestRoutine(db);
      const swapped = makeTimed(db, 'Voador');
      const id = startWorkout(
        db,
        {
          routineId,
          variationIndex: 0,
          exercises: [
            {
              exerciseId: swapped,
              originalExerciseId: exerciseId(db, 'Leg press 45°'),
              sets: [{ kind: 'work', loadGrams: 80000, reps: 10, seconds: 40 }],
            },
          ],
        },
        at,
      ).id;

      const [first] = getWorkout(db, id)?.exercises ?? [];
      expect(first?.sets[0]).toMatchObject({
        measure: 'time',
        plannedReps: null,
        plannedSeconds: 40,
      });
    });

    it('starts a routine of repetitions exactly as before: reps measure, no seconds', () => {
      const db = seededDb();
      const id = startTestWorkout(db, { now: at });
      const sets = getWorkout(db, id)?.exercises.flatMap((e) => e.sets) ?? [];
      expect(sets.length).toBeGreaterThan(0);
      expect(
        sets.every((s) => s.measure === 'reps' && s.plannedSeconds === null && s.seconds === null),
      ).toBe(true);
      expect(sets.every((s) => s.plannedReps !== null)).toBe(true);
    });
  });

  describe('load type of each exercise', () => {
    it('copies the load type of each exercise into a started workout, and gives swapped and added exercises their own', () => {
      const db = seededDb();
      const routineId = saveTestRoutine(db);
      const legPress = exerciseId(db, 'Leg press 45°');
      const swappedIn = exerciseId(db, 'Voador');
      setExerciseLoadType(db, legPress, 'per_side');
      setExerciseLoadType(db, swappedIn, 'per_side');

      const id = startWorkout(
        db,
        {
          routineId,
          variationIndex: 0,
          exercises: [
            // planned 80 kg, copied as it is: it is a number that means the type of the exercise
            { exerciseId: legPress, originalExerciseId: null, sets: [workSet, workSet] },
            {
              exerciseId: swappedIn,
              originalExerciseId: exerciseId(db, 'Remada curvada com barra'),
              sets: [workSet],
            },
            {
              exerciseId: exerciseId(db, 'Rosca direta com barra'),
              originalExerciseId: null,
              sets: [workSet],
            },
          ],
        },
        at,
      ).id;

      const [perSide, swapped, total] = getWorkout(db, id)?.exercises ?? [];
      expect(perSide?.defaultLoadType).toBe('per_side');
      expect(perSide?.sets.map((s) => [s.plannedLoadGrams, s.loadType])).toEqual([
        [80_000, 'per_side'],
        [80_000, 'per_side'],
      ]);
      expect(swapped?.sets.map((s) => [s.plannedLoadGrams, s.loadType])).toEqual([
        [80_000, 'per_side'],
      ]);
      expect(total?.defaultLoadType).toBe('total');
      expect(total?.sets.map((s) => [s.plannedLoadGrams, s.loadType])).toEqual([[80_000, 'total']]);
    });

    it('starts a routine of total loads exactly as before', () => {
      const db = seededDb();
      const id = startTestWorkout(db, { now: at });
      const sets = getWorkout(db, id)?.exercises.flatMap((e) => e.sets) ?? [];
      expect(sets.length).toBeGreaterThan(0);
      expect(sets.every((s) => s.loadType === 'total')).toBe(true);
      expect(sets.map((s) => s.plannedLoadGrams).slice(0, 3)).toEqual([20_000, 80_000, 80_000]);
    });
  });

  it('refuses an empty exercise list, a second workout in progress, and an archived routine', () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    const input: StartWorkoutInput = {
      routineId,
      variationIndex: 0,
      exercises: [
        {
          exerciseId: exerciseId(db, 'Voador'),
          originalExerciseId: null,
          sets: [{ kind: 'work', loadGrams: 10000, reps: 10 }],
        },
      ],
    };

    expect(() => startWorkout(db, { ...input, exercises: [] }, at)).toThrow(
      new ValidationError('exercises', 'O treino precisa de pelo menos um exercício.'),
    );

    expect(() => startWorkout(db, { ...input, routineId: 'nope' }, at)).toThrow(
      'Esta ficha não está disponível.',
    );

    startWorkout(db, input, at);
    expect(() => startWorkout(db, input, at)).toThrow(ValidationError);
    expect(() => startWorkout(db, input, at)).toThrow('Já existe um treino em andamento.');

    const active = getActiveWorkout(db);
    if (!active) throw new Error('fixture');
    finish(db, active.id);
    archiveRoutine(db, routineId);
    expect(() => startWorkout(db, input, nextDay)).toThrow(ValidationError);
    expect(() => startWorkout(db, input, nextDay)).toThrow('Esta ficha não está disponível.');
    expect(rowCount(db, workouts)).toBe(1);
  });

  it('writes nothing when the start fails half way', () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    const sets = [{ kind: 'work' as const, loadGrams: 10000, reps: 10 }];

    expect(() =>
      startWorkout(
        db,
        {
          routineId,
          variationIndex: 0,
          exercises: [
            { exerciseId: exerciseId(db, 'Voador'), originalExerciseId: null, sets },
            { exerciseId: 'does-not-exist', originalExerciseId: null, sets },
          ],
        },
        at,
      ),
    ).toThrow();

    expect(rowCount(db, workouts)).toBe(0);
    expect(rowCount(db, workoutExercises)).toBe(0);
    expect(rowCount(db, workoutSets)).toBe(0);
    expect(getActiveWorkout(db)).toBeNull();
  });
});

describe('nextVariationIndex', () => {
  it('alternates variations: none → 0, after A1 → 1, after A2 → 0', () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    expect(nextVariationIndex(db, routineId, 2)).toBe(0);

    const first = startTestWorkout(db, { routineId, variationIndex: 0, now: at });
    finish(db, first);
    expect(nextVariationIndex(db, routineId, 2)).toBe(1);

    const second = startTestWorkout(db, { routineId, variationIndex: 1, now: nextDay });
    finish(db, second);
    expect(nextVariationIndex(db, routineId, 2)).toBe(0);
  });

  it('counts an incomplete workout for the alternation, but not the one in progress', () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    const first = startTestWorkout(db, { routineId, variationIndex: 0, now: at });
    finish(db, first, 'incomplete');
    expect(nextVariationIndex(db, routineId, 2)).toBe(1);

    startTestWorkout(db, { routineId, variationIndex: 1, now: nextDay });
    expect(nextVariationIndex(db, routineId, 2)).toBe(1);
  });

  it('looks only at the workouts of that routine', () => {
    const db = seededDb();
    const other = saveTestRoutine(db, { name: 'Ficha B' });
    const routineId = saveTestRoutine(db);
    finish(db, startTestWorkout(db, { routineId: other, now: at }));
    expect(nextVariationIndex(db, routineId, 2)).toBe(0);
  });
});

describe('variationDueOn', () => {
  const dayAt = (dayOfMonth: number) => new Date(2026, 10, dayOfMonth, 18).getTime();

  it('follows the last workout before the day, not the last one there is', () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    finish(db, startTestWorkout(db, { routineId, variationIndex: 0, now: dayAt(20) }));
    finish(db, startTestWorkout(db, { routineId, variationIndex: 1, now: dayAt(27) }));

    expect(variationDueOn(db, routineId, 2, '2026-11-18')).toBe(0);
    expect(variationDueOn(db, routineId, 2, '2026-11-20')).toBe(0);
    expect(variationDueOn(db, routineId, 2, '2026-11-25')).toBe(1);
    expect(variationDueOn(db, routineId, 2, '2026-11-28')).toBe(0);
    expect(nextVariationIndex(db, routineId, 2)).toBe(0);
  });

  it('counts an incomplete workout, and looks only at the workouts of that routine', () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    const other = saveTestRoutine(db, { name: 'Ficha B' });
    finish(
      db,
      startTestWorkout(db, { routineId, variationIndex: 0, now: dayAt(20) }),
      'incomplete',
    );
    finish(db, startTestWorkout(db, { routineId: other, variationIndex: 1, now: dayAt(22) }));

    expect(variationDueOn(db, routineId, 2, '2026-11-25')).toBe(1);
    expect(variationDueOn(db, other, 2, '2026-11-21')).toBe(0);
  });
});

describe('getWorkout', () => {
  it('keeps the workout unchanged after the routine is edited', () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    const id = startTestWorkout(db, { routineId, now: at });
    finish(db, id);
    const before = getWorkout(db, id);

    const stored = getRoutineDraft(db, routineId)?.draft;
    if (!stored) throw new Error('fixture');
    const [exercise] = stored.variations[0]?.exercises ?? [];
    if (!exercise) throw new Error('fixture');
    saveRoutine(db, {
      id: routineId,
      draft: {
        ...stored,
        name: 'Ficha Nova',
        variations: [
          {
            exercises: [{ ...exercise, sets: [{ kind: 'work', loadGrams: 5000, reps: 5 }] }],
          },
        ],
      },
    });

    const after = getWorkout(db, id);
    expect(after).toEqual(before);
    expect(after?.routineName).toBe('Ficha A');
    expect(after?.routineVersion).toBe(1);
    expect(after?.exercises).toHaveLength(4);
    expect(after?.exercises[0]?.sets.map((s) => s.plannedLoadGrams)).toEqual([20000, 80000, 80000]);
  });

  it('reads the current name and group of each exercise, and the original one after a swap', () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    const swapped = exerciseId(db, 'Voador');
    const id = startWorkout(
      db,
      {
        routineId,
        variationIndex: 0,
        exercises: [
          {
            exerciseId: swapped,
            originalExerciseId: exerciseId(db, 'Leg press 45°'),
            sets: [{ kind: 'work', loadGrams: 10000, reps: 10 }],
          },
          {
            exerciseId: exerciseId(db, 'Rosca direta com barra'),
            originalExerciseId: null,
            sets: [],
          },
        ],
      },
      at,
    ).id;

    const [first, second] = getWorkout(db, id)?.exercises ?? [];
    expect(first).toMatchObject({
      exerciseId: swapped,
      exerciseName: 'Voador',
      groupName: 'Peito',
      originalExerciseName: 'Leg press 45°',
    });
    expect(second).toMatchObject({
      exerciseName: 'Rosca direta com barra',
      groupName: 'Bíceps',
      originalExerciseName: null,
    });
  });

  it('reads the measure of each set and the current measure of its exercise', () => {
    const db = seededDb();
    const id = startTestWorkout(db, { now: at });
    const first = getWorkout(db, id)?.exercises[0];
    expect(first?.defaultMeasure).toBe('reps');
    expect(first?.sets[0]).toMatchObject({
      measure: 'reps',
      plannedSeconds: null,
      seconds: null,
    });

    db.update(exercises)
      .set({ measure: 'time' })
      .where(eq(exercises.id, first?.exerciseId ?? ''))
      .run();
    db.update(workoutSets)
      .set({ measure: 'time', plannedSeconds: 60, seconds: 50, reps: null })
      .where(eq(workoutSets.id, first?.sets[0]?.id ?? ''))
      .run();

    const reread = getWorkout(db, id)?.exercises[0];
    expect(reread?.defaultMeasure).toBe('time');
    expect(reread?.sets[0]).toMatchObject({
      measure: 'time',
      plannedSeconds: 60,
      seconds: 50,
      reps: null,
    });
    expect(reread?.sets[1]?.measure).toBe('reps');
  });

  it('reads the load type of each set and the one the exercise has now', () => {
    const db = seededDb();
    const id = startTestWorkout(db, { now: at });
    const workout = getWorkout(db, id);
    const first = workout?.exercises[0];
    expect(workout?.exercises.every((exercise) => exercise.defaultLoadType === 'total')).toBe(true);
    expect(
      workout?.exercises
        .flatMap((exercise) => exercise.sets)
        .every((set) => set.loadType === 'total'),
    ).toBe(true);

    db.update(exercises)
      .set({ loadType: 'per_side' })
      .where(eq(exercises.id, first?.exerciseId ?? ''))
      .run();
    db.update(workoutSets)
      .set({ loadType: 'per_side' })
      .where(eq(workoutSets.id, first?.sets[0]?.id ?? ''))
      .run();

    const reread = getWorkout(db, id);
    expect(reread?.exercises[0]?.defaultLoadType).toBe('per_side');
    expect(reread?.exercises[0]?.sets.map((set) => set.loadType)).toEqual([
      'per_side',
      ...(first?.sets.slice(1).map(() => 'total') ?? []),
    ]);
    expect(reread?.exercises.slice(1).map((exercise) => exercise.defaultLoadType)).toEqual(
      (workout?.exercises.slice(1) ?? []).map(() => 'total'),
    );
    expect(
      reread?.exercises
        .slice(1)
        .flatMap((exercise) => exercise.sets.map((set) => set.loadType))
        .every((type) => type === 'total'),
    ).toBe(true);
  });

  it('returns null for an unknown workout and no active workout when none runs', () => {
    const db = seededDb();
    expect(getWorkout(db, 'nope')).toBeNull();
    expect(getActiveWorkout(db)).toBeNull();
  });
});

describe('only one workout per day', () => {
  const day = (dayOfMonth: number, hour = 18) => new Date(2026, 10, dayOfMonth, hour).getTime();

  function startInput(db: Db, routineId: string): StartWorkoutInput {
    return {
      routineId,
      variationIndex: 0,
      exercises: [
        {
          exerciseId: exerciseId(db, 'Voador'),
          originalExerciseId: null,
          sets: [{ kind: 'work', loadGrams: 10000, reps: 10 }],
        },
      ],
    };
  }

  function doOneSet(db: Db, workoutId: string, when: number): void {
    const set = getWorkout(db, workoutId)?.exercises[0]?.sets[0];
    if (!set) throw new Error('fixture');
    completeSet(db, set.id, { kind: set.kind, loadGrams: 10000, reps: 10 }, when);
  }

  it('refuses a start on a day that already has a workout, in any status', () => {
    for (const status of ['completed', 'incomplete'] as const) {
      const db = seededDb();
      const routineId = saveTestRoutine(db);
      finish(db, startTestWorkout(db, { routineId, now: day(30, 8) }), status);

      const error = (() => {
        try {
          startWorkout(db, startInput(db, routineId), day(30, 20));
        } catch (thrown) {
          return thrown;
        }
        return undefined;
      })();
      expect(error).toBeInstanceOf(ValidationError);
      expect((error as ValidationError).message).toBe('Você já fez um treino hoje.');
      expect(rowCount(db, workouts)).toBe(1);
    }
  });

  it('checks the workout in progress first, with its own message', () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    startWorkout(db, startInput(db, routineId), day(30, 8));

    expect(() => startWorkout(db, startInput(db, routineId), day(30, 20))).toThrow(
      'Já existe um treino em andamento.',
    );
  });

  it('checks the day before the routine is available', () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    finish(db, startTestWorkout(db, { routineId, now: day(30, 8) }));

    expect(() =>
      startWorkout(db, { ...startInput(db, routineId), routineId: 'nope' }, day(30, 20)),
    ).toThrow('Você já fez um treino hoje.');
  });

  it('lets another day start, and an absence does not block the day', () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    finish(db, startTestWorkout(db, { routineId, now: day(29, 8) }));
    registerAbsence(db, '2026-11-30', routineId, '2026-11-30');

    expect(() => startWorkout(db, startInput(db, routineId), day(30, 20))).not.toThrow();
    expect(rowCount(db, workouts)).toBe(2);
  });

  it("lets today's own workout be continued, and one of another day be reopened", () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    const older = startTestWorkout(db, { routineId, now: day(29, 8) });
    doOneSet(db, older, day(29, 8) + 60_000);
    finishWorkout(db, older);
    const today = startTestWorkout(db, { routineId, now: day(30, 8) });
    doOneSet(db, today, day(30, 8) + 60_000);
    finishWorkout(db, today);

    reopenWorkout(db, older, day(30, 9));
    expect(getWorkout(db, older)?.status).toBe('in_progress');
    finishWorkout(db, older);
    reopenWorkout(db, today, day(30, 10));
    expect(getWorkout(db, today)?.status).toBe('in_progress');
  });

  it('frees the day when the workout is deleted, or ended with no set done', () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    const first = startTestWorkout(db, { routineId, now: day(30, 8) });
    doOneSet(db, first, day(30, 8) + 60_000);
    finishWorkout(db, first);
    deleteWorkout(db, first);

    const second = startTestWorkout(db, { routineId, now: day(30, 9) });
    expect(finishWorkout(db, second)).toBe('discarded');

    const third = startTestWorkout(db, { routineId, now: day(30, 10) });
    expect(getWorkout(db, third)?.status).toBe('in_progress');
  });

  it('frees the day when a forgotten workout with no set done is closed', () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    startTestWorkout(db, { routineId, now: day(29, 8) });
    expect(closeStaleWorkout(db, day(30, 8))).toBe('discarded');

    expect(() => startWorkout(db, startInput(db, routineId), day(29, 20))).not.toThrow();
  });
});

describe('the place of a workout', () => {
  it('starts a workout at the chosen place, and without place when none is given', () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    const place = createPlace(db, 'Smart Fit Centro');

    const at1 = startTestWorkout(db, { routineId, now: at, placeId: place.id });
    finish(db, at1);
    const without = startTestWorkout(db, { routineId, now: nextDay });

    expect(getWorkout(db, at1)).toMatchObject({ placeId: place.id, placeName: 'Smart Fit Centro' });
    expect(getWorkout(db, without)).toMatchObject({ placeId: null, placeName: null });
    expect(getActiveWorkout(db)?.placeName).toBeNull();
  });

  it('starts without place when the place is null', () => {
    const db = seededDb();

    const id = startTestWorkout(db, { now: at, placeId: null });

    expect(getWorkout(db, id)).toMatchObject({ placeId: null, placeName: null });
  });

  it('refuses to start a workout at a place that does not exist, writing nothing', () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    const stored = getRoutineDraft(db, routineId);
    const variation = stored?.draft.variations[0];
    if (!variation) throw new Error('Variation not found');
    const input: StartWorkoutInput = {
      routineId,
      variationIndex: 0,
      placeId: 'nowhere',
      exercises: variation.exercises.map((exercise) => ({
        exerciseId: exercise.exerciseId,
        originalExerciseId: null,
        sets: exercise.sets,
      })),
    };

    let thrown: unknown;
    try {
      startWorkout(db, input, at);
    } catch (error) {
      thrown = error;
    }

    expect(thrown).toBeInstanceOf(ValidationError);
    expect((thrown as ValidationError).field).toBe('place');
    expect((thrown as ValidationError).message).toBe('Este local não está disponível.');
    expect(rowCount(db, workouts)).toBe(0);
    expect(rowCount(db, workoutExercises)).toBe(0);
    expect(rowCount(db, workoutSets)).toBe(0);
  });

  it('reads the new name of the place of a workout after it is renamed', () => {
    const db = seededDb();
    const place = createPlace(db, 'Smart Fit Centro');
    const id = startTestWorkout(db, { now: at, placeId: place.id });

    renamePlace(db, place.id, 'Smart Fit Norte');

    expect(getWorkout(db, id)?.placeName).toBe('Smart Fit Norte');
    expect(getActiveWorkout(db)?.placeName).toBe('Smart Fit Norte');
  });
});
