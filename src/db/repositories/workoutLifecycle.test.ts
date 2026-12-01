import { count, eq } from 'drizzle-orm';

import { seededDb } from '@/testing/routineFixtures';
import { startTestWorkout } from '@/testing/workoutFixtures';

import { workoutExercises, workouts, workoutSets } from '../schema';
import { ValidationError, type Db } from '../types';
import { isRoutineUsed } from './routines';
import {
  closeStaleWorkout,
  deleteWorkout,
  finishWorkout,
  markWorkoutCompleted,
  pauseWorkout,
  reopenWorkout,
  resumeWorkout,
  STALE_WORKOUT_QUIET_MS,
} from './workoutLifecycle';
import { completeSet, getWorkout } from './workouts';

const start = new Date(2026, 10, 30, 18, 0).getTime();
const minute = 60_000;
const nextDay = new Date(2026, 11, 1, 18, 0).getTime();

function setup(now: number = start) {
  const db = seededDb();
  const workoutId = startTestWorkout(db, { now });
  return { db, workoutId };
}

function allSets(db: Db, workoutId: string) {
  return (getWorkout(db, workoutId)?.exercises ?? []).flatMap((exercise) => exercise.sets);
}

/** Completes the first `limit` pending sets (all of them by default), one minute apart. */
function doSets(db: Db, workoutId: string, from: number, limit: number = Infinity): number {
  let at = from;
  for (const set of allSets(db, workoutId).slice(0, limit)) {
    at += minute;
    completeSet(db, set.id, { kind: set.kind, loadGrams: 50_000, reps: 10 }, at);
  }
  return at;
}

function row(db: Db, workoutId: string) {
  const found = db.select().from(workouts).where(eq(workouts.id, workoutId)).get();
  if (!found) throw new Error('No workout row');
  return found;
}

function tableCounts(db: Db): number[] {
  return [workouts, workoutExercises, workoutSets].map(
    (table) => db.select({ total: count() }).from(table).get()?.total ?? 0,
  );
}

function thrownBy(action: () => unknown): unknown {
  try {
    action();
  } catch (error) {
    return error;
  }
  return undefined;
}

describe('pauseWorkout and resumeWorkout', () => {
  it('pauses and resumes, counting only running time', () => {
    const { db, workoutId } = setup();

    pauseWorkout(db, workoutId, start + 10 * minute);
    expect(row(db, workoutId)).toMatchObject({
      pausedAt: start + 10 * minute,
      elapsedMs: 10 * minute,
    });

    resumeWorkout(db, workoutId, start + 25 * minute);
    expect(row(db, workoutId)).toMatchObject({
      pausedAt: null,
      elapsedMs: 10 * minute,
      segmentStartedAt: start + 25 * minute,
    });
  });

  it('does nothing when pausing a paused workout or resuming a running one', () => {
    const { db, workoutId } = setup();

    resumeWorkout(db, workoutId, start + 5 * minute);
    expect(row(db, workoutId)).toMatchObject({ pausedAt: null, segmentStartedAt: start });

    pauseWorkout(db, workoutId, start + 10 * minute);
    pauseWorkout(db, workoutId, start + 20 * minute);
    expect(row(db, workoutId)).toMatchObject({
      pausedAt: start + 10 * minute,
      elapsedMs: 10 * minute,
    });
  });
});

describe('finishWorkout', () => {
  it('ends as completed when every set is done, at the time of the last set', () => {
    const { db, workoutId } = setup();
    const last = doSets(db, workoutId, start);

    expect(finishWorkout(db, workoutId)).toBe('completed');

    expect(row(db, workoutId)).toMatchObject({
      status: 'completed',
      endedAt: last,
      elapsedMs: last - start,
    });
  });

  it('ends as completed when the sets left belong to skipped exercises', () => {
    const { db, workoutId } = setup();
    const [first, ...others] = getWorkout(db, workoutId)?.exercises ?? [];
    for (const set of first?.sets ?? []) {
      completeSet(db, set.id, { kind: set.kind, loadGrams: 50_000, reps: 10 }, start + minute);
    }
    for (const exercise of others) {
      db.update(workoutExercises)
        .set({ skipped: true })
        .where(eq(workoutExercises.id, exercise.id))
        .run();
    }

    expect(finishWorkout(db, workoutId)).toBe('completed');
  });

  it('ends as incomplete when sets are left', () => {
    const { db, workoutId } = setup();
    const last = doSets(db, workoutId, start, 2);

    expect(finishWorkout(db, workoutId)).toBe('incomplete');

    expect(row(db, workoutId)).toMatchObject({
      status: 'incomplete',
      endedAt: last,
      elapsedMs: last - start,
    });
  });

  it('ends a paused workout at its last set, no longer paused', () => {
    const { db, workoutId } = setup();
    const last = doSets(db, workoutId, start, 1);
    pauseWorkout(db, workoutId, last + 5 * minute);

    expect(finishWorkout(db, workoutId)).toBe('incomplete');

    expect(row(db, workoutId)).toMatchObject({
      endedAt: last,
      elapsedMs: last - start,
      pausedAt: null,
    });
  });

  it('discards a workout ended with no set done: no row is left', () => {
    const { db, workoutId } = setup();

    expect(finishWorkout(db, workoutId)).toBe('discarded');

    expect(tableCounts(db)).toEqual([0, 0, 0]);
    expect(getWorkout(db, workoutId)).toBeNull();
  });

  it('refuses a workout that is not in progress', () => {
    const { db, workoutId } = setup();
    doSets(db, workoutId, start, 1);
    finishWorkout(db, workoutId);

    expect(() => finishWorkout(db, workoutId)).toThrow('Workout is not in progress');
    expect(row(db, workoutId).status).toBe('incomplete');
  });
});

describe('reopenWorkout', () => {
  it('reopens an incomplete workout and refuses when another is in progress', () => {
    const { db, workoutId } = setup();
    const last = doSets(db, workoutId, start, 2);
    finishWorkout(db, workoutId);

    reopenWorkout(db, workoutId, last + 30 * minute);
    expect(row(db, workoutId)).toMatchObject({
      status: 'in_progress',
      endedAt: null,
      pausedAt: null,
      segmentStartedAt: last + 30 * minute,
      elapsedMs: last - start,
    });

    finishWorkout(db, workoutId);
    const otherId = startTestWorkout(db, { now: nextDay, variationIndex: 1 });
    const error = thrownBy(() => reopenWorkout(db, workoutId, nextDay + 10 * minute));
    expect(error).toBeInstanceOf(ValidationError);
    expect((error as ValidationError).message).toBe('Já existe um treino em andamento.');
    expect(row(db, workoutId).status).toBe('incomplete');
    expect(row(db, otherId).status).toBe('in_progress');
  });

  it('refuses a workout that is not incomplete', () => {
    const { db, workoutId } = setup();
    doSets(db, workoutId, start);
    finishWorkout(db, workoutId);

    expect(() => reopenWorkout(db, workoutId)).toThrow('Workout is not incomplete');
    expect(row(db, workoutId).status).toBe('completed');
  });
});

describe('markWorkoutCompleted', () => {
  it('marks an incomplete workout as completed without touching sets or times', () => {
    const { db, workoutId } = setup();
    doSets(db, workoutId, start, 3);
    finishWorkout(db, workoutId);
    const before = getWorkout(db, workoutId);

    markWorkoutCompleted(db, workoutId);

    const after = getWorkout(db, workoutId);
    expect(after?.status).toBe('completed');
    expect({ ...after, status: 'incomplete' }).toEqual(before);
  });

  it('leaves alone a workout that is not incomplete', () => {
    const { db, workoutId } = setup();

    markWorkoutCompleted(db, workoutId);

    expect(row(db, workoutId).status).toBe('in_progress');
  });
});

describe('deleteWorkout', () => {
  it('deletes a workout with all its rows, making the routine unused again', () => {
    const { db, workoutId } = setup();
    const routineId = row(db, workoutId).routineId;
    doSets(db, workoutId, start, 3);
    expect(isRoutineUsed(db, routineId)).toBe(true);

    deleteWorkout(db, workoutId);

    expect(tableCounts(db)).toEqual([0, 0, 0]);
    expect(isRoutineUsed(db, routineId)).toBe(false);
  });

  it('keeps the other workouts', () => {
    const { db, workoutId } = setup();
    doSets(db, workoutId, start, 1);
    finishWorkout(db, workoutId);
    const otherId = startTestWorkout(db, { now: nextDay });
    const otherSets = allSets(db, otherId).length;

    deleteWorkout(db, workoutId);

    expect(getWorkout(db, workoutId)).toBeNull();
    expect(allSets(db, otherId)).toHaveLength(otherSets);
  });
});

describe('closeStaleWorkout', () => {
  it('closes a workout left open on an earlier day as incomplete, ending at its last set', () => {
    const { db, workoutId } = setup();
    const last = doSets(db, workoutId, start, 2);

    const outcome = closeStaleWorkout(db, new Date(2026, 11, 1, 9, 0).getTime());

    expect(outcome).toBe('incomplete');
    expect(row(db, workoutId)).toMatchObject({ status: 'incomplete', endedAt: last });
  });

  it('closes as incomplete even when every set was done', () => {
    const { db, workoutId } = setup();
    const last = doSets(db, workoutId, start);

    const outcome = closeStaleWorkout(db, new Date(2026, 11, 1, 9, 0).getTime());

    expect(outcome).toBe('incomplete');
    expect(row(db, workoutId)).toMatchObject({ status: 'incomplete', endedAt: last });
  });

  it('discards a workout left open on an earlier day with no set done', () => {
    const { db, workoutId } = setup();

    const outcome = closeStaleWorkout(db, new Date(2026, 11, 1, 9, 0).getTime());

    expect(outcome).toBe('discarded');
    expect(getWorkout(db, workoutId)).toBeNull();
    expect(tableCounts(db)).toEqual([0, 0, 0]);
  });

  it('leaves alone a workout started at 23:50 with a set done at 00:05, checked at 00:10', () => {
    const { db, workoutId } = setup(new Date(2026, 10, 30, 23, 50).getTime());
    const [firstSet] = allSets(db, workoutId);
    completeSet(
      db,
      firstSet!.id,
      { kind: 'warmup', loadGrams: 20_000, reps: 12 },
      new Date(2026, 11, 1, 0, 5).getTime(),
    );

    const outcome = closeStaleWorkout(db, new Date(2026, 11, 1, 0, 10).getTime());

    expect(outcome).toBe('none');
    expect(row(db, workoutId).status).toBe('in_progress');
  });

  it('leaves alone a workout whose last set was at 23:58 and is checked at 00:01', () => {
    const { db, workoutId } = setup(new Date(2026, 10, 30, 23, 0).getTime());
    const [firstSet] = allSets(db, workoutId);
    completeSet(
      db,
      firstSet!.id,
      { kind: 'warmup', loadGrams: 20_000, reps: 12 },
      new Date(2026, 10, 30, 23, 58).getTime(),
    );

    const outcome = closeStaleWorkout(db, new Date(2026, 11, 1, 0, 1).getTime());

    expect(outcome).toBe('none');
    expect(row(db, workoutId).status).toBe('in_progress');
  });

  it('closes a workout whose last activity was yesterday at 20:00 when checked today at 08:00', () => {
    const { db, workoutId } = setup(new Date(2026, 10, 30, 19, 0).getTime());
    const [firstSet] = allSets(db, workoutId);
    const last = new Date(2026, 10, 30, 20, 0).getTime();
    completeSet(db, firstSet!.id, { kind: 'warmup', loadGrams: 20_000, reps: 12 }, last);

    const outcome = closeStaleWorkout(db, new Date(2026, 11, 1, 8, 0).getTime());

    expect(outcome).toBe('incomplete');
    expect(row(db, workoutId)).toMatchObject({ status: 'incomplete', endedAt: last });
  });

  it('closes only once the quiet period has passed since the last activity on an earlier day', () => {
    const { db, workoutId } = setup(new Date(2026, 10, 30, 22, 0).getTime());
    const [firstSet] = allSets(db, workoutId);
    const last = new Date(2026, 10, 30, 22, 30).getTime();
    completeSet(db, firstSet!.id, { kind: 'warmup', loadGrams: 20_000, reps: 12 }, last);

    expect(closeStaleWorkout(db, last + STALE_WORKOUT_QUIET_MS - 1)).toBe('none');
    expect(closeStaleWorkout(db, last + STALE_WORKOUT_QUIET_MS)).toBe('incomplete');
  });

  it('keeps a set done after midnight in a workout that continues', () => {
    const { db, workoutId } = setup(new Date(2026, 10, 30, 23, 0).getTime());
    const [first, second] = allSets(db, workoutId);
    completeSet(
      db,
      first!.id,
      { kind: 'warmup', loadGrams: 20_000, reps: 12 },
      new Date(2026, 10, 30, 23, 58).getTime(),
    );
    expect(closeStaleWorkout(db, new Date(2026, 11, 1, 0, 1).getTime())).toBe('none');
    const after = new Date(2026, 11, 1, 0, 3).getTime();
    completeSet(db, second!.id, { kind: 'warmup', loadGrams: 20_000, reps: 12 }, after);

    expect(closeStaleWorkout(db, new Date(2026, 11, 1, 0, 10).getTime())).toBe('none');
    expect(row(db, workoutId).status).toBe('in_progress');
    expect(allSets(db, workoutId).filter((set) => set.completedAt !== null)).toHaveLength(2);
  });

  it('leaves alone a workout that was paused on the same day', () => {
    const { db, workoutId } = setup();
    pauseWorkout(db, workoutId, start + 10 * minute);

    expect(closeStaleWorkout(db, new Date(2026, 10, 30, 23, 59).getTime())).toBe('none');
    expect(row(db, workoutId).status).toBe('in_progress');
  });

  it('does nothing when no workout is in progress', () => {
    const db = seededDb();

    expect(closeStaleWorkout(db, start)).toBe('none');

    const workoutId = startTestWorkout(db, { now: start });
    doSets(db, workoutId, start, 1);
    finishWorkout(db, workoutId);
    expect(closeStaleWorkout(db, new Date(2026, 11, 5, 9, 0).getTime())).toBe('none');
    expect(row(db, workoutId).status).toBe('incomplete');
  });
});
