import { sql } from 'drizzle-orm';

import { parseDays, parseHrv, parseNights } from '@/domain/garmin/parse';
import { daysAnswer, hrvAnswer, nightsAnswer } from '@/domain/garmin/testing/fixtures';

import { createTestDb } from '../testing/createTestDb';
import { activityRow, insertWorkout } from '../testing/garmin';
import {
  activitiesWaitingForFile,
  nightsWaitingForHeartRate,
  relink,
  saveActivityFile,
  saveNightHeartRate,
  upsertActivities,
  upsertDays,
  upsertHrv,
  upsertLastReadings,
  upsertNights,
  writeLinks,
} from './garmin';
import {
  activitiesBetween,
  activityOfWorkout,
  daysBetween,
  firstWorkoutDate,
  lastRecoverySource,
  nightOf,
  trainedDaysBetween,
  workoutsWithNightScore,
  nightsBetween,
} from './garminQueries';
import { setWorkoutTimes } from './pastWorkouts';
import { deleteWorkout } from './workoutLifecycle';

const H = 3_600_000;
const D8 = new Date(2026, 11, 8, 18, 0).getTime();

function count(db: ReturnType<typeof createTestDb>, table: string): number {
  return db.get<{ n: number }>(sql.raw(`SELECT count(*) AS n FROM ${table}`))?.n ?? 0;
}

describe('storing the watch data', () => {
  it('keeps one row when the same answer is stored twice', () => {
    const db = createTestDb();
    upsertDays(db, parseDays(daysAnswer));
    upsertDays(db, parseDays(daysAnswer));
    upsertNights(db, parseNights(nightsAnswer));
    upsertNights(db, parseNights(nightsAnswer));
    upsertActivities(db, [activityRow('a1', D8, D8 + H)]);
    upsertActivities(db, [activityRow('a1', D8, D8 + H)]);
    expect([
      count(db, 'garmin_days'),
      count(db, 'garmin_nights'),
      count(db, 'garmin_activities'),
    ]).toEqual([1, 1, 1]);
  });

  it('merges the summary, the HRV and the Body Battery of one day, each leaving the others alone', () => {
    const db = createTestDb();
    insertWorkout(db, { id: 'w1', date: '2026-12-01', startedAt: D8, endedAt: D8 + H });
    upsertHrv(db, parseHrv(hrvAnswer));
    upsertDays(db, parseDays(daysAnswer));
    upsertLastReadings(db, [{ date: '2026-12-08', lastReadingAt: D8 }]);
    upsertHrv(db, parseHrv(hrvAnswer));
    expect(daysBetween(db, '2026-12-08', '2026-12-08')).toEqual([
      expect.objectContaining({
        caloriesTotal: 2650,
        hrvLastNight: 47,
        lastReadingAt: D8,
        restingHr: 54,
      }),
    ]);
  });

  it('keeps the link and the file of an activity when the list is stored again', () => {
    const db = createTestDb();
    insertWorkout(db, { id: 'w1', date: '2026-12-08', startedAt: D8, endedAt: D8 + H });
    upsertActivities(db, [activityRow('a1', D8, D8 + H)]);
    writeLinks(db, new Map([['a1', 'w1']]));
    saveActivityFile(db, 'a1', {
      hrStartedAt: D8,
      hrSamples: '6264',
      setMarks: [[D8, D8 + 30_000]],
      recoveryMinutes: 900,
    });

    upsertActivities(db, [{ ...activityRow('a1', D8, D8 + H), calories: 400 }]);

    expect(activityOfWorkout(db, 'w1')).toMatchObject({
      id: 'a1',
      calories: 400,
      workoutId: 'w1',
      fileState: 'done',
      hrSamples: '6264',
      setMarks: JSON.stringify([[D8, D8 + 30_000]]),
      recoveryMinutes: 900,
    });
  });

  it('marks a file with no heart rate as none, and a night with none as none', () => {
    const db = createTestDb();
    insertWorkout(db, { id: 'w1', date: '2026-12-01', startedAt: D8, endedAt: D8 + H });
    upsertActivities(db, [activityRow('a1', D8, D8 + H)]);
    saveActivityFile(db, 'a1', {
      hrStartedAt: null,
      hrSamples: '',
      setMarks: [],
      recoveryMinutes: null,
    });
    upsertNights(db, parseNights(nightsAnswer));
    saveNightHeartRate(db, '2026-12-08', null);
    expect(activitiesWaitingForFile(db, 0)).toEqual([]);
    expect(nightsWaitingForHeartRate(db, '2026-12-01')).toEqual([]);
    expect(nightOf(db, '2026-12-08')?.hrState).toBe('none');
  });

  it('asks again for a file or a night marked none while it is in the recent days', () => {
    const db = createTestDb();
    upsertActivities(db, [activityRow('a1', D8, D8 + H)]);
    saveActivityFile(db, 'a1', {
      hrStartedAt: null,
      hrSamples: '',
      setMarks: [],
      recoveryMinutes: null,
    });
    upsertNights(db, parseNights(nightsAnswer));
    saveNightHeartRate(db, '2026-12-08', null);
    expect(activitiesWaitingForFile(db, 0, D8 - H).map((row) => row.id)).toEqual(['a1']);
    expect(activitiesWaitingForFile(db, 0, D8 + 2 * H)).toEqual([]);
    expect(nightsWaitingForHeartRate(db, '2026-12-01', '2026-12-08').map((n) => n.date)).toEqual([
      '2026-12-08',
    ]);
    expect(nightsWaitingForHeartRate(db, '2026-12-01', '2026-12-09')).toEqual([]);
  });

  it('lists what still misses a file or a heart rate, newest first, strength only', () => {
    const db = createTestDb();
    upsertActivities(db, [
      activityRow('old', D8 - 48 * H, D8 - 47 * H),
      activityRow('new', D8, D8 + H),
      activityRow('walk', D8 + 2 * H, D8 + 3 * H, 'walking'),
    ]);
    expect(activitiesWaitingForFile(db, 0).map((row) => row.id)).toEqual(['new', 'old']);
  });

  it('moves a workout from one activity to another without breaking the one-to-one rule', () => {
    const db = createTestDb();
    insertWorkout(db, { id: 'w1', date: '2026-12-08', startedAt: D8, endedAt: D8 + H });
    upsertActivities(db, [activityRow('a1', D8, D8 + H), activityRow('a2', D8, D8 + H)]);
    writeLinks(
      db,
      new Map([
        ['a1', 'w1'],
        ['a2', null],
      ]),
    );
    writeLinks(
      db,
      new Map([
        ['a1', null],
        ['a2', 'w1'],
      ]),
    );
    expect(activityOfWorkout(db, 'w1')?.id).toBe('a2');
  });
});

describe('reading the watch data', () => {
  it('starts at the first workout saved in the app', () => {
    const db = createTestDb();
    expect(firstWorkoutDate(db)).toBeNull();
    insertWorkout(db, { id: 'w2', date: '2026-12-08', startedAt: D8, endedAt: D8 + H });
    insertWorkout(db, {
      id: 'w1',
      date: '2026-12-08',
      startedAt: D8 - H,
      endedAt: D8,
      status: 'incomplete',
    });
    expect(firstWorkoutDate(db)).toBe('2026-12-08');

    upsertDays(db, [
      { ...parseDays(daysAnswer)[0]!, date: '2026-12-07' },
      { ...parseDays(daysAnswer)[0]!, date: '2026-12-08' },
    ]);
    upsertNights(db, [
      { ...parseNights(nightsAnswer)[0]!, date: '2026-12-07' },
      { ...parseNights(nightsAnswer)[0]!, date: '2026-12-08' },
    ]);
    upsertActivities(db, [
      activityRow('before', D8 - 30 * H, D8 - 29 * H),
      activityRow('a1', D8, D8 + H),
    ]);

    expect(daysBetween(db, '2026-12-01', '2026-12-31').map((day) => day.date)).toEqual([
      '2026-12-08',
    ]);
    expect(nightsBetween(db, '2026-12-01', '2026-12-31').map((night) => night.date)).toEqual([
      '2026-12-08',
    ]);
    expect(nightOf(db, '2026-12-07')).toBeNull();
    expect(
      activitiesBetween(db, '2026-12-01', '2026-12-31').map((activity) => activity.id),
    ).toEqual(['a1']);
  });

  it('gives nothing from before today while no workout is saved', () => {
    const db = createTestDb();
    upsertDays(db, parseDays(daysAnswer));
    expect(daysBetween(db, '2026-12-01', '2026-12-31')).toEqual([]);
  });

  it('gives each activity with its workout', () => {
    const db = createTestDb();
    insertWorkout(db, {
      id: 'w1',
      date: '2026-12-08',
      startedAt: D8,
      endedAt: D8 + H,
      routineName: 'Ficha B',
      variationLabel: 'B2',
      variationCount: 2,
    });
    upsertActivities(db, [
      activityRow('a1', D8, D8 + H),
      activityRow('a2', D8 + 3 * H, D8 + 4 * H),
    ]);
    writeLinks(db, new Map([['a1', 'w1']]));
    expect(activitiesBetween(db, '2026-12-08', '2026-12-08')).toEqual([
      expect.objectContaining({ id: 'a2', workout: null }),
      expect.objectContaining({
        id: 'a1',
        workout: {
          id: 'w1',
          routineId: 'routine-g',
          routineName: 'Ficha B',
          variationIndex: 0,
          variationLabel: 'B2',
          variationCount: 2,
          date: '2026-12-08',
        },
      }),
    ]);
  });
});

describe('the last recovery time', () => {
  it('comes from the last linked activity whose file gave one', () => {
    const db = createTestDb();
    expect(lastRecoverySource(db)).toBeNull();
    insertWorkout(db, { id: 'w1', date: '2026-12-08', startedAt: D8, endedAt: D8 + H });
    insertWorkout(db, {
      id: 'w2',
      date: '2026-12-09',
      startedAt: D8 + 24 * H,
      endedAt: D8 + 25 * H,
    });
    upsertActivities(db, [
      activityRow('a1', D8, D8 + H),
      activityRow('a2', D8 + 24 * H, D8 + 25 * H),
      // Only on the watch: never counted.
      activityRow('a3', D8 + 30 * H, D8 + 31 * H),
    ]);
    relink(db);
    db.run(sql`UPDATE garmin_activities SET recovery_minutes = 1380 WHERE id IN ('a1', 'a3')`);
    expect(lastRecoverySource(db)).toEqual({ endedAt: D8 + H, recoveryMinutes: 1380 });

    db.run(sql`UPDATE garmin_activities SET recovery_minutes = 600 WHERE id = 'a2'`);
    expect(lastRecoverySource(db)).toEqual({ endedAt: D8 + 25 * H, recoveryMinutes: 600 });
  });
});

describe('the workouts beside the nights', () => {
  it('knows the days with an ended workout and the score of the night before each', () => {
    const db = createTestDb();
    insertWorkout(db, {
      id: 'w1',
      date: '2026-12-07',
      startedAt: D8 - 24 * H,
      endedAt: D8 - 23 * H,
    });
    insertWorkout(db, { id: 'w2', date: '2026-12-08', startedAt: D8, endedAt: D8 + H });
    insertWorkout(db, {
      id: 'w3',
      date: '2026-12-09',
      startedAt: D8 + 24 * H,
      endedAt: null,
      status: 'in_progress',
    });
    upsertNights(db, [{ ...parseNights(nightsAnswer)[0]!, date: '2026-12-08', score: 84 }]);

    expect([...trainedDaysBetween(db, '2026-12-01', '2026-12-31')].sort()).toEqual([
      '2026-12-07',
      '2026-12-08',
    ]);
    const list = workoutsWithNightScore(db);
    expect(list.map((w) => [w.id, w.nightScore])).toEqual([
      ['w1', null],
      ['w2', 84],
    ]);
  });
});

describe('linking after the workout changes', () => {
  it('links when a workout ends, and frees the activity for the other workout when it is deleted', () => {
    const db = createTestDb();
    insertWorkout(db, { id: 'w1', date: '2026-12-08', startedAt: D8, endedAt: D8 + H });
    insertWorkout(db, {
      id: 'w2',
      date: '2026-12-08',
      startedAt: D8 + 10 * 60_000,
      endedAt: D8 + 50 * 60_000,
    });
    upsertActivities(db, [activityRow('a1', D8, D8 + H)]);
    relink(db);
    expect(activityOfWorkout(db, 'w1')?.id).toBe('a1');

    deleteWorkout(db, 'w1');

    expect(activityOfWorkout(db, 'w2')?.id).toBe('a1');
  });

  it('links a past workout once its times are set', () => {
    const db = createTestDb();
    insertWorkout(db, {
      id: 'w1',
      date: '2026-12-08',
      startedAt: D8,
      endedAt: D8,
      timesKnown: false,
    });
    upsertActivities(db, [activityRow('a1', D8, D8 + H)]);
    relink(db);
    expect(activityOfWorkout(db, 'w1')).toBeNull();

    setWorkoutTimes(db, 'w1', { startedAt: D8 + 60_000, endedAt: D8 + H });

    expect(activityOfWorkout(db, 'w1')?.id).toBe('a1');
  });
});
