import { and, asc, desc, eq, gt, gte, isNotNull, lte, ne, sql } from 'drizzle-orm';

import { todayIsoDate } from '@/domain/dates';
import type { CrossWorkout } from '@/domain/garmin/sleepCross';

import { garminActivities, garminDays, garminNights, workouts } from '../schema';
import type { Db } from '../types';

/*
 * Reads of the watch data for the screens. Nothing before the day of the first workout saved in
 * the app is ever returned: the watch data starts with the app's history.
 */

export type GarminDay = typeof garminDays.$inferSelect;
export type GarminNight = typeof garminNights.$inferSelect;
export type GarminActivity = typeof garminActivities.$inferSelect;

/** The local yyyy-mm-dd of the first workout in the app, whatever its status; null with none. */
export function firstWorkoutDate(db: Db): string | null {
  const row = db
    .select({ date: sql<string | null>`min(${workouts.date})` })
    .from(workouts)
    .get();
  return row?.date ?? null;
}

/** The first day the watch data may cover: the first workout's, or today with no workout. */
export function watchDataStart(db: Db): string {
  return firstWorkoutDate(db) ?? todayIsoDate();
}

/** The later of two days (yyyy-mm-dd compare as text). */
function laterDay(a: string, b: string): string {
  return b > a ? b : a;
}

/** Local midnight of a yyyy-mm-dd day, epoch ms. */
export function dayStartMs(day: string): number {
  const [year, month, date] = day.split('-').map(Number);
  return new Date(year ?? 1970, (month ?? 1) - 1, date ?? 1).getTime();
}

export function daysBetween(db: Db, from: string, to: string): GarminDay[] {
  const start = laterDay(from, watchDataStart(db));
  return db
    .select()
    .from(garminDays)
    .where(and(gte(garminDays.date, start), lte(garminDays.date, to)))
    .orderBy(asc(garminDays.date))
    .all();
}

export function nightsBetween(db: Db, from: string, to: string): GarminNight[] {
  const start = laterDay(from, watchDataStart(db));
  return db
    .select()
    .from(garminNights)
    .where(and(gte(garminNights.date, start), lte(garminNights.date, to)))
    .orderBy(asc(garminNights.date))
    .all();
}

export function nightOf(db: Db, date: string): GarminNight | null {
  if (date < watchDataStart(db)) return null;
  return db.select().from(garminNights).where(eq(garminNights.date, date)).get() ?? null;
}

export type ActivityWithWorkout = GarminActivity & {
  workout: {
    id: string;
    routineId: string;
    routineName: string;
    variationIndex: number;
    variationLabel: string;
    variationCount: number;
    date: string;
  } | null;
};

/** Strength activities that started between two days (inclusive), newest first, with their workout. */
export function activitiesBetween(db: Db, from: string, to: string): ActivityWithWorkout[] {
  const start = laterDay(from, watchDataStart(db));
  const fromMs = dayStartMs(start);
  const toMs = dayStartMs(to) + 24 * 3_600_000;
  const rows = db
    .select({
      activity: garminActivities,
      workoutId: workouts.id,
      routineId: workouts.routineId,
      routineName: workouts.routineName,
      variationIndex: workouts.variationIndex,
      variationLabel: workouts.variationLabel,
      variationCount: workouts.variationCount,
      date: workouts.date,
    })
    .from(garminActivities)
    .leftJoin(workouts, eq(workouts.id, garminActivities.workoutId))
    .where(
      and(
        eq(garminActivities.typeKey, 'strength_training'),
        gte(garminActivities.startedAt, fromMs),
        sql`${garminActivities.startedAt} < ${toMs}`,
      ),
    )
    .orderBy(desc(garminActivities.startedAt))
    .all();
  return rows.map((row) => ({
    ...row.activity,
    workout:
      row.workoutId === null ||
      row.routineId === null ||
      row.variationIndex === null ||
      row.routineName === null ||
      row.variationLabel === null ||
      row.variationCount === null ||
      row.date === null
        ? null
        : {
            id: row.workoutId,
            routineId: row.routineId,
            routineName: row.routineName,
            variationIndex: row.variationIndex,
            variationLabel: row.variationLabel,
            variationCount: row.variationCount,
            date: row.date,
          },
  }));
}

export function activityOfWorkout(db: Db, workoutId: string): GarminActivity | null {
  return (
    db.select().from(garminActivities).where(eq(garminActivities.workoutId, workoutId)).get() ??
    null
  );
}

/** Whether any watch data is stored at all. */
export function hasAnyGarminData(db: Db): boolean {
  const row = db
    .select({ n: sql<number>`count(*)` })
    .from(garminDays)
    .where(isNotNull(garminDays.date))
    .get();
  return (row?.n ?? 0) > 0;
}

/** How many app workouts have a watch activity among those started since `fromMs`. */
export function workoutsWithWatchSince(db: Db, fromMs: number): number {
  const row = db
    .select({ n: sql<number>`count(*)` })
    .from(garminActivities)
    .where(and(isNotNull(garminActivities.workoutId), gte(garminActivities.startedAt, fromMs)))
    .get();
  return row?.n ?? 0;
}

/** The last workout with the watch whose file gave a recovery time. */
export function lastRecoverySource(db: Db): { endedAt: number; recoveryMinutes: number } | null {
  const row = db
    .select({
      endedAt: garminActivities.endedAt,
      recoveryMinutes: garminActivities.recoveryMinutes,
    })
    .from(garminActivities)
    .where(and(isNotNull(garminActivities.workoutId), gt(garminActivities.recoveryMinutes, 0)))
    .orderBy(desc(garminActivities.endedAt))
    .limit(1)
    .get();
  return row && row.recoveryMinutes !== null
    ? { endedAt: row.endedAt, recoveryMinutes: row.recoveryMinutes }
    : null;
}

/** The days, between two days, that have a workout ended in the app. */
export function trainedDaysBetween(db: Db, from: string, to: string): Set<string> {
  const rows = db
    .selectDistinct({ date: workouts.date })
    .from(workouts)
    .where(
      and(ne(workouts.status, 'in_progress'), gte(workouts.date, from), lte(workouts.date, to)),
    )
    .all();
  return new Set(rows.map((row) => row.date));
}

/** The stored night ending on a day; null with none. */
export function nightOn(db: Db, date: string): GarminNight | null {
  return db.select().from(garminNights).where(eq(garminNights.date, date)).get() ?? null;
}

/** The stored day summary of a day; null with none. */
export function dayOn(db: Db, date: string): GarminDay | null {
  return db.select().from(garminDays).where(eq(garminDays.date, date)).get() ?? null;
}

/** The first ended workout of a day, for the night's link to it; null with none. */
export function firstWorkoutOn(
  db: Db,
  date: string,
): {
  id: string;
  routineName: string;
  variationIndex: number;
  variationLabel: string;
  variationCount: number;
  startedAt: number;
  timesKnown: boolean;
} | null {
  return (
    db
      .select({
        id: workouts.id,
        routineName: workouts.routineName,
        variationIndex: workouts.variationIndex,
        variationLabel: workouts.variationLabel,
        variationCount: workouts.variationCount,
        startedAt: workouts.startedAt,
        timesKnown: workouts.timesKnown,
      })
      .from(workouts)
      .where(and(eq(workouts.date, date), ne(workouts.status, 'in_progress')))
      .orderBy(asc(workouts.startedAt))
      .get() ?? null
  );
}

/** Every ended workout since the watch data starts, with the score of the night ending its day. */
export function workoutsWithNightScore(db: Db): (Omit<CrossWorkout, 'work'> & { id: string })[] {
  return db
    .select({
      id: workouts.id,
      routineId: workouts.routineId,
      routineName: workouts.routineName,
      variationIndex: workouts.variationIndex,
      variationLabel: workouts.variationLabel,
      variationCount: workouts.variationCount,
      date: workouts.date,
      startedAt: workouts.startedAt,
      nightScore: garminNights.score,
    })
    .from(workouts)
    .leftJoin(garminNights, eq(garminNights.date, workouts.date))
    .where(and(ne(workouts.status, 'in_progress'), gte(workouts.date, watchDataStart(db))))
    .orderBy(asc(workouts.startedAt))
    .all();
}

/** The last workout ended in the app, with what its title and the watch link need. */
export function latestEndedWorkout(db: Db): {
  id: string;
  status: 'in_progress' | 'completed' | 'incomplete';
  timesKnown: boolean;
  startedAt: number;
  endedAt: number | null;
  date: string;
  routineName: string;
  variationIndex: number;
  variationLabel: string;
  variationCount: number;
} | null {
  return (
    db
      .select({
        id: workouts.id,
        status: workouts.status,
        timesKnown: workouts.timesKnown,
        startedAt: workouts.startedAt,
        endedAt: workouts.endedAt,
        date: workouts.date,
        routineName: workouts.routineName,
        variationIndex: workouts.variationIndex,
        variationLabel: workouts.variationLabel,
        variationCount: workouts.variationCount,
      })
      .from(workouts)
      .where(ne(workouts.status, 'in_progress'))
      .orderBy(desc(workouts.date), desc(workouts.startedAt))
      .limit(1)
      .get() ?? null
  );
}
