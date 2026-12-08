import { eq } from 'drizzle-orm';

import { finishTestWorkout } from '@/testing/analysisFixtures';
import {
  A1_EXERCISES,
  exerciseDraft,
  seededDb,
  exerciseId,
  saveTestRoutine,
} from '@/testing/routineFixtures';
import {
  launchTestPastWorkout,
  startTestWorkout,
  withSecondWorkoutOn,
} from '@/testing/workoutFixtures';

import { workoutSets } from '../schema';
import { archiveExercise, saveExercise } from './exercises';
import { savePlaceVariation } from './placeRoutines';
import { createPlace, renamePlace, setWorkoutPlace } from './places';
import { archiveRoutine } from './routines';
import { updateSettings } from './settings';
import {
  getLastTimes,
  listFinishedWorkoutsOn,
  listIncompleteWorkouts,
  listStartOptions,
  listWorkoutHistory,
} from './workoutQueries';
import { finishWorkout } from './workoutLifecycle';
import { completeSet, getWorkout } from './workouts';
import type { Db } from '../types';

const minute = 60_000;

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
const day = (d: number, h = 18) => new Date(2026, 10, d, h, 0).getTime();

/**
 * Starts a workout of a variation, completes `count` of its sets (all by default) with the
 * given load and reps, and ends it. Returns the workout id.
 */
function finishedWorkout(
  db: Db,
  opts: {
    routineId: string;
    variationIndex?: number;
    at: number;
    count?: number;
    loadGrams?: number;
    reps?: number;
    placeId?: string | null;
  },
): string {
  const id = startTestWorkout(db, {
    routineId: opts.routineId,
    variationIndex: opts.variationIndex,
    now: opts.at,
    placeId: opts.placeId,
  });
  const sets = (getWorkout(db, id)?.exercises ?? []).flatMap((exercise) => exercise.sets);
  sets.slice(0, opts.count ?? sets.length).forEach((set, index) => {
    completeSet(
      db,
      set.id,
      { kind: set.kind, loadGrams: opts.loadGrams ?? 50_000, reps: opts.reps ?? 10 },
      opts.at + (index + 1) * minute,
    );
  });
  finishWorkout(db, id);
  return id;
}

/** Ficha A's A1, as its only variation. */
function onlyA1(db: Db) {
  return { exercises: A1_EXERCISES.map((name) => exerciseDraft(db, name)) };
}

describe('listStartOptions', () => {
  it('lists active routines with their next variation, groups, exercise count and estimate', () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);

    expect(listStartOptions(db)).toEqual([
      {
        routineId,
        routineName: 'Ficha A',
        variationCount: 2,
        variationIndex: 0,
        variationLabel: 'A1',
        title: 'Ficha A, variação A1',
        titleParts: { name: 'Ficha A', variation: 'A1' },
        groups: ['Quadríceps', 'Costas', 'Bíceps'],
        exerciseCount: 4,
        // 12 sets at 60 s each, 11 rests of 60 s
        estimatedSeconds: 12 * 60 + 11 * 60,
      },
    ]);

    finishedWorkout(db, { routineId, at: day(30), count: 1 });
    updateSettings(db, { secondsPerSet: 30 });

    expect(listStartOptions(db)).toMatchObject([
      {
        variationIndex: 1,
        variationLabel: 'A2',
        title: 'Ficha A, variação A2',
        titleParts: { name: 'Ficha A', variation: 'A2' },
        groups: ['Quadríceps'],
        exerciseCount: 1,
        estimatedSeconds: 3 * 30 + 2 * 60,
      },
    ]);
  });

  it('uses the default rest time from the settings when the routine has none', () => {
    const db = seededDb();
    saveTestRoutine(db, { restSeconds: null });
    updateSettings(db, { defaultRestSeconds: 90 });

    expect(listStartOptions(db)[0]?.estimatedSeconds).toBe(12 * 60 + 11 * 90);
  });

  it('keeps the order of the routine list', () => {
    const db = seededDb();
    saveTestRoutine(db, { name: 'Ficha B' });
    saveTestRoutine(db, { name: 'Ficha C' });

    expect(listStartOptions(db).map((option) => option.routineName)).toEqual([
      'Ficha B',
      'Ficha C',
    ]);
  });

  it('leaves archived routines out of the start options', () => {
    const db = seededDb();
    const kept = saveTestRoutine(db, { name: 'Ficha B' });
    const archived = saveTestRoutine(db, { name: 'Ficha C' });
    archiveRoutine(db, archived);

    expect(listStartOptions(db).map((option) => option.routineId)).toEqual([kept]);
  });

  it("counts each option from the list of the last place, or the routine's own without place", () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db, { variations: [onlyA1(db)] });
    const placeId = createPlace(db, 'Smart Fit Centro').id;
    savePlaceVariation(db, {
      routineId,
      placeId,
      variationIndex: 0,
      exercises: [...onlyA1(db).exercises, exerciseDraft(db, 'Supino reto com halteres')],
    });
    const other = saveTestRoutine(db, { name: 'Ficha B' });
    const last = finishedWorkout(db, { routineId: other, at: day(30), placeId });

    expect(listStartOptions(db)[0]).toMatchObject({
      routineId,
      groups: ['Quadríceps', 'Costas', 'Bíceps', 'Peito'],
      exerciseCount: 5,
      estimatedSeconds: 15 * 60 + 14 * 60,
    });

    setWorkoutPlace(db, last, null);
    expect(listStartOptions(db)[0]?.exerciseCount).toBe(4);
  });
});

describe('workout lists', () => {
  it('lists incomplete workouts newest first, and the workouts finished on a day', () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    const older = finishedWorkout(db, { routineId, at: day(20), count: 2 });
    const completed = finishedWorkout(db, { routineId, at: day(24) });
    const sameDayLate = finishedWorkout(db, { routineId, at: day(26, 19), count: 1 });
    // Older data: a version that allowed two workouts on a day.
    const sameDayEarly = withSecondWorkoutOn(db, '2026-11-26', () =>
      finishedWorkout(db, { routineId, at: day(26, 8), variationIndex: 1 }),
    );
    const newer = finishedWorkout(db, { routineId, at: day(28), count: 1 });
    startTestWorkout(db, { routineId, now: day(29) });

    const incomplete = listIncompleteWorkouts(db);
    expect(incomplete.map((item) => item.id)).toEqual([newer, sameDayLate, older]);
    expect(incomplete[0]).toEqual({
      id: newer,
      title: 'Ficha A, variação A1',
      titleParts: { name: 'Ficha A', variation: 'A1' },
      shortTitle: 'Ficha A1',
      status: 'incomplete',
      date: '2026-11-28',
      startedAt: day(28),
      endedAt: day(28) + minute,
      durationMs: minute,
      estimatedSeconds: 12 * 60 + 11 * 60,
      groups: ['Quadríceps', 'Costas', 'Bíceps'],
      timesKnown: true,
      placeName: null,
    });

    const onDay = listFinishedWorkoutsOn(db, '2026-11-26');
    expect(onDay.map((item) => item.id)).toEqual([sameDayEarly, sameDayLate]);
    expect(onDay[0]).toMatchObject({ status: 'completed', groups: ['Quadríceps'] });
    expect(listFinishedWorkoutsOn(db, '2026-11-24').map((item) => item.id)).toEqual([completed]);
    expect(listFinishedWorkoutsOn(db, '2026-11-29')).toEqual([]);
  });
});

describe('the place of listed workouts', () => {
  it('gives the place of each listed workout, null for one without', () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    const smartFit = createPlace(db, 'Smart Fit Centro');
    const bluefit = createPlace(db, 'Bluefit Savassi');
    const atSmartFit = finishedWorkout(db, { routineId, at: day(20), count: 1 });
    const atBluefit = finishedWorkout(db, { routineId, at: day(22), count: 1 });
    const nowhere = finishedWorkout(db, { routineId, at: day(24) });
    setWorkoutPlace(db, atSmartFit, smartFit.id);
    setWorkoutPlace(db, atBluefit, bluefit.id);

    const names = (items: { id: string; placeName: string | null }[]) =>
      Object.fromEntries(items.map((item) => [item.id, item.placeName]));
    expect(names(listIncompleteWorkouts(db))).toEqual({
      [atSmartFit]: 'Smart Fit Centro',
      [atBluefit]: 'Bluefit Savassi',
    });
    expect(names(listFinishedWorkoutsOn(db, '2026-11-24'))).toEqual({ [nowhere]: null });
    expect(names(listWorkoutHistory(db, 'all'))).toEqual({
      [atSmartFit]: 'Smart Fit Centro',
      [atBluefit]: 'Bluefit Savassi',
      [nowhere]: null,
    });
  });

  it('lists a workout under the new name of its place after a rename', () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    const place = createPlace(db, 'Smart Fit Centro');
    const id = finishedWorkout(db, { routineId, at: day(20), count: 1 });
    setWorkoutPlace(db, id, place.id);

    renamePlace(db, place.id, 'Smart Fit Savassi');

    expect(listIncompleteWorkouts(db)[0]?.placeName).toBe('Smart Fit Savassi');
  });
});

describe('workout list items and the times', () => {
  it('say whether the times are known: false for a launched workout, true for a live one', () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    const live = finishedWorkout(db, { routineId, at: day(24), count: 1 });
    const launched = launchTestPastWorkout(db, {
      routineId,
      date: '2026-11-25',
      today: '2026-11-30',
    });

    const items = listIncompleteWorkouts(db);
    expect(items.find((item) => item.id === live)?.timesKnown).toBe(true);
    expect(items.find((item) => item.id === launched)?.timesKnown).toBe(false);
    expect(listFinishedWorkoutsOn(db, '2026-11-25').map((item) => item.timesKnown)).toEqual([
      false,
    ]);
  });
});

describe('getLastTimes', () => {
  const legPress = (db: Db) => exerciseId(db, 'Leg press 45°');

  it('finds the last time in the same variation and the last time anywhere', () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    const otherRoutineId = saveTestRoutine(db, { name: 'Ficha B' });
    finishedWorkout(db, { routineId, at: day(20), loadGrams: 40_000, reps: 8 });
    const sameVariation = finishedWorkout(db, {
      routineId,
      at: day(22),
      loadGrams: 60_000,
      reps: 9,
    });
    finishedWorkout(db, { routineId, at: day(23), variationIndex: 1, loadGrams: 70_000, reps: 7 });
    const anywhere = finishedWorkout(db, {
      routineId: otherRoutineId,
      at: day(25),
      loadGrams: 80_000,
      reps: 6,
    });
    const current = startTestWorkout(db, { routineId, now: day(30) });

    const last = getLastTimes(db, {
      exerciseId: legPress(db),
      routineId,
      variationIndex: 0,
      excludeWorkoutId: current,
    });

    expect(last.sameVariation?.startedAt).toBe(day(22));
    expect(last.sameVariation?.sets).toEqual([
      {
        kind: 'warmup',
        measure: 'reps',
        done: true,
        loadGrams: 60_000,
        reps: 9,
        seconds: null,
        loadType: 'total',
        plannedLoadGrams: 20_000,
        plannedReps: 12,
        plannedSeconds: null,
      },
      {
        kind: 'work',
        measure: 'reps',
        done: true,
        loadGrams: 60_000,
        reps: 9,
        seconds: null,
        loadType: 'total',
        plannedLoadGrams: 80_000,
        plannedReps: 10,
        plannedSeconds: null,
      },
      {
        kind: 'work',
        measure: 'reps',
        done: true,
        loadGrams: 60_000,
        reps: 9,
        seconds: null,
        loadType: 'total',
        plannedLoadGrams: 80_000,
        plannedReps: 10,
        plannedSeconds: null,
      },
    ]);
    expect(last.anywhere?.startedAt).toBe(day(25));
    expect(last.anywhere?.sets.map((set) => set.loadGrams)).toEqual([80_000, 80_000, 80_000]);
    expect(sameVariation).not.toBe(anywhere);
  });

  it('gives each set of the last time the way its load was recorded', () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    const id = finishedWorkout(db, { routineId, at: day(20), count: 3 });
    const second = (getWorkout(db, id)?.exercises ?? [])
      .flatMap((exercise) => exercise.sets)
      .find((set) => set.kind === 'work');
    db.update(workoutSets)
      .set({ loadType: 'per_side' })
      .where(eq(workoutSets.id, second?.id ?? ''))
      .run();
    const current = startTestWorkout(db, { routineId, now: day(30) });

    const last = getLastTimes(db, {
      exerciseId: legPress(db),
      routineId,
      variationIndex: 0,
      excludeWorkoutId: current,
    });

    expect(last.sameVariation?.sets.map((set) => set.loadType)).toEqual([
      'total',
      'per_side',
      'total',
    ]);
    expect(last.anywhere?.sets.map((set) => set.loadType)).toEqual(['total', 'per_side', 'total']);
  });

  it('fills the sets that were not done with their plan and no values', () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    finishedWorkout(db, { routineId, at: day(20), count: 2 });
    const current = startTestWorkout(db, { routineId, now: day(30) });

    const last = getLastTimes(db, {
      exerciseId: legPress(db),
      routineId,
      variationIndex: 0,
      excludeWorkoutId: current,
    });

    expect(last.sameVariation?.sets).toEqual([
      {
        kind: 'warmup',
        measure: 'reps',
        done: true,
        loadGrams: 50_000,
        reps: 10,
        seconds: null,
        loadType: 'total',
        plannedLoadGrams: 20_000,
        plannedReps: 12,
        plannedSeconds: null,
      },
      {
        kind: 'work',
        measure: 'reps',
        done: true,
        loadGrams: 50_000,
        reps: 10,
        seconds: null,
        loadType: 'total',
        plannedLoadGrams: 80_000,
        plannedReps: 10,
        plannedSeconds: null,
      },
      {
        kind: 'work',
        measure: 'reps',
        done: false,
        loadGrams: null,
        reps: null,
        seconds: null,
        loadType: 'total',
        plannedLoadGrams: 80_000,
        plannedReps: 10,
        plannedSeconds: null,
      },
    ]);
  });

  it('ignores the current workout, workouts in progress and workouts where the exercise had no done set', () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    const query = (excludeWorkoutId: string) => ({
      exerciseId: legPress(db),
      routineId,
      variationIndex: 0,
      excludeWorkoutId,
    });

    // no done set of the leg press: only the second exercise has one
    const noSetOfIt = startTestWorkout(db, { routineId, now: day(20) });
    const rowing = getWorkout(db, noSetOfIt)?.exercises[1]?.sets[0];
    completeSet(db, rowing!.id, { kind: 'warmup', loadGrams: 10_000, reps: 10 }, day(20) + minute);
    finishWorkout(db, noSetOfIt);
    expect(getLastTimes(db, query('none'))).toEqual({
      sameVariation: null,
      anywhere: null,
      elsewhere: null,
    });

    // a finished workout that is excluded, and one in progress with a done set
    const excluded = finishedWorkout(db, { routineId, at: day(22), count: 1 });
    expect(getLastTimes(db, query(excluded))).toEqual({
      sameVariation: null,
      anywhere: null,
      elsewhere: null,
    });

    const running = startTestWorkout(db, { routineId, now: day(25) });
    const firstSet = getWorkout(db, running)?.exercises[0]?.sets[0];
    completeSet(
      db,
      firstSet!.id,
      { kind: 'warmup', loadGrams: 10_000, reps: 10 },
      day(25) + minute,
    );
    expect(getLastTimes(db, query('none')).sameVariation?.startedAt).toBe(day(22));
    expect(getLastTimes(db, query(running)).anywhere?.startedAt).toBe(day(22));
  });

  describe('bounded to the workouts before one', () => {
    /** The place of a workout in time, as `getLastTimes` takes it. */
    const placeOf = (db: Db, id: string) => {
      const workout = getWorkout(db, id);
      if (!workout) throw new Error('No workout');
      return { date: workout.date, startedAt: workout.startedAt };
    };
    const lastBefore = (db: Db, routineId: string, id: string) =>
      getLastTimes(db, {
        exerciseId: legPress(db),
        routineId,
        variationIndex: 0,
        excludeWorkoutId: id,
        before: placeOf(db, id),
      });

    it('does not take a newer workout for the last time of an older one', () => {
      const db = seededDb();
      const routineId = saveTestRoutine(db);
      const first = finishedWorkout(db, { routineId, at: day(20), loadGrams: 40_000 });
      const second = finishedWorkout(db, { routineId, at: day(22), loadGrams: 60_000 });
      const third = finishedWorkout(db, { routineId, at: day(25), loadGrams: 80_000 });

      expect(lastBefore(db, routineId, first)).toEqual({
        sameVariation: null,
        anywhere: null,
        elsewhere: null,
      });
      expect(lastBefore(db, routineId, second).sameVariation?.startedAt).toBe(day(20));
      expect(lastBefore(db, routineId, second).anywhere?.startedAt).toBe(day(20));
      expect(lastBefore(db, routineId, third).sameVariation?.startedAt).toBe(day(22));
    });

    it('bounds the same variation and the other routines alike', () => {
      const db = seededDb();
      const routineId = saveTestRoutine(db);
      const otherRoutineId = saveTestRoutine(db, { name: 'Ficha B' });
      finishedWorkout(db, { routineId, at: day(20) });
      const other = finishedWorkout(db, { routineId: otherRoutineId, at: day(22) });
      const current = finishedWorkout(db, { routineId, at: day(24) });
      finishedWorkout(db, { routineId: otherRoutineId, at: day(26) });

      expect(lastBefore(db, routineId, current).sameVariation?.startedAt).toBe(day(20));
      expect(lastBefore(db, routineId, current).anywhere?.startedAt).toBe(day(22));
      expect(lastBefore(db, otherRoutineId, other).anywhere?.startedAt).toBe(day(20));
    });

    it('puts a workout launched for a past day where its day is, not where it was created', () => {
      const db = seededDb();
      const routineId = saveTestRoutine(db);
      finishedWorkout(db, { routineId, at: day(20), loadGrams: 40_000 });
      const newest = finishedWorkout(db, { routineId, at: day(26), loadGrams: 80_000 });
      // Launched now (its creation is the latest of all) for the 23rd, then a set is done.
      const past = launchTestPastWorkout(db, {
        routineId,
        date: '2026-11-23',
        today: '2026-11-30',
      });
      const [first] = getWorkout(db, past)?.exercises[0]?.sets ?? [];
      completeSet(db, first!.id, { kind: 'warmup', loadGrams: 60_000, reps: 9 });

      // Its last time is the 20th, not the 26th that was done before it was launched...
      const fromPast = lastBefore(db, routineId, past);
      expect(fromPast.sameVariation?.startedAt).toBe(day(20));
      expect(fromPast.sameVariation?.sets[0]).toMatchObject({ loadGrams: 40_000 });
      // ...and it is the last time of the 26th, ahead of the 20th.
      const fromNewest = lastBefore(db, routineId, newest);
      expect(fromNewest.sameVariation?.sets[0]).toMatchObject({ loadGrams: 60_000 });
    });

    it('orders two workouts of the same day by when they started', () => {
      const db = seededDb();
      const routineId = saveTestRoutine(db);
      const morning = finishedWorkout(db, { routineId, at: day(20, 8), loadGrams: 40_000 });
      const evening = withSecondWorkoutOn(db, '2026-11-20', () =>
        finishedWorkout(db, { routineId, at: day(20, 18), loadGrams: 60_000 }),
      );

      expect(lastBefore(db, routineId, morning)).toEqual({
        sameVariation: null,
        anywhere: null,
        elsewhere: null,
      });
      expect(lastBefore(db, routineId, evening).sameVariation?.startedAt).toBe(day(20, 8));
    });

    it('goes on taking the latest ended workout when no bound is given', () => {
      const db = seededDb();
      const routineId = saveTestRoutine(db);
      finishedWorkout(db, { routineId, at: day(20) });
      const middle = finishedWorkout(db, { routineId, at: day(22) });
      finishedWorkout(db, { routineId, at: day(25) });

      expect(
        getLastTimes(db, {
          exerciseId: legPress(db),
          routineId,
          variationIndex: 0,
          excludeWorkoutId: middle,
        }).sameVariation?.startedAt,
      ).toBe(day(25));
    });
  });

  describe('at the place of the workout', () => {
    /** The last times for a workout (not yet started, so not excluded by id) at `placeId`. */
    const lastAt = (db: Db, routineId: string, placeId?: string | null) =>
      getLastTimes(db, {
        exerciseId: legPress(db),
        routineId,
        variationIndex: 0,
        excludeWorkoutId: 'none',
        placeId,
      });

    it('finds the last times among the workouts at the place of the workout', () => {
      const db = seededDb();
      const routineId = saveTestRoutine(db);
      const a = createPlace(db, 'Smart Fit Centro');
      const b = createPlace(db, 'Bluefit Savassi');
      finishedWorkout(db, { routineId, at: day(20), placeId: a.id, loadGrams: 40_000 });
      finishedWorkout(db, { routineId, at: day(22), loadGrams: 50_000 });
      finishedWorkout(db, { routineId, at: day(23), placeId: b.id, loadGrams: 60_000 });

      const last = lastAt(db, routineId, a.id);

      expect(last.sameVariation?.startedAt).toBe(day(20));
      expect(last.sameVariation?.sets[0]).toMatchObject({ loadGrams: 40_000 });
      expect(last.anywhere?.startedAt).toBe(day(20));
      expect(last.elsewhere).toBeNull();
    });

    it('finds the last times among the workouts without place for a workout without place', () => {
      const db = seededDb();
      const routineId = saveTestRoutine(db);
      const a = createPlace(db, 'Smart Fit Centro');
      const b = createPlace(db, 'Bluefit Savassi');
      finishedWorkout(db, { routineId, at: day(20), placeId: a.id });
      finishedWorkout(db, { routineId, at: day(22) });
      finishedWorkout(db, { routineId, at: day(23), placeId: b.id });

      for (const last of [lastAt(db, routineId, null), lastAt(db, routineId)]) {
        expect(last.sameVariation?.startedAt).toBe(day(22));
        expect(last.anywhere?.startedAt).toBe(day(22));
        expect(last.elsewhere).toBeNull();
      }
    });

    it('gives the last time elsewhere only when the place has none', () => {
      const db = seededDb();
      const routineId = saveTestRoutine(db);
      const a = createPlace(db, 'Smart Fit Centro');
      const b = createPlace(db, 'Bluefit Savassi');
      const c = createPlace(db, 'Academia do Bairro');
      finishedWorkout(db, { routineId, at: day(20), placeId: a.id });
      finishedWorkout(db, { routineId, at: day(22) });
      finishedWorkout(db, { routineId, at: day(23), placeId: b.id, loadGrams: 70_000 });

      const atC = lastAt(db, routineId, c.id);

      expect(atC.sameVariation).toBeNull();
      expect(atC.anywhere).toBeNull();
      expect(atC.elsewhere?.startedAt).toBe(day(23));
      expect(atC.elsewhere?.sets[0]).toMatchObject({ loadGrams: 70_000 });
      expect(lastAt(db, routineId, a.id).elsewhere).toBeNull();
    });

    it('takes a workout without place as the last time elsewhere of a place', () => {
      const db = seededDb();
      const routineId = saveTestRoutine(db);
      const a = createPlace(db, 'Smart Fit Centro');
      finishedWorkout(db, { routineId, at: day(22), loadGrams: 55_000 });

      const last = lastAt(db, routineId, a.id);

      expect(last.sameVariation).toBeNull();
      expect(last.anywhere).toBeNull();
      expect(last.elsewhere?.startedAt).toBe(day(22));
    });

    it('reads no last time elsewhere when the exercise was done here in another routine', () => {
      const db = seededDb();
      const routineId = saveTestRoutine(db);
      const otherRoutineId = saveTestRoutine(db, { name: 'Ficha B' });
      const a = createPlace(db, 'Smart Fit Centro');
      const b = createPlace(db, 'Bluefit Savassi');
      finishedWorkout(db, { routineId: otherRoutineId, at: day(20), placeId: a.id });
      finishedWorkout(db, { routineId, at: day(23), placeId: b.id });

      const last = lastAt(db, routineId, a.id);

      expect(last.sameVariation).toBeNull();
      expect(last.anywhere?.startedAt).toBe(day(20));
      expect(last.elsewhere).toBeNull();
    });

    it('bounds the last time elsewhere by `before`, as the others', () => {
      const db = seededDb();
      const routineId = saveTestRoutine(db);
      const a = createPlace(db, 'Smart Fit Centro');
      const b = createPlace(db, 'Bluefit Savassi');
      const c = createPlace(db, 'Academia do Bairro');
      finishedWorkout(db, { routineId, at: day(20), placeId: a.id });
      const corrected = finishedWorkout(db, { routineId, at: day(21), placeId: c.id });
      finishedWorkout(db, { routineId, at: day(23), placeId: b.id });
      finishedWorkout(db, { routineId, at: day(25) });
      const workout = getWorkout(db, corrected);
      if (!workout) throw new Error('No workout');

      const last = getLastTimes(db, {
        exerciseId: legPress(db),
        routineId,
        variationIndex: 0,
        excludeWorkoutId: corrected,
        placeId: c.id,
        before: { date: workout.date, startedAt: workout.startedAt },
      });

      expect(last.sameVariation).toBeNull();
      expect(last.anywhere).toBeNull();
      expect(last.elsewhere?.startedAt).toBe(day(20));
    });
  });

  it('keeps showing an archived exercise in a past workout', () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    finishedWorkout(db, { routineId, at: day(20) });
    const archivedId = legPress(db);
    archiveExercise(db, archivedId);
    const current = startTestWorkout(db, { routineId, now: day(30) });

    const last = getLastTimes(db, {
      exerciseId: archivedId,
      routineId,
      variationIndex: 0,
      excludeWorkoutId: current,
    });

    expect(last.sameVariation?.sets).toHaveLength(3);
    expect(listFinishedWorkoutsOn(db, '2026-11-20')[0]?.groups).toEqual([
      'Quadríceps',
      'Costas',
      'Bíceps',
    ]);
  });
});

describe('listWorkoutHistory', () => {
  const legPress = 'Leg press 45°';
  const rosca = 'Rosca direta com barra';

  it('lists ended workouts newest first with their work, and leaves the one in progress out', () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    const older = finishTestWorkout(db, {
      routineId,
      start: new Date(2026, 10, 20, 18),
      done: [{ exercise: legPress, sets: [{ kind: 'work', loadGrams: 100_000, reps: 10 }] }],
    });
    const newer = finishTestWorkout(db, {
      routineId,
      start: new Date(2026, 10, 24, 18),
      done: [
        {
          exercise: rosca,
          sets: [
            { kind: 'warmup', loadGrams: 20_000, reps: 12 },
            { kind: 'work', loadGrams: 20_000, reps: 10 },
            { kind: 'work', loadGrams: 20_000, reps: 10 },
          ],
        },
      ],
    });
    startTestWorkout(db, { routineId, now: new Date(2026, 10, 26, 18).getTime() });

    const history = listWorkoutHistory(db, 'all');

    expect(history.map((item) => item.id)).toEqual([newer, older]);
    expect(history.map((item) => item.work)).toEqual([400_000, 1_000_000]);
    expect(history[0]).toMatchObject({
      title: 'Ficha A, variação A1',
      titleParts: { name: 'Ficha A', variation: 'A1' },
      status: 'incomplete',
      date: '2026-11-24',
      timesKnown: true,
      groups: ['Quadríceps', 'Costas', 'Bíceps'],
    });
  });

  it('counts a set recorded per side twice in the work of the history', () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    const id = finishTestWorkout(db, {
      routineId,
      start: new Date(2026, 10, 24, 18),
      done: [
        {
          exercise: rosca,
          sets: [
            { kind: 'warmup', loadGrams: 10_000, reps: 12 },
            { kind: 'work', loadGrams: 20_000, reps: 10 },
            { kind: 'work', loadGrams: 30_000, reps: 10 },
          ],
        },
      ],
    });
    expect(listWorkoutHistory(db, 'all')[0]?.work).toBe(500_000);

    markPerSide(db, id, 20_000);
    markPerSide(db, id, 10_000);

    // 20 kg a side × 10 + 30 kg total × 10; the warm-up is never work.
    expect(listWorkoutHistory(db, 'all')[0]?.work).toBe(700_000);
  });

  it('filters completed and incomplete workouts', () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    const incomplete = finishTestWorkout(db, {
      routineId,
      start: new Date(2026, 10, 20, 18),
      done: [{ exercise: legPress, sets: [{ kind: 'work', loadGrams: 100_000, reps: 10 }] }],
    });
    const completed = finishTestWorkout(db, {
      routineId,
      variationIndex: 1,
      start: new Date(2026, 10, 24, 18),
      done: [
        {
          exercise: 'Agachamento livre',
          sets: [
            { kind: 'warmup', loadGrams: 20_000, reps: 12 },
            { kind: 'work', loadGrams: 80_000, reps: 10 },
            { kind: 'work', loadGrams: 80_000, reps: 10 },
          ],
        },
      ],
    });
    startTestWorkout(db, { routineId, now: new Date(2026, 10, 26, 18).getTime() });

    expect(getWorkout(db, completed)?.status).toBe('completed');
    expect(listWorkoutHistory(db, 'completed').map((item) => item.id)).toEqual([completed]);
    expect(listWorkoutHistory(db, 'incomplete').map((item) => item.id)).toEqual([incomplete]);
    expect(listWorkoutHistory(db, 'all').map((item) => item.id)).toEqual([completed, incomplete]);
  });

  it('orders a workout launched for a past day by its date, with timesKnown false', () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    const done = [
      { exercise: legPress, sets: [{ kind: 'work' as const, loadGrams: 50_000, reps: 10 }] },
    ];
    const older = finishTestWorkout(db, { routineId, start: new Date(2026, 10, 20, 18), done });
    const newer = finishTestWorkout(db, { routineId, start: new Date(2026, 10, 28, 18), done });
    // Launched on 2026-12-01 for 2026-11-24: created last, but dated between the two.
    const spy = jest.spyOn(Date, 'now').mockReturnValue(new Date(2026, 11, 1, 12).getTime());
    let launched: string;
    try {
      launched = launchTestPastWorkout(db, { routineId, date: '2026-11-24', today: '2026-12-01' });
    } finally {
      spy.mockRestore();
    }

    const history = listWorkoutHistory(db, 'all');

    expect(history.map((item) => item.id)).toEqual([newer, launched, older]);
    expect(history.map((item) => item.timesKnown)).toEqual([true, false, true]);
    expect(history[1]?.work).toBe(0);
  });

  it('gives zero work to a workout with only timed or bodyweight sets', () => {
    const db = seededDb();
    const prancha = saveExercise(db, {
      name: 'Prancha',
      group: { newName: 'Abdômen' },
      measure: 'time',
    }).id;
    const routineId = saveTestRoutine(db, {
      variations: [
        {
          exercises: [
            {
              exerciseId: prancha,
              exerciseName: 'Prancha',
              groupName: 'Abdômen',
              measure: 'time',
              sets: [{ kind: 'work', loadGrams: 0, reps: null, seconds: 45 }],
            },
            exerciseDraft(db, rosca, [{ kind: 'work', loadGrams: 0, reps: 12 }]),
          ],
        },
      ],
    });
    const id = finishTestWorkout(db, {
      routineId,
      start: new Date(2026, 10, 24, 18),
      done: [
        {
          exercise: 'Prancha',
          sets: [{ kind: 'work', measure: 'time', loadGrams: 0, seconds: 45 }],
        },
        { exercise: rosca, sets: [{ kind: 'work', loadGrams: 0, reps: 12 }] },
      ],
    });

    const item = listWorkoutHistory(db, 'all').find((entry) => entry.id === id);

    expect(item?.status).toBe('completed');
    expect(item?.work).toBe(0);
  });

  it('reads the sets of all listed workouts in one query, however many there are', () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    const done = [
      { exercise: legPress, sets: [{ kind: 'work' as const, loadGrams: 50_000, reps: 10 }] },
    ];
    const client = (db as unknown as { $client: { prepare: (sql: string) => unknown } }).$client;
    const statements = () => {
      const prepare = jest.spyOn(client, 'prepare');
      listWorkoutHistory(db, 'all');
      const used = prepare.mock.calls.length;
      prepare.mockRestore();
      return used;
    };

    finishTestWorkout(db, { routineId, start: new Date(2026, 10, 20, 18), done });
    const withOne = statements();
    finishTestWorkout(db, { routineId, start: new Date(2026, 10, 21, 18), done });
    finishTestWorkout(db, { routineId, start: new Date(2026, 10, 22, 18), done });

    expect(statements()).toBe(withOne);
  });
});
