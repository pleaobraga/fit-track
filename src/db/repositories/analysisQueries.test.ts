import { eq } from 'drizzle-orm';

import { exercises, muscleGroups, workoutSets } from '@/db/schema';
import type { Db } from '@/db/types';
import { finishTestWorkout, type DoneExercise } from '@/testing/analysisFixtures';
import {
  exerciseDraft,
  exerciseId,
  seededDb,
  saveTestRoutine,
  workSet,
} from '@/testing/routineFixtures';
import { launchTestPastWorkout, startTestWorkout } from '@/testing/workoutFixtures';

import {
  getLastRepsSession,
  getMuscleGroupName,
  getWorkoutAnalysis,
  listAnalysisExercises,
  listExerciseSessions,
  listGroupWorkSets,
  listRoutineWorkSets,
  listWorkSetsBetween,
} from './analysisQueries';
import { archiveExercise, saveExercise } from './exercises';
import { createPlace, setWorkoutPlace } from './places';
import { finishWorkout } from './workoutLifecycle';
import {
  addCompletedSet,
  addWorkoutExercises,
  completeSet,
  getWorkout,
  replaceWorkoutExercise,
  setExerciseSkipped,
} from './workouts';

const LEG_PRESS = 'Leg press 45°';
const ROSCA = 'Rosca direta com barra';
const at = (day: number) => new Date(2026, 10, day, 18);

/** Writes the sets of a workout with exactly this recorded load as "each side". */
function markPerSide(db: Db, workoutId: string, loadGrams: number): void {
  const ids = (getWorkout(db, workoutId)?.exercises ?? [])
    .flatMap((exercise) => exercise.sets)
    .filter((set) => set.loadGrams === loadGrams)
    .map((set) => set.id);
  expect(ids.length).toBeGreaterThan(0);
  for (const id of ids) {
    db.update(workoutSets).set({ loadType: 'per_side' }).where(eq(workoutSets.id, id)).run();
  }
}

/** Launches a workout for a past day with the clock fixed on 2026-12-01 at noon. */
function launchPast(db: ReturnType<typeof seededDb>, routineId: string, date: string): string {
  const spy = jest.spyOn(Date, 'now').mockReturnValue(new Date(2026, 11, 1, 12).getTime());
  try {
    return launchTestPastWorkout(db, { routineId, date, today: '2026-12-01' });
  } finally {
    spy.mockRestore();
  }
}

describe('getWorkoutAnalysis', () => {
  it('analyses a workout: the total, per exercise in the order done and per group', () => {
    const db = seededDb();
    const id = finishTestWorkout(db, {
      start: at(24),
      done: [
        {
          exercise: ROSCA,
          sets: [
            { kind: 'warmup', loadGrams: 20_000, reps: 12 },
            { kind: 'work', loadGrams: 30_000, reps: 10 },
            { kind: 'work', loadGrams: 30_000, reps: 8 },
          ],
        },
        {
          exercise: LEG_PRESS,
          sets: [
            { kind: 'warmup', loadGrams: 40_000, reps: 12 },
            { kind: 'work', loadGrams: 100_000, reps: 10 },
            { kind: 'work', loadGrams: 100_000, reps: 10 },
            { kind: 'work', loadGrams: 100_000, reps: 8 },
          ],
        },
      ],
    });

    const analysis = getWorkoutAnalysis(db, id);

    expect(analysis?.workout.id).toBe(id);
    expect(analysis?.work).toBe(540_000 + 2_800_000);
    expect(analysis?.byExercise.map((item) => [item.name, item.work])).toEqual([
      ['Rosca direta com barra', 540_000],
      ['Leg press 45°', 2_800_000],
      ['Remada curvada com barra', 0],
      ['Puxada alta pela frente', 0],
    ]);
    expect(analysis?.byGroup).toEqual([
      { group: 'Bíceps', work: 540_000 },
      { group: 'Quadríceps', work: 2_800_000 },
      { group: 'Costas', work: 0 },
    ]);
    expect(analysis?.hasTimedSets).toBe(false);
  });

  it('doubles the work of a set recorded per side, in the workout and in the previous one', () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    const sets = (warmup: number) => [
      { kind: 'warmup' as const, loadGrams: warmup, reps: 12 },
      work(20_000, 10),
      work(30_000, 10),
    ];
    const previous = finishTestWorkout(db, {
      routineId,
      start: at(20),
      done: [{ exercise: ROSCA, sets: sets(5_000) }],
    });
    const current = finishTestWorkout(db, {
      routineId,
      start: at(24),
      done: [{ exercise: ROSCA, sets: sets(10_000) }],
    });
    markPerSide(db, previous, 20_000);
    markPerSide(db, current, 20_000);
    markPerSide(db, current, 10_000);

    const analysis = getWorkoutAnalysis(db, current);

    // 20 kg a side × 10 + 30 kg total × 10 = 700 kg; the warm-up is never work.
    expect(analysis?.work).toBe(700_000);
    expect(analysis?.byExercise.find((item) => item.name === ROSCA)?.work).toBe(700_000);
    expect(analysis?.byGroup.find((item) => item.group === 'Bíceps')?.work).toBe(700_000);
    expect(analysis?.previousWork).toBe(700_000);
  });

  it('compares with the previous workout of the same routine and variation only', () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    const other = saveTestRoutine(db, { name: 'Ficha B' });
    const set = (loadGrams: number) => [{ kind: 'work' as const, loadGrams, reps: 10 }];
    const make = (
      day: number,
      load: number,
      opts: { routineId: string; variationIndex?: number },
    ) =>
      finishTestWorkout(db, {
        ...opts,
        start: at(day),
        done: [
          {
            exercise: opts.variationIndex === 1 ? 'Agachamento livre' : LEG_PRESS,
            sets: set(load),
          },
        ],
      });
    make(20, 100_000, { routineId });
    make(21, 300_000, { routineId, variationIndex: 1 });
    make(23, 500_000, { routineId: other });
    const current = make(24, 80_000, { routineId });
    const later = make(28, 120_000, { routineId });

    expect(getWorkoutAnalysis(db, current)?.previousWork).toBe(1_000_000);
    expect(getWorkoutAnalysis(db, later)?.previousWork).toBe(800_000);

    // A workout launched afterwards for 2026-11-22 sits before 2026-11-24 by its date.
    const launched = launchPast(db, routineId, '2026-11-22');
    expect(getWorkoutAnalysis(db, current)?.previousWork).toBe(0);
    expect(getWorkoutAnalysis(db, launched)?.previousWork).toBe(1_000_000);
  });

  it('has no previous work the first time a variation is done', () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    finishTestWorkout(db, {
      routineId,
      start: at(20),
      done: [{ exercise: LEG_PRESS, sets: [{ kind: 'work', loadGrams: 100_000, reps: 10 }] }],
    });
    const first = finishTestWorkout(db, {
      routineId,
      variationIndex: 1,
      start: at(24),
      done: [
        { exercise: 'Agachamento livre', sets: [{ kind: 'work', loadGrams: 80_000, reps: 10 }] },
      ],
    });

    expect(getWorkoutAnalysis(db, first)?.previousWork).toBeNull();
  });

  describe('the previous time at the same place', () => {
    const legPress = (db: Db, routineId: string, day: number, loadGrams: number) =>
      finishTestWorkout(db, {
        routineId,
        start: at(day),
        done: [{ exercise: LEG_PRESS, sets: [{ kind: 'work', loadGrams, reps: 10 }] }],
      });

    it('compares the work with the previous time of the variation at the same place', () => {
      const db = seededDb();
      const routineId = saveTestRoutine(db);
      const smartFit = createPlace(db, 'Smart Fit Centro');
      const bluefit = createPlace(db, 'Bluefit Savassi');
      const first = legPress(db, routineId, 20, 100_000);
      const second = legPress(db, routineId, 22, 80_000);
      const third = legPress(db, routineId, 24, 90_000);
      setWorkoutPlace(db, first, smartFit.id);
      setWorkoutPlace(db, second, bluefit.id);
      setWorkoutPlace(db, third, smartFit.id);

      const analysis = getWorkoutAnalysis(db, third);

      expect(analysis?.previousWork).toBe(1_000_000);
      expect(analysis?.firstWhere).toBeNull();
    });

    it('compares a workout without place with the previous one without place', () => {
      const db = seededDb();
      const routineId = saveTestRoutine(db);
      const smartFit = createPlace(db, 'Smart Fit Centro');
      legPress(db, routineId, 20, 100_000);
      const second = legPress(db, routineId, 22, 80_000);
      const third = legPress(db, routineId, 24, 90_000);
      setWorkoutPlace(db, second, smartFit.id);

      const analysis = getWorkoutAnalysis(db, third);

      // The one at Smart Fit in between is not taken: 100 kg × 10 of the first, without place.
      expect(analysis?.previousWork).toBe(1_000_000);
      expect(analysis?.firstWhere).toBeNull();
    });

    it('gives no previous work, and says the variation was done elsewhere, at a place where it never was', () => {
      const db = seededDb();
      const routineId = saveTestRoutine(db);
      const smartFit = createPlace(db, 'Smart Fit Centro');
      const bluefit = createPlace(db, 'Bluefit Savassi');
      const first = legPress(db, routineId, 20, 100_000);
      const second = legPress(db, routineId, 22, 80_000);
      const unplaced = legPress(db, routineId, 24, 90_000);
      setWorkoutPlace(db, first, smartFit.id);
      setWorkoutPlace(db, second, bluefit.id);

      const atBluefit = getWorkoutAnalysis(db, second);
      expect(atBluefit?.previousWork).toBeNull();
      expect(atBluefit?.firstWhere).toBe('place');
      // A workout without place does not take one at a place as its previous time either.
      const without = getWorkoutAnalysis(db, unplaced);
      expect(without?.previousWork).toBeNull();
      expect(without?.firstWhere).toBe('none');
      // The very first workout was done nowhere before.
      const veryFirst = getWorkoutAnalysis(db, first);
      expect(veryFirst?.previousWork).toBeNull();
      expect(veryFirst?.firstWhere).toBeNull();
    });

    it('gives no previous work at a place when the only previous time has no place', () => {
      const db = seededDb();
      const routineId = saveTestRoutine(db);
      const smartFit = createPlace(db, 'Smart Fit Centro');
      legPress(db, routineId, 20, 100_000);
      const second = legPress(db, routineId, 24, 90_000);
      setWorkoutPlace(db, second, smartFit.id);

      const analysis = getWorkoutAnalysis(db, second);

      expect(analysis?.previousWork).toBeNull();
      expect(analysis?.firstWhere).toBe('place');
    });

    it('follows a change of the place of the previous workout', () => {
      const db = seededDb();
      const routineId = saveTestRoutine(db);
      const smartFit = createPlace(db, 'Smart Fit Centro');
      const first = legPress(db, routineId, 20, 100_000);
      const second = legPress(db, routineId, 24, 90_000);
      setWorkoutPlace(db, second, smartFit.id);
      expect(getWorkoutAnalysis(db, second)?.previousWork).toBeNull();

      setWorkoutPlace(db, first, smartFit.id);

      const analysis = getWorkoutAnalysis(db, second);
      expect(analysis?.previousWork).toBe(1_000_000);
      expect(analysis?.firstWhere).toBeNull();
    });
  });

  it('keeps the list order for a past-day workout whose sets were done afterwards', () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    const id = launchPast(db, routineId, '2026-11-24');
    const exercises = getWorkout(db, id)?.exercises ?? [];
    const byName = (name: string) => exercises.find((item) => item.exerciseName === name);
    // Ticked in the opposite order of the list, and with stored times that would reorder them.
    const rosca = byName(ROSCA)?.sets ?? [];
    const legPress = byName(LEG_PRESS)?.sets ?? [];
    rosca.forEach((set) =>
      completeSet(db, set.id, { kind: set.kind, loadGrams: 10_000, reps: 10 }, at(1).getTime()),
    );
    legPress.forEach((set) =>
      completeSet(db, set.id, { kind: set.kind, loadGrams: 10_000, reps: 10 }, at(2).getTime()),
    );
    rosca.forEach((set, index) =>
      db
        .update(workoutSets)
        .set({ completedAt: 5_000 - index })
        .where(eq(workoutSets.id, set.id))
        .run(),
    );

    const analysis = getWorkoutAnalysis(db, id);

    expect(analysis?.workout).toMatchObject({ pastEntry: true, timesKnown: false });
    expect(analysis?.byExercise.map((item) => item.name)).toEqual([
      LEG_PRESS,
      ROSCA,
      'Remada curvada com barra',
      'Puxada alta pela frente',
    ]);
  });

  it('returns null for a missing workout and for the one in progress', () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    const running = startTestWorkout(db, { routineId, now: at(26).getTime() });

    expect(getWorkoutAnalysis(db, 'missing')).toBeNull();
    expect(getWorkoutAnalysis(db, running)).toBeNull();
  });
});

const MINUTE = 60_000;
const work = (loadGrams: number, reps: number) => ({ kind: 'work' as const, loadGrams, reps });

/** The statements a call prepares on the test database, counted on the better-sqlite3 client. */
function statementsOf(db: Db, call: () => unknown): number {
  const client = (db as unknown as { $client: { prepare: (sql: string) => unknown } }).$client;
  const prepare = jest.spyOn(client, 'prepare');
  call();
  const used = prepare.mock.calls.length;
  prepare.mockRestore();
  return used;
}

/**
 * Starts a workout of the routine at `start`, adds the exercise at the end of it, does its sets
 * (the n-th values go to the n-th set) and ends the workout. For an exercise not in the routine.
 */
function finishWithAdded(
  db: Db,
  opts: { routineId: string; start: Date; exerciseId: string; sets: DoneExercise['sets'] },
): string {
  const id = startTestWorkout(db, { routineId: opts.routineId, now: opts.start.getTime() });
  addWorkoutExercises(db, id, [opts.exerciseId]);
  const added = getWorkout(db, id)?.exercises.find((item) => item.exerciseId === opts.exerciseId);
  if (!added) throw new Error('The added exercise is missing');
  opts.sets.forEach((values, index) => {
    const clock = opts.start.getTime() + index * MINUTE;
    const planned = added.sets[index];
    if (planned) completeSet(db, planned.id, values, clock);
    else addCompletedSet(db, added.id, { ...values, index }, clock);
  });
  finishWorkout(db, id);
  return id;
}

describe('listExerciseSessions', () => {
  it('gives the place of each session of an exercise, null for one without', () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    const smartFit = createPlace(db, 'Smart Fit Centro');
    const make = (day: number) =>
      finishTestWorkout(db, {
        routineId,
        start: at(day),
        done: [{ exercise: ROSCA, sets: [work(30_000, 10)] }],
      });
    const placed = make(20);
    const unplaced = make(24);
    setWorkoutPlace(db, placed, smartFit.id);

    const sessions = listExerciseSessions(db, exerciseId(db, ROSCA));

    expect(
      sessions.map((session) => [session.workoutId, session.placeId, session.placeName]),
    ).toEqual([
      [placed, smartFit.id, 'Smart Fit Centro'],
      [unplaced, null, null],
    ]);
  });

  it('gives one session per ended workout, oldest first, with the position it was done in', () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    const rosca = exerciseId(db, ROSCA);
    const newer = finishTestWorkout(db, {
      routineId,
      start: at(24),
      done: [
        {
          exercise: ROSCA,
          sets: [{ kind: 'warmup', loadGrams: 20_000, reps: 12 }, work(30_000, 10)],
        },
        { exercise: LEG_PRESS, sets: [work(100_000, 10)] },
      ],
    });
    const older = finishTestWorkout(db, {
      routineId,
      start: at(20),
      done: [
        { exercise: LEG_PRESS, sets: [work(90_000, 10)] },
        { exercise: ROSCA, sets: [work(25_000, 12)] },
      ],
    });

    const sessions = listExerciseSessions(db, rosca);

    expect(sessions.map((session) => [session.workoutId, session.date, session.position])).toEqual([
      [older, '2026-11-20', 2],
      [newer, '2026-11-24', 1],
    ]);
    expect(sessions[1]).toEqual({
      workoutId: newer,
      date: '2026-11-24',
      startedAt: at(24).getTime(),
      title: 'Ficha A, variação A1',
      titleParts: { name: 'Ficha A', variation: 'A1' },
      routineName: 'Ficha A',
      variationLabel: 'A1',
      placeId: null,
      placeName: null,
      position: 1,
      sets: [
        {
          kind: 'warmup',
          measure: 'reps',
          loadGrams: 20_000,
          reps: 12,
          seconds: null,
          completedAt: at(24).getTime(),
          loadType: 'total',
        },
        {
          kind: 'work',
          measure: 'reps',
          loadGrams: 30_000,
          reps: 10,
          seconds: null,
          completedAt: at(24).getTime() + MINUTE,
          loadType: 'total',
        },
      ],
    });
  });

  it('gives each set of a session the way its load was recorded', () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    const id = finishTestWorkout(db, {
      routineId,
      start: at(24),
      done: [
        {
          exercise: ROSCA,
          sets: [
            { kind: 'warmup', loadGrams: 10_000, reps: 12 },
            work(20_000, 10),
            work(30_000, 8),
          ],
        },
      ],
    });
    markPerSide(db, id, 20_000);

    const [session] = listExerciseSessions(db, exerciseId(db, ROSCA));

    expect(session?.sets.map((set) => [set.loadGrams, set.loadType])).toEqual([
      [10_000, 'total'],
      [20_000, 'per_side'],
      [30_000, 'total'],
    ]);
  });

  it('reads in three statements, however many workouts there are', () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    const rosca = exerciseId(db, ROSCA);
    const done = [{ exercise: ROSCA, sets: [work(30_000, 10)] }];
    finishTestWorkout(db, { routineId, start: at(20), done });
    const withOne = statementsOf(db, () => listExerciseSessions(db, rosca));
    finishTestWorkout(db, { routineId, start: at(21), done });
    finishTestWorkout(db, { routineId, start: at(22), done });

    expect(withOne).toBe(3);
    expect(statementsOf(db, () => listExerciseSessions(db, rosca))).toBe(3);
  });

  it('binds no id per workout, so the limit of bound parameters cannot be reached', () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    const rosca = exerciseId(db, ROSCA);
    const done = [{ exercise: ROSCA, sets: [work(30_000, 10)] }];
    for (let day = 0; day < 40; day += 1) {
      finishTestWorkout(db, { routineId, start: new Date(2026, 0, 1 + day, 18), done });
    }
    const client = (db as unknown as { $client: { prepare: (sql: string) => unknown } }).$client;
    const prepare = jest.spyOn(client, 'prepare');
    const sessions = listExerciseSessions(db, rosca);
    const marks = prepare.mock.calls.map(([text]) => String(text).split('?').length - 1);
    prepare.mockRestore();

    expect(sessions).toHaveLength(40);
    expect(Math.max(...marks)).toBeLessThan(10);
  });

  it('counts a replaced exercise for the exercise that was really done', () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    const squat = exerciseId(db, 'Agachamento livre');
    const id = startTestWorkout(db, { routineId, now: at(24).getTime() });
    const row = getWorkout(db, id)?.exercises.find((item) => item.exerciseName === LEG_PRESS);
    if (!row) throw new Error('Leg press is missing');
    replaceWorkoutExercise(db, row.id, squat);
    const swapped = getWorkout(db, id)?.exercises.find((item) => item.id === row.id);
    swapped?.sets.forEach((set, index) =>
      completeSet(
        db,
        set.id,
        { kind: set.kind, loadGrams: 60_000, reps: 8 },
        at(24).getTime() + index,
      ),
    );
    finishWorkout(db, id);

    expect(listExerciseSessions(db, squat).map((session) => session.workoutId)).toEqual([id]);
    expect(listExerciseSessions(db, exerciseId(db, LEG_PRESS))).toEqual([]);
    expect(listAnalysisExercises(db).map((item) => item.name)).toEqual(['Agachamento livre']);
  });

  it('keeps the sessions of an archived exercise, under its current name', () => {
    const db = seededDb();
    const rosca = exerciseId(db, ROSCA);
    const id = finishTestWorkout(db, {
      start: at(24),
      done: [{ exercise: ROSCA, sets: [work(30_000, 10)] }],
    });
    const group = db.select().from(exercises).where(eq(exercises.id, rosca)).get();
    saveExercise(db, {
      id: rosca,
      name: 'Rosca com barra',
      group: { id: group?.muscleGroupId ?? '' },
    });
    archiveExercise(db, rosca);

    expect(listExerciseSessions(db, rosca).map((session) => session.workoutId)).toEqual([id]);
    expect(listAnalysisExercises(db).map((item) => item.name)).toEqual(['Rosca com barra']);
  });

  it('takes the list order as the position in a past-day workout', () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    const id = launchPast(db, routineId, '2026-11-24');
    const rows = getWorkout(db, id)?.exercises ?? [];
    const tick = (name: string, time: number) =>
      rows
        .find((item) => item.exerciseName === name)
        ?.sets.forEach((set) =>
          completeSet(db, set.id, { kind: set.kind, loadGrams: 10_000, reps: 10 }, time),
        );
    // The rosca is ticked first, but the leg press comes first in the list.
    tick(ROSCA, at(1).getTime());
    tick(LEG_PRESS, at(2).getTime());

    expect(listExerciseSessions(db, exerciseId(db, ROSCA)).map((item) => item.position)).toEqual([
      2,
    ]);
    expect(
      listExerciseSessions(db, exerciseId(db, LEG_PRESS)).map((item) => item.position),
    ).toEqual([1]);
  });

  it('merges the same exercise added twice to a workout, at its first position', () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    const rosca = exerciseId(db, ROSCA);
    const start = at(24).getTime();
    const id = startTestWorkout(db, { routineId, now: start });
    addWorkoutExercises(db, id, [rosca]);
    const rows = getWorkout(db, id)?.exercises ?? [];
    const legPress = rows.find((item) => item.exerciseName === LEG_PRESS);
    const [listed, added] = rows.filter((item) => item.exerciseId === rosca);
    const tick = (row: typeof legPress, load: number, time: number) =>
      row?.sets.forEach((set, index) =>
        completeSet(db, set.id, { kind: 'work', loadGrams: load, reps: 10 }, time + index),
      );
    // Done: leg press, then the row added at the end, then the one the list had first.
    tick(legPress, 100_000, start);
    tick(added, 20_000, start + MINUTE);
    tick(listed, 10_000, start + 2 * MINUTE);
    finishWorkout(db, id);

    const sessions = listExerciseSessions(db, rosca);

    expect(sessions).toHaveLength(1);
    expect(sessions[0]?.position).toBe(2);
    expect(sessions[0]?.sets.map((set) => set.loadGrams)).toEqual([
      10_000, 10_000, 10_000, 20_000, 20_000,
    ]);
    expect(listAnalysisExercises(db).find((item) => item.id === rosca)?.workoutCount).toBe(1);
  });

  it('leaves the workout in progress and exercises with nothing done out', () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    const rosca = exerciseId(db, ROSCA);
    finishTestWorkout(db, {
      routineId,
      start: at(20),
      done: [{ exercise: LEG_PRESS, sets: [work(100_000, 10)] }],
    });
    const running = startTestWorkout(db, { routineId, now: at(26).getTime() });
    getWorkout(db, running)
      ?.exercises.find((item) => item.exerciseName === ROSCA)
      ?.sets.forEach((set) =>
        completeSet(db, set.id, { kind: set.kind, loadGrams: 30_000, reps: 10 }, at(26).getTime()),
      );

    expect(listExerciseSessions(db, rosca)).toEqual([]);
    expect(getLastRepsSession(db, rosca)).toBeNull();
    expect(listAnalysisExercises(db).map((item) => item.name)).toEqual([LEG_PRESS]);
  });
});

describe('listAnalysisExercises', () => {
  it('gives the muscle group id of each exercise', () => {
    const db = seededDb();
    finishTestWorkout(db, {
      start: at(20),
      done: [
        { exercise: ROSCA, sets: [work(30_000, 10)] },
        { exercise: LEG_PRESS, sets: [work(100_000, 10)] },
      ],
    });

    const groupIdOf = (name: string) =>
      db.select().from(muscleGroups).where(eq(muscleGroups.name, name)).get()?.id;
    const items = listAnalysisExercises(db);

    expect(groupIdOf('Bíceps')).toBeDefined();
    expect(items.find((item) => item.name === ROSCA)?.groupId).toBe(groupIdOf('Bíceps'));
    expect(items.find((item) => item.name === LEG_PRESS)?.groupId).toBe(groupIdOf('Quadríceps'));
  });

  it('lists the exercises with workouts, with the count and the last date, archived ones included', () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    const rosca = exerciseId(db, ROSCA);
    const archived = exerciseId(db, 'Remada curvada com barra');
    finishTestWorkout(db, {
      routineId,
      start: at(20),
      done: [
        { exercise: ROSCA, sets: [work(30_000, 10)] },
        { exercise: 'Remada curvada com barra', sets: [work(40_000, 10)] },
      ],
    });
    finishTestWorkout(db, {
      routineId,
      start: at(22),
      done: [{ exercise: LEG_PRESS, sets: [work(100_000, 10)] }],
    });
    finishWithAdded(db, {
      routineId,
      start: at(26),
      exerciseId: rosca,
      sets: [work(32_000, 10)],
    });
    archiveExercise(db, archived);

    const items = listAnalysisExercises(db);
    const groupIdOf = (name: string) =>
      db.select().from(muscleGroups).where(eq(muscleGroups.name, name)).get()?.id;

    expect(items).toEqual([
      {
        id: exerciseId(db, LEG_PRESS),
        name: LEG_PRESS,
        groupId: groupIdOf('Quadríceps'),
        groupName: 'Quadríceps',
        workoutCount: 1,
        lastDate: '2026-11-22',
        maxLoadGrams: 100_000,
      },
      {
        id: archived,
        name: 'Remada curvada com barra',
        groupId: groupIdOf('Costas'),
        groupName: 'Costas',
        workoutCount: 1,
        lastDate: '2026-11-20',
        maxLoadGrams: 40_000,
      },
      {
        id: rosca,
        name: ROSCA,
        groupId: groupIdOf('Bíceps'),
        groupName: 'Bíceps',
        workoutCount: 2,
        lastDate: '2026-11-26',
        maxLoadGrams: 32_000,
      },
    ]);
    // An exercise never done is absent.
    expect(items.find((item) => item.name === 'Agachamento livre')).toBeUndefined();
  });

  it('gives the heaviest work set of all workouts, a set recorded per side doubled (D29)', () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    finishTestWorkout(db, {
      routineId,
      start: at(20),
      done: [{ exercise: ROSCA, sets: [work(30_000, 10), work(34_000, 8)] }],
    });
    const perSide = finishTestWorkout(db, {
      routineId,
      start: at(24),
      done: [{ exercise: ROSCA, sets: [work(18_000, 10)] }],
    });
    markPerSide(db, perSide, 18_000);

    // 18 kg each side is 36 kg in all, heavier than the 34 kg of the 20th.
    expect(listAnalysisExercises(db).find((item) => item.name === ROSCA)?.maxLoadGrams).toBe(
      36_000,
    );
  });

  it('breaks a tie of normalized names by the exercise id', () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    const rosca = db
      .select()
      .from(exercises)
      .where(eq(exercises.id, exerciseId(db, ROSCA)))
      .get();
    if (!rosca) throw new Error('Rosca is missing');
    // The app refuses two exercises with one name, but the order must not depend on it.
    const twins = ['z-twin', 'a-twin', 'm-twin'];
    for (const id of twins) {
      db.insert(exercises)
        .values({ ...rosca, id, name: 'Gêmeo', nameNormalized: 'gemeo', seedKey: null })
        .run();
    }
    twins.forEach((id, index) =>
      finishWithAdded(db, {
        routineId,
        start: at(20 + index),
        exerciseId: id,
        sets: [work(30_000, 10)],
      }),
    );

    expect(listAnalysisExercises(db).map((item) => item.id)).toEqual([
      'a-twin',
      'm-twin',
      'z-twin',
    ]);
  });

  it('reads in one statement, however many workouts there are', () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    const done = [{ exercise: ROSCA, sets: [work(30_000, 10)] }];
    finishTestWorkout(db, { routineId, start: at(20), done });
    const withOne = statementsOf(db, () => listAnalysisExercises(db));
    finishTestWorkout(db, { routineId, start: at(21), done });
    finishTestWorkout(db, { routineId, start: at(22), done });

    expect(withOne).toBe(1);
    expect(statementsOf(db, () => listAnalysisExercises(db))).toBe(1);
  });
});

const warmup = (loadGrams: number, reps: number) => ({
  kind: 'warmup' as const,
  loadGrams,
  reps,
});

describe('only work sets count', () => {
  it('leaves a workout with only a warm-up of the exercise out of its sessions, count and last date', () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    const rosca = exerciseId(db, ROSCA);
    const legPress = exerciseId(db, LEG_PRESS);
    const worked = finishTestWorkout(db, {
      routineId,
      start: at(20),
      done: [{ exercise: ROSCA, sets: [warmup(20_000, 12), work(30_000, 10)] }],
    });
    // The newest workout has a warm-up of the rosca only, and is the only one of the leg press.
    finishTestWorkout(db, {
      routineId,
      start: at(26),
      done: [
        { exercise: ROSCA, sets: [warmup(20_000, 12)] },
        { exercise: LEG_PRESS, sets: [warmup(40_000, 12)] },
      ],
    });

    const sessions = listExerciseSessions(db, rosca);

    expect(sessions.map((session) => session.workoutId)).toEqual([worked]);
    // Inside a real session the done warm-up is still carried with its kind.
    expect(sessions[0]?.sets.map((set) => set.kind)).toEqual(['warmup', 'work']);
    expect(listExerciseSessions(db, legPress)).toEqual([]);
    expect(listAnalysisExercises(db)).toEqual([
      {
        id: rosca,
        name: ROSCA,
        groupId: db.select().from(exercises).where(eq(exercises.id, rosca)).get()?.muscleGroupId,
        groupName: 'Bíceps',
        workoutCount: 1,
        lastDate: '2026-11-20',
        // The warm-up of 20 kg was lighter anyway; only work sets count.
        maxLoadGrams: 30_000,
      },
    ]);
    expect(getLastRepsSession(db, rosca)?.date).toBe('2026-11-20');
    expect(getLastRepsSession(db, legPress)).toBeNull();
    // The three statements of the sessions still cover the same workouts.
    expect(statementsOf(db, () => listExerciseSessions(db, rosca))).toBe(3);
  });

  it('counts a skipped exercise only with a done work set', () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    const rosca = exerciseId(db, ROSCA);
    const legPress = exerciseId(db, LEG_PRESS);
    const id = startTestWorkout(db, { routineId, now: at(24).getTime() });
    const rows = getWorkout(db, id)?.exercises ?? [];
    const roscaRow = rows.find((item) => item.exerciseName === ROSCA);
    const legRow = rows.find((item) => item.exerciseName === LEG_PRESS);
    if (!roscaRow || !legRow) throw new Error('Exercises are missing');
    const first = (row: typeof roscaRow, kind: 'warmup' | 'work', time: number) => {
      const planned = row.sets.find((set) => set.kind === kind);
      if (!planned) throw new Error(`No planned ${kind} set`);
      completeSet(db, planned.id, { kind, loadGrams: 10_000, reps: 10 }, time);
    };
    first(roscaRow, 'warmup', at(24).getTime());
    first(legRow, 'work', at(24).getTime() + MINUTE);
    setExerciseSkipped(db, roscaRow.id, true);
    setExerciseSkipped(db, legRow.id, true);
    finishWorkout(db, id);

    expect(listExerciseSessions(db, rosca)).toEqual([]);
    expect(listExerciseSessions(db, legPress).map((session) => session.position)).toEqual([1]);
    expect(listAnalysisExercises(db).map((item) => item.name)).toEqual([LEG_PRESS]);
  });

  it('gives an exercise with only a warm-up done no position and does not push the others', () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    const legPress = exerciseId(db, LEG_PRESS);
    const id = finishTestWorkout(db, {
      routineId,
      start: at(24),
      done: [
        { exercise: ROSCA, sets: [warmup(20_000, 12)] },
        { exercise: LEG_PRESS, sets: [work(100_000, 10)] },
      ],
    });

    expect(listExerciseSessions(db, legPress).map((session) => session.position)).toEqual([1]);
    // The warm-up-only rosca goes after the done exercise, in the list order like the ones not done.
    const listed = (getWorkout(db, id)?.exercises ?? []).map((item) => item.exerciseName);
    expect(getWorkoutAnalysis(db, id)?.byExercise.map((item) => item.name)).toEqual([
      LEG_PRESS,
      ...listed.filter((name) => name !== LEG_PRESS),
    ]);
  });

  it('orders an exercise by its first done set, warm-up included, once it has a done work set', () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    const start = at(24).getTime();
    const id = startTestWorkout(db, { routineId, now: start });
    const rows = getWorkout(db, id)?.exercises ?? [];
    const roscaSets = rows.find((item) => item.exerciseName === ROSCA)?.sets ?? [];
    const legSets = rows.find((item) => item.exerciseName === LEG_PRESS)?.sets ?? [];
    const warm = roscaSets.find((set) => set.kind === 'warmup');
    const roscaWork = roscaSets.find((set) => set.kind === 'work');
    const legWork = legSets.find((set) => set.kind === 'work');
    if (!warm || !roscaWork || !legWork) throw new Error('Planned sets are missing');
    // The rosca started first (a warm-up), the leg press worked next, the rosca worked last.
    completeSet(db, warm.id, warmup(10_000, 12), start);
    completeSet(db, legWork.id, work(100_000, 10), start + MINUTE);
    completeSet(db, roscaWork.id, work(30_000, 10), start + 2 * MINUTE);
    finishWorkout(db, id);

    expect(
      listExerciseSessions(db, exerciseId(db, ROSCA)).map((session) => session.position),
    ).toEqual([1]);
    expect(
      listExerciseSessions(db, exerciseId(db, LEG_PRESS)).map((session) => session.position),
    ).toEqual([2]);
    expect(
      getWorkoutAnalysis(db, id)
        ?.byExercise.slice(0, 2)
        .map((item) => item.name),
    ).toEqual([ROSCA, LEG_PRESS]);
  });
});

describe('getLastRepsSession', () => {
  it('gives the work sets of the last session by reps, skipping a timed-only one, or null', () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    const group = { newName: 'Abdômen' };
    const prancha = saveExercise(db, { name: 'Prancha', group }).id;
    finishWithAdded(db, {
      routineId,
      start: at(20),
      exerciseId: prancha,
      sets: [{ kind: 'warmup', loadGrams: 0, reps: 5 }, work(0, 15), work(0, 12)],
    });
    saveExercise(db, { id: prancha, name: 'Prancha', group, measure: 'time' });
    finishWithAdded(db, {
      routineId,
      start: at(24),
      exerciseId: prancha,
      sets: [{ kind: 'work', measure: 'time', loadGrams: 0, seconds: 45 }],
    });

    expect(getLastRepsSession(db, prancha)).toEqual({
      date: '2026-11-20',
      sets: [
        { loadGrams: 0, reps: 15, loadType: 'total' },
        { loadGrams: 0, reps: 12, loadType: 'total' },
      ],
    });
    expect(getLastRepsSession(db, exerciseId(db, 'Agachamento livre'))).toBeNull();
  });

  it('gives the load type of each set of the last session', () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    const id = finishTestWorkout(db, {
      routineId,
      start: at(20),
      done: [{ exercise: ROSCA, sets: [work(20_000, 10), work(30_000, 8)] }],
    });
    markPerSide(db, id, 20_000);

    expect(getLastRepsSession(db, exerciseId(db, ROSCA))?.sets).toEqual([
      { loadGrams: 20_000, reps: 10, loadType: 'per_side' },
      { loadGrams: 30_000, reps: 8, loadType: 'total' },
    ]);
  });
});

describe('listWorkSetsBetween', () => {
  const groupIdOf = (db: Db, name: string) =>
    db.select().from(muscleGroups).where(eq(muscleGroups.name, name)).get()?.id;
  /** A routine with only the rosca, two work sets. */
  const roscaRoutine = (db: Db) =>
    saveTestRoutine(db, {
      variations: [{ exercises: [exerciseDraft(db, ROSCA, [workSet, workSet])] }],
    });

  it('gives the done work sets of the ended workouts dated in the days asked, both ends included', () => {
    const db = seededDb();
    const routineId = roscaRoutine(db);
    const done = (sets: DoneExercise['sets']) => [{ exercise: ROSCA, sets }];
    const day = (month: number, date: number, hour = 18, minute = 0) =>
      new Date(2026, month, date, hour, minute);
    finishTestWorkout(db, {
      routineId,
      start: day(10, 29),
      done: done([work(30_000, 10)]),
    });
    const monday = finishTestWorkout(db, {
      routineId,
      start: day(10, 30),
      done: done([work(30_000, 10)]),
    });
    const sunday = finishTestWorkout(db, {
      routineId,
      start: day(11, 6, 23, 59),
      done: done([work(32_000, 8), work(32_000, 8)]),
    });
    finishTestWorkout(db, { routineId, start: day(11, 7), done: done([work(30_000, 10)]) });

    expect(getWorkout(db, monday)?.status).toBe('incomplete');
    expect(getWorkout(db, sunday)?.status).toBe('completed');

    const rows = listWorkSetsBetween(db, '2026-11-30', '2026-12-06');
    const bíceps = groupIdOf(db, 'Bíceps');

    expect(bíceps).toBeDefined();
    expect(rows.map((row) => row.workoutId).sort()).toEqual([monday, sunday, sunday].sort());
    expect(rows.every((row) => row.groupName === 'Bíceps' && row.groupId === bíceps)).toBe(true);
    expect(listWorkSetsBetween(db, '2026-12-07', '2026-12-13')).toHaveLength(1);
    expect(listWorkSetsBetween(db, '2026-12-14', '2026-12-20')).toEqual([]);
  });

  it('gives the load type of each set of the week', () => {
    const db = seededDb();
    const routineId = roscaRoutine(db);
    const id = finishTestWorkout(db, {
      routineId,
      start: new Date(2026, 11, 1, 18),
      done: [{ exercise: ROSCA, sets: [work(20_000, 10), work(30_000, 10)] }],
    });
    markPerSide(db, id, 20_000);

    const rows = listWorkSetsBetween(db, '2026-11-30', '2026-12-06');

    expect(rows.map((row) => [row.loadGrams, row.loadType])).toEqual([
      [20_000, 'per_side'],
      [30_000, 'total'],
    ]);
  });

  it('leaves warm-ups, pending sets and the workout in progress out', () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    finishTestWorkout(db, {
      routineId,
      start: at(30),
      done: [
        {
          exercise: ROSCA,
          sets: [{ kind: 'warmup', loadGrams: 20_000, reps: 12 }, work(30_000, 10)],
        },
      ],
    });
    const inProgress = startTestWorkout(db, {
      routineId,
      now: new Date(2026, 11, 2, 18).getTime(),
    });
    const planned = getWorkout(db, inProgress)
      ?.exercises.find((item) => item.exerciseName === ROSCA)
      ?.sets.find((set) => set.kind === 'work');
    if (!planned) throw new Error('No planned work set');
    completeSet(db, planned.id, work(40_000, 6), new Date(2026, 11, 2, 18).getTime());

    const rows = listWorkSetsBetween(db, '2026-11-30', '2026-12-06');

    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ kind: 'work', loadGrams: 30_000, reps: 10, seconds: null });
    expect(rows[0]?.workoutId).not.toBe(inProgress);
  });

  it('counts a workout launched afterwards for a past day by its date', () => {
    const db = seededDb();
    const routineId = roscaRoutine(db);
    const launched = launchPast(db, routineId, '2026-11-30');
    const planned = getWorkout(db, launched)?.exercises[0]?.sets.find((set) => set.kind === 'work');
    if (!planned) throw new Error('No planned work set');
    completeSet(db, planned.id, work(30_000, 10), new Date(2026, 11, 1, 12).getTime());

    expect(listWorkSetsBetween(db, '2026-11-30', '2026-12-06').map((row) => row.workoutId)).toEqual(
      [launched],
    );
    expect(listWorkSetsBetween(db, '2026-11-23', '2026-11-29')).toEqual([]);
  });

  it('gives the group the exercise is in now, an archived exercise included', () => {
    const db = seededDb();
    const routineId = roscaRoutine(db);
    finishTestWorkout(db, {
      routineId,
      start: at(30),
      done: [{ exercise: ROSCA, sets: [work(30_000, 10)] }],
    });
    const rosca = exerciseId(db, ROSCA);
    saveExercise(db, { id: rosca, name: ROSCA, group: { newName: 'Braços' } });
    archiveExercise(db, rosca);

    const rows = listWorkSetsBetween(db, '2026-11-30', '2026-12-06');

    expect(rows.map((row) => row.groupName)).toEqual(['Braços']);
    expect(rows[0]?.groupId).toBe(groupIdOf(db, 'Braços'));
  });

  it('keeps a timed set with its seconds and no reps', () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    const group = { newName: 'Abdômen' };
    const prancha = saveExercise(db, { name: 'Prancha', group, measure: 'time' }).id;
    finishWithAdded(db, {
      routineId,
      start: at(30),
      exerciseId: prancha,
      sets: [{ kind: 'work', measure: 'time', loadGrams: 0, seconds: 45 }],
    });

    expect(listWorkSetsBetween(db, '2026-11-30', '2026-12-06')).toMatchObject([
      { measure: 'time', seconds: 45, reps: null, groupName: 'Abdômen' },
    ]);
  });

  it('reads in one statement, however many workouts there are', () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    const done = [{ exercise: ROSCA, sets: [work(30_000, 10)] }];
    finishTestWorkout(db, { routineId, start: at(30), done });
    const read = () => listWorkSetsBetween(db, '2026-11-30', '2026-12-06');
    const withOne = statementsOf(db, read);
    finishTestWorkout(db, { routineId, start: new Date(2026, 11, 1, 18), done });
    finishTestWorkout(db, { routineId, start: new Date(2026, 11, 2, 18), done });

    expect(withOne).toBe(1);
    expect(statementsOf(db, read)).toBe(1);
    expect(read()).toHaveLength(3);
  });
});

const doneWork = (loadGrams: number, reps: number) => ({ kind: 'work' as const, loadGrams, reps });

/** The id of the seeded muscle group with this name. */
function groupIdOf(db: Db, name: string): string {
  const row = db
    .select({ id: muscleGroups.id })
    .from(muscleGroups)
    .where(eq(muscleGroups.name, name))
    .get();
  if (!row) throw new Error(`no group ${name}`);
  return row.id;
}

describe('the previous workout and the group ids of an analysis', () => {
  it('gives the previous workout of the same variation at the same place, null the first time', () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    const done = [{ exercise: 'Remada curvada com barra', sets: [doneWork(50_000, 10)] }];
    const first = finishTestWorkout(db, { routineId, start: at(18), done });
    const second = finishTestWorkout(db, { routineId, start: at(24), done });

    expect(getWorkoutAnalysis(db, first)?.previous).toBeNull();
    const analysis = getWorkoutAnalysis(db, second);
    expect(analysis?.previous?.id).toBe(first);
    expect(analysis?.groupIds.Costas).toBe(groupIdOf(db, 'Costas'));
  });
});

describe('listRoutineWorkSets', () => {
  it('gives the ended workouts of the variation, oldest first, with their done work sets', () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    const place = createPlace(db, 'Academia Centro');
    const older = finishTestWorkout(db, {
      routineId,
      start: at(18),
      done: [
        {
          exercise: 'Remada curvada com barra',
          sets: [{ kind: 'warmup', loadGrams: 20_000, reps: 12 }, doneWork(50_000, 10)],
        },
      ],
    });
    const newer = finishTestWorkout(db, {
      routineId,
      start: at(24),
      done: [{ exercise: 'Rosca direta com barra', sets: [doneWork(25_000, 10)] }],
    });
    setWorkoutPlace(db, newer, place.id);
    // Only a warm-up done: still a workout of the routine, a bar of zero.
    const empty = finishTestWorkout(db, {
      routineId,
      start: at(26),
      done: [
        {
          exercise: 'Remada curvada com barra',
          sets: [{ kind: 'warmup', loadGrams: 20_000, reps: 12 }],
        },
      ],
    });
    finishTestWorkout(db, {
      routineId,
      variationIndex: 1,
      start: at(25),
      done: [{ exercise: 'Agachamento livre', sets: [doneWork(80_000, 10)] }],
    });
    startTestWorkout(db, { routineId, now: at(28).getTime() });

    const list = listRoutineWorkSets(db, routineId, 0);

    expect(list.map((item) => item.workoutId)).toEqual([older, newer, empty]);
    expect(list[0]?.sets).toHaveLength(1);
    expect(list[0]?.sets[0]).toMatchObject({
      exerciseName: 'Remada curvada com barra',
      groupName: 'Costas',
      groupId: groupIdOf(db, 'Costas'),
      kind: 'work',
      loadGrams: 50_000,
      reps: 10,
    });
    expect(list[1]).toMatchObject({ placeId: place.id, placeName: 'Academia Centro' });
    expect(list[0]).toMatchObject({ placeId: null, placeName: null, routineName: 'Ficha A' });
    expect(list[2]?.sets).toEqual([]);
  });
});

describe('listGroupWorkSets', () => {
  it('gives the workouts with a done work set of the group, with only its sets', () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    const withBack = finishTestWorkout(db, {
      routineId,
      start: at(18),
      done: [
        { exercise: 'Remada curvada com barra', sets: [doneWork(50_000, 10)] },
        { exercise: 'Rosca direta com barra', sets: [doneWork(25_000, 10)] },
      ],
    });
    finishTestWorkout(db, {
      routineId,
      start: at(24),
      done: [{ exercise: 'Rosca direta com barra', sets: [doneWork(25_000, 10)] }],
    });

    const list = listGroupWorkSets(db, groupIdOf(db, 'Costas'));

    expect(list.map((item) => item.workoutId)).toEqual([withBack]);
    expect(list[0]?.sets.map((set) => set.exerciseName)).toEqual(['Remada curvada com barra']);
    expect(getMuscleGroupName(db, groupIdOf(db, 'Costas'))).toBe('Costas');
    expect(getMuscleGroupName(db, 'missing')).toBeNull();
  });
});
