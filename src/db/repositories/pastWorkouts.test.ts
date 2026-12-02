import { count, eq } from 'drizzle-orm';

import { absences, workoutExercises, workouts, workoutSets } from '../schema';
import { ValidationError, type Db } from '../types';
import { getRoutineDraft } from './routines';
import { getLastTimes } from './workoutQueries';
import { closeStaleWorkout, finishWorkout, reopenWorkout } from './workoutLifecycle';
import { completeSet, getActiveWorkout, getWorkout, nextVariationIndex } from './workouts';
import { registerAbsence } from './planning';
import { createPastWorkout, setWorkoutTimes } from './pastWorkouts';
import { createPlace } from './places';
import { exerciseId, saveTestRoutine, seededDb } from '@/testing/routineFixtures';
import { startTestWorkout } from '@/testing/workoutFixtures';

const HOUR = 60 * 60 * 1000;
const TODAY = '2026-12-01';
const PAST = '2026-11-28';

function at(iso: string, hour: number, minute = 0): number {
  const [year, month, day] = iso.split('-').map(Number);
  return new Date(year ?? 0, (month ?? 1) - 1, day ?? 1, hour, minute).getTime();
}

function pastInput(db: Db, routineId: string, variationIndex = 0, date = PAST) {
  const stored = getRoutineDraft(db, routineId);
  const variation = stored?.draft.variations[variationIndex];
  if (!variation) throw new Error('Variation not found');
  return {
    routineId,
    variationIndex,
    date,
    exercises: variation.exercises.map((exercise) => ({
      exerciseId: exercise.exerciseId,
      originalExerciseId: null,
      sets: exercise.sets,
    })),
  };
}

function setup() {
  const db = seededDb();
  const routineId = saveTestRoutine(db);
  return { db, routineId };
}

function allSets(db: Db, workoutId: string) {
  return (getWorkout(db, workoutId)?.exercises ?? []).flatMap((exercise) => exercise.sets);
}

function thrownBy(action: () => void): unknown {
  try {
    action();
  } catch (error) {
    return error;
  }
  return undefined;
}

function expectRefusal(action: () => void, message: string): void {
  const error = thrownBy(action);
  expect(error).toBeInstanceOf(ValidationError);
  expect((error as ValidationError).message).toBe(message);
}

function rowCount(db: Db, table: typeof workouts | typeof workoutExercises | typeof workoutSets) {
  return db.select({ total: count() }).from(table).get()?.total ?? 0;
}

describe('createPastWorkout', () => {
  it('creates an ended, incomplete workout on the past day with every set pending', () => {
    const { db, routineId } = setup();

    const { id } = createPastWorkout(db, pastInput(db, routineId), TODAY);

    const workout = getWorkout(db, id);
    expect(workout).toMatchObject({
      routineId,
      routineName: 'Ficha A',
      variationIndex: 0,
      status: 'incomplete',
      date: PAST,
      timesKnown: false,
      startedAt: at(PAST, 12),
      endedAt: at(PAST, 12),
      pausedAt: null,
      segmentStartedAt: at(PAST, 12),
      elapsedMs: 0,
      lastSetAt: null,
      elapsedAtLastSetMs: 0,
      currentPosition: 0,
    });
    expect(workout?.exercises).toHaveLength(4);
    const sets = allSets(db, id);
    expect(sets).toHaveLength(12);
    expect(sets.every((set) => set.completedAt === null && set.loadGrams === null)).toBe(true);
    expect(sets.every((set) => set.planned && set.plannedLoadGrams !== null)).toBe(true);
  });

  it('marks its times as unknown and keeps it out of the way of a workout in progress', () => {
    const { db, routineId } = setup();
    const activeId = startTestWorkout(db, { routineId, now: at(TODAY, 9) });

    const { id } = createPastWorkout(db, pastInput(db, routineId), TODAY);

    expect(getWorkout(db, id)?.timesKnown).toBe(false);
    expect(getWorkout(db, activeId)?.timesKnown).toBe(true);
    expect(getActiveWorkout(db)?.id).toBe(activeId);
    expect(getWorkout(db, activeId)?.status).toBe('in_progress');
  });

  it('replaces the absence of that day', () => {
    const { db, routineId } = setup();
    registerAbsence(db, PAST, routineId, TODAY);

    const { id } = createPastWorkout(db, pastInput(db, routineId), TODAY);

    const rows = db.select().from(absences).where(eq(absences.date, PAST)).all();
    expect(rows).toHaveLength(1);
    expect(rows[0]?.dismissedAt).not.toBeNull();
    expect(getWorkout(db, id)?.date).toBe(PAST);
  });

  it('refuses today, a future day and an empty exercise list', () => {
    const { db, routineId } = setup();

    for (const date of [TODAY, '2026-12-02']) {
      expectRefusal(
        () => createPastWorkout(db, pastInput(db, routineId, 0, date), TODAY),
        'Escolha um dia que já passou.',
      );
    }
    expectRefusal(
      () => createPastWorkout(db, { ...pastInput(db, routineId), exercises: [] }, TODAY),
      'O treino precisa de pelo menos um exercício.',
    );
    expect([
      rowCount(db, workouts),
      rowCount(db, workoutExercises),
      rowCount(db, workoutSets),
    ]).toEqual([0, 0, 0]);
  });

  it('refuses a day that already has a workout, in progress included, leaving nothing behind', () => {
    const { db, routineId } = setup();
    createPastWorkout(db, pastInput(db, routineId), TODAY);
    expectRefusal(
      () => createPastWorkout(db, pastInput(db, routineId, 1), TODAY),
      'Já existe um treino neste dia.',
    );
    expect(rowCount(db, workouts)).toBe(1);

    const other = startTestWorkout(db, { routineId, now: at('2026-11-27', 18) });
    expectRefusal(
      () => createPastWorkout(db, pastInput(db, routineId, 0, '2026-11-27'), TODAY),
      'Já existe um treino neste dia.',
    );
    expect(getWorkout(db, other)?.status).toBe('in_progress');
    expect(rowCount(db, workouts)).toBe(2);
  });

  it('does not mind an absence on the day, which it undoes', () => {
    const { db, routineId } = setup();
    registerAbsence(db, PAST, routineId, TODAY);

    expect(() => createPastWorkout(db, pastInput(db, routineId), TODAY)).not.toThrow();
  });

  it('refuses a routine that is not available, leaving nothing behind', () => {
    const { db, routineId } = setup();
    const input = pastInput(db, routineId);

    expectRefusal(
      () => createPastWorkout(db, { ...input, routineId: 'missing' }, TODAY),
      'Esta ficha não está disponível.',
    );
    expect(rowCount(db, workouts)).toBe(0);
  });

  it('counts for the variation alternation and for the last time of its exercises once sets are done', () => {
    const { db, routineId } = setup();
    const { id } = createPastWorkout(db, pastInput(db, routineId, 0), TODAY);
    const legPress = exerciseId(db, 'Leg press 45°');
    const lastTimes = (excludeWorkoutId: string) =>
      getLastTimes(db, { exerciseId: legPress, routineId, variationIndex: 0, excludeWorkoutId });
    const current = startTestWorkout(db, { routineId, variationIndex: 1, now: at(TODAY, 9) });

    // It is an ended workout, so the next variation already follows it...
    expect(nextVariationIndex(db, routineId, 2)).toBe(1);
    // ...but its exercises have no last time while every set is pending.
    expect(lastTimes(current).sameVariation).toBeNull();

    const [first] = allSets(db, id);
    if (!first) throw new Error('No set');
    completeSet(db, first.id, { kind: 'warmup', loadGrams: 30_000, reps: 12 });

    expect(lastTimes(current).sameVariation).toMatchObject({ startedAt: at(PAST, 12) });
    expect(lastTimes(current).anywhere?.sets[0]).toMatchObject({ done: true, loadGrams: 30_000 });
  });

  it('is not closed as forgotten, and cannot be reopened', () => {
    const { db, routineId } = setup();
    const { id } = createPastWorkout(db, pastInput(db, routineId), TODAY);

    expect(closeStaleWorkout(db, at(TODAY, 20))).toBe('none');
    expectRefusal(
      () => reopenWorkout(db, id),
      'Este treino foi lançado em outra data. Preencha as séries e marque como concluído.',
    );
    expect(getWorkout(db, id)?.status).toBe('incomplete');
  });

  it('stamps a set done afterwards with the end of the workout, and never moves the clock', () => {
    const { db, routineId } = setup();
    const { id } = createPastWorkout(db, pastInput(db, routineId), TODAY);
    const [first, second] = allSets(db, id);
    if (!first || !second) throw new Error('No sets');

    completeSet(db, first.id, { kind: 'warmup', loadGrams: 30_000, reps: 12 }, at(TODAY, 8));

    expect(getWorkout(db, id)?.exercises[0]?.sets[0]?.completedAt).toBe(at(PAST, 12));
    expect(getWorkout(db, id)).toMatchObject({ lastSetAt: null, elapsedAtLastSetMs: 0 });

    setWorkoutTimes(db, id, { startedAt: at(PAST, 18), endedAt: at(PAST, 19, 15) });
    completeSet(db, second.id, { kind: 'work', loadGrams: 60_000, reps: 10 }, at(TODAY, 8));

    const [doneFirst, doneSecond] = allSets(db, id);
    expect(doneFirst?.completedAt).toBe(at(PAST, 12)); // not re-stamped by setWorkoutTimes
    expect(doneSecond?.completedAt).toBe(at(PAST, 19, 15)); // stamped with the new end
  });
});

describe('a past workout and its place', () => {
  it('launches a past workout at the chosen place', () => {
    const { db, routineId } = setup();
    const place = createPlace(db, 'Bluefit Savassi');

    const { id } = createPastWorkout(db, { ...pastInput(db, routineId), placeId: place.id }, TODAY);
    const other = createPastWorkout(db, pastInput(db, routineId, 0, '2026-11-27'), TODAY).id;

    expect(getWorkout(db, id)).toMatchObject({ placeId: place.id, placeName: 'Bluefit Savassi' });
    expect(getWorkout(db, other)).toMatchObject({ placeId: null, placeName: null });
  });

  it('refuses a place that does not exist, writing nothing', () => {
    const { db, routineId } = setup();

    expectRefusal(
      () => createPastWorkout(db, { ...pastInput(db, routineId), placeId: 'nowhere' }, TODAY),
      'Este local não está disponível.',
    );
    expect(rowCount(db, workouts)).toBe(0);
  });
});

describe('setWorkoutTimes', () => {
  it('sets start and end by hand, making the duration their interval', () => {
    const { db, routineId } = setup();
    const { id } = createPastWorkout(db, pastInput(db, routineId), TODAY);
    const startedAt = at(PAST, 18, 10);
    const endedAt = at(PAST, 19, 5);

    setWorkoutTimes(db, id, { startedAt, endedAt });

    expect(getWorkout(db, id)).toMatchObject({
      status: 'incomplete',
      date: PAST,
      timesKnown: true,
      startedAt,
      endedAt,
      elapsedMs: endedAt - startedAt,
      elapsedAtLastSetMs: endedAt - startedAt,
    });
  });

  it('accepts an end after midnight and corrects a workout that was done on the phone', () => {
    const { db, routineId } = setup();
    const workoutId = startTestWorkout(db, { routineId, now: at(PAST, 23, 30) });
    const [first] = allSets(db, workoutId);
    if (!first) throw new Error('No set');
    completeSet(db, first.id, { kind: 'warmup', loadGrams: 30_000, reps: 12 }, at(PAST, 23, 40));
    finishWorkout(db, workoutId);
    const endedAt = at(PAST, 23, 30) + 90 * 60_000;

    setWorkoutTimes(db, workoutId, { startedAt: at(PAST, 23, 30), endedAt });

    expect(getWorkout(db, workoutId)).toMatchObject({ date: PAST, endedAt, timesKnown: true });
    expect(getWorkout(db, workoutId)?.elapsedMs).toBe(90 * 60_000);
  });

  it('moves the last set time to the new end, so a reopened workout cannot end before it starts', () => {
    const { db, routineId } = setup();
    const workoutId = startTestWorkout(db, { routineId, now: at(PAST, 18) });
    const [first] = allSets(db, workoutId);
    if (!first) throw new Error('No set');
    completeSet(db, first.id, { kind: 'warmup', loadGrams: 30_000, reps: 12 }, at(PAST, 18, 10));
    finishWorkout(db, workoutId);

    setWorkoutTimes(db, workoutId, { startedAt: at(PAST, 20), endedAt: at(PAST, 21) });
    expect(getWorkout(db, workoutId)).toMatchObject({ lastSetAt: at(PAST, 21) });

    reopenWorkout(db, workoutId, at(TODAY, 8));
    finishWorkout(db, workoutId);
    const ended = getWorkout(db, workoutId);
    expect(ended?.endedAt).toBeGreaterThanOrEqual(ended?.startedAt ?? 0);
  });

  it('refuses an end before the start, a start on another day, and a workout in progress', () => {
    const { db, routineId } = setup();
    const { id } = createPastWorkout(db, pastInput(db, routineId), TODAY);
    const before = getWorkout(db, id);

    expectRefusal(
      () => setWorkoutTimes(db, id, { startedAt: at(PAST, 19), endedAt: at(PAST, 18) }),
      'Horário inválido.',
    );
    expectRefusal(
      () => setWorkoutTimes(db, id, { startedAt: at(PAST, 19), endedAt: at(PAST, 19) }),
      'Horário inválido.',
    );
    expectRefusal(
      () =>
        setWorkoutTimes(db, id, { startedAt: at('2026-11-29', 18), endedAt: at('2026-11-29', 19) }),
      'Horário inválido.',
    );
    expectRefusal(
      () => setWorkoutTimes(db, id, { startedAt: at(PAST, 1), endedAt: at(PAST, 1) + 25 * HOUR }),
      'Horário inválido.',
    );
    expect(getWorkout(db, id)).toEqual(before);

    const activeId = startTestWorkout(db, { routineId, now: at(TODAY, 9) });
    expect(() =>
      setWorkoutTimes(db, activeId, { startedAt: at(TODAY, 9), endedAt: at(TODAY, 10) }),
    ).toThrow(ValidationError);
    expect(getWorkout(db, activeId)?.status).toBe('in_progress');
  });

  it('leaves the time of each set untouched', () => {
    const { db, routineId } = setup();
    const workoutId = startTestWorkout(db, { routineId, now: at(PAST, 18) });
    const sets = allSets(db, workoutId).slice(0, 3);
    sets.forEach((set, index) => {
      completeSet(
        db,
        set.id,
        { kind: set.kind, loadGrams: 50_000, reps: 10 },
        at(PAST, 18, 10 + index),
      );
    });
    finishWorkout(db, workoutId);
    const stamps = () => allSets(db, workoutId).map((set) => set.completedAt);
    const before = stamps();

    setWorkoutTimes(db, workoutId, { startedAt: at(PAST, 17, 30), endedAt: at(PAST, 19, 30) });

    expect(stamps()).toEqual(before);
    expect(before.slice(0, 3)).toEqual([at(PAST, 18, 10), at(PAST, 18, 11), at(PAST, 18, 12)]);
  });
});

describe('a workout launched for a past day', () => {
  const launchedAt = at(TODAY, 8);

  function launch(db: Db, routineId: string): string {
    const spy = jest.spyOn(Date, 'now').mockReturnValue(launchedAt);
    try {
      return createPastWorkout(db, pastInput(db, routineId), TODAY).id;
    } finally {
      spy.mockRestore();
    }
  }

  it('is a past entry, while a live workout is not', () => {
    const { db, routineId } = setup();
    const pastId = launch(db, routineId);
    const liveId = startTestWorkout(db, { routineId, now: at(TODAY, 9) });

    expect(getWorkout(db, pastId)?.pastEntry).toBe(true);
    expect(getWorkout(db, liveId)?.pastEntry).toBe(false);
  });

  it('can never be reopened, before or after its times are set by hand', () => {
    const { db, routineId } = setup();
    const id = launch(db, routineId);
    const message =
      'Este treino foi lançado em outra data. Preencha as séries e marque como concluído.';

    expectRefusal(() => reopenWorkout(db, id), message);
    setWorkoutTimes(db, id, { startedAt: at(PAST, 18), endedAt: at(PAST, 19) });
    expect(getWorkout(db, id)).toMatchObject({ timesKnown: true, pastEntry: true });
    expectRefusal(() => reopenWorkout(db, id), message);
    expect(getWorkout(db, id)?.status).toBe('incomplete');
    expect(getActiveWorkout(db)).toBeNull();
  });

  it('still lets an ordinary unfinished workout from an earlier day be reopened', () => {
    const { db, routineId } = setup();
    const workoutId = startTestWorkout(db, { routineId, now: at(PAST, 18) });
    const [first] = allSets(db, workoutId);
    if (!first) throw new Error('No set');
    completeSet(db, first.id, { kind: 'warmup', loadGrams: 30_000, reps: 12 }, at(PAST, 18, 10));
    finishWorkout(db, workoutId);

    expect(getWorkout(db, workoutId)).toMatchObject({ pastEntry: false, timesKnown: true });
    reopenWorkout(db, workoutId, at(TODAY, 8));
    expect(getWorkout(db, workoutId)?.status).toBe('in_progress');
  });
});
