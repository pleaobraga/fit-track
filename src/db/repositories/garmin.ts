import { and, eq, inArray, isNull, ne, or, sql } from 'drizzle-orm';

import { pairs } from '@/domain/garmin/link';
import type { ActivityRow, DayRow, HrvRow, NightRow } from '@/domain/garmin/types';

import { garminActivities, garminDays, garminNights, workouts } from '../schema';
import type { Db } from '../types';

/*
 * Writes of the watch data. Each call is one transaction. An upsert of a summary never clears
 * what other stages wrote: the workout link, the workout file columns, a night's heart rate.
 */

type FileState = 'pending' | 'done' | 'none';

/** The columns of an activity that come from the activity list (the rest is kept). */
function listColumns(row: ActivityRow) {
  const { id: _id, ...columns } = row;
  return columns;
}

export function upsertActivities(db: Db, rows: ActivityRow[], now: number = Date.now()): void {
  if (rows.length === 0) return;
  db.transaction((tx) => {
    for (const row of rows) {
      tx.insert(garminActivities)
        .values({ ...row, createdAt: now, updatedAt: now })
        .onConflictDoUpdate({
          target: garminActivities.id,
          set: { ...listColumns(row), updatedAt: now },
        })
        .run();
    }
  });
}

/** Columns of a day, from any of its three sources; the others' columns are left alone. */
type DayColumns = Partial<Omit<typeof garminDays.$inferInsert, 'date' | 'createdAt' | 'updatedAt'>>;

function upsertDayColumns(
  db: Db,
  rows: { date: string; columns: DayColumns }[],
  now: number,
): void {
  if (rows.length === 0) return;
  db.transaction((tx) => {
    for (const { date, columns } of rows) {
      tx.insert(garminDays)
        .values({ date, ...columns, createdAt: now, updatedAt: now })
        .onConflictDoUpdate({ target: garminDays.date, set: { ...columns, updatedAt: now } })
        .run();
    }
  });
}

export function upsertDays(db: Db, rows: DayRow[], now: number = Date.now()): void {
  upsertDayColumns(
    db,
    rows.map(({ date, ...columns }) => ({ date, columns })),
    now,
  );
}

export function upsertHrv(db: Db, rows: HrvRow[], now: number = Date.now()): void {
  upsertDayColumns(
    db,
    rows.map(({ date, ...columns }) => ({ date, columns })),
    now,
  );
}

/** The time of the last Body Battery reading of each day. */
export function upsertLastReadings(
  db: Db,
  rows: { date: string; lastReadingAt: number | null }[],
  now: number = Date.now(),
): void {
  upsertDayColumns(
    db,
    rows.map(({ date, lastReadingAt }) => ({ date, columns: { lastReadingAt } })),
    now,
  );
}

export function upsertNights(db: Db, rows: NightRow[], now: number = Date.now()): void {
  if (rows.length === 0) return;
  db.transaction((tx) => {
    for (const { date, ...columns } of rows) {
      tx.insert(garminNights)
        .values({ date, ...columns, createdAt: now, updatedAt: now })
        .onConflictDoUpdate({ target: garminNights.date, set: { ...columns, updatedAt: now } })
        .run();
    }
  });
}

/** The Body Battery at both ends of a night, worked out from the readings of its days. */
export function saveNightBattery(
  db: Db,
  date: string,
  battery: { start: number | null; end: number | null },
  now: number = Date.now(),
): void {
  db.update(garminNights)
    .set({ bodyBatteryStart: battery.start, bodyBatteryEnd: battery.end, updatedAt: now })
    .where(eq(garminNights.date, date))
    .run();
}

export function saveActivityFile(
  db: Db,
  id: string,
  file: {
    hrStartedAt: number | null;
    hrSamples: string | null;
    setMarks: [number, number][];
    recoveryMinutes: number | null;
  },
  now: number = Date.now(),
): void {
  const hasHeartRate = file.hrSamples !== null && file.hrSamples !== '';
  db.update(garminActivities)
    .set({
      hrStartedAt: hasHeartRate ? file.hrStartedAt : null,
      hrSamples: hasHeartRate ? file.hrSamples : null,
      setMarks: file.setMarks.length > 0 ? JSON.stringify(file.setMarks) : null,
      recoveryMinutes: file.recoveryMinutes,
      fileState: hasHeartRate ? 'done' : 'none',
      updatedAt: now,
    })
    .where(eq(garminActivities.id, id))
    .run();
}

export function markActivityFile(
  db: Db,
  id: string,
  state: FileState,
  now: number = Date.now(),
): void {
  db.update(garminActivities)
    .set({ fileState: state, updatedAt: now })
    .where(eq(garminActivities.id, id))
    .run();
}

export function saveNightHeartRate(
  db: Db,
  date: string,
  heartRate: { hrStartedAt: number; hrSamples: string } | null,
  now: number = Date.now(),
): void {
  db.update(garminNights)
    .set(
      heartRate === null || heartRate.hrSamples === ''
        ? { hrStartedAt: null, hrSamples: null, hrState: 'none', updatedAt: now }
        : { ...heartRate, hrState: 'done', updatedAt: now },
    )
    .where(eq(garminNights.date, date))
    .run();
}

/** Writes every activity's workout link at once (null where it has none). */
export function writeLinks(
  db: Db,
  links: Map<string, string | null>,
  now: number = Date.now(),
): void {
  db.transaction((tx) => {
    // Clear first, so a workout moving from one activity to another never meets the unique index.
    const changed = [...links.keys()];
    if (changed.length === 0) return;
    tx.update(garminActivities)
      .set({ workoutId: null })
      .where(inArray(garminActivities.id, changed))
      .run();
    for (const [activityId, workoutId] of links) {
      if (workoutId === null) continue;
      tx.update(garminActivities)
        .set({ workoutId, updatedAt: now })
        .where(eq(garminActivities.id, activityId))
        .run();
    }
  });
}

/**
 * Activities whose file is still to be read, newest first (strength only). One whose file came
 * empty is asked again while it started after `againFromMs` (the watch may send it late).
 */
export function activitiesWaitingForFile(
  db: Db,
  fromMs: number,
  againFromMs: number = Number.MAX_SAFE_INTEGER,
): { id: string }[] {
  return db
    .select({ id: garminActivities.id })
    .from(garminActivities)
    .where(
      and(
        eq(garminActivities.typeKey, 'strength_training'),
        or(
          and(
            eq(garminActivities.fileState, 'pending'),
            sql`${garminActivities.startedAt} >= ${fromMs}`,
          ),
          and(
            eq(garminActivities.fileState, 'none'),
            sql`${garminActivities.startedAt} >= ${againFromMs}`,
          ),
        ),
      ),
    )
    .orderBy(sql`${garminActivities.startedAt} desc`)
    .all();
}

/**
 * Nights whose heart rate is still to be fetched, newest first. One that came with none is asked
 * again from `againFromDate` on.
 */
export function nightsWaitingForHeartRate(
  db: Db,
  fromDate: string,
  againFromDate = '9999-12-31',
): { date: string; startedAt: number; endedAt: number }[] {
  return db
    .select({
      date: garminNights.date,
      startedAt: garminNights.startedAt,
      endedAt: garminNights.endedAt,
    })
    .from(garminNights)
    .where(
      or(
        and(eq(garminNights.hrState, 'pending'), sql`${garminNights.date} >= ${fromDate}`),
        and(eq(garminNights.hrState, 'none'), sql`${garminNights.date} >= ${againFromDate}`),
      ),
    )
    .orderBy(sql`${garminNights.date} desc`)
    .all()
    .filter(
      (night): night is { date: string; startedAt: number; endedAt: number } =>
        night.startedAt !== null && night.endedAt !== null && night.endedAt > night.startedAt,
    );
}

/** A night with no times can have no heart rate: it is marked so and not asked again. */
export function closeNightsWithoutTimes(db: Db, now: number = Date.now()): void {
  db.update(garminNights)
    .set({ hrState: 'none', updatedAt: now })
    .where(and(eq(garminNights.hrState, 'pending'), isNull(garminNights.startedAt)))
    .run();
}

/**
 * Works out the link of every activity again and writes it. Called at the end of a sync, when a
 * workout ends, is reopened or has its times edited. It makes no request; with no activity
 * stored it writes nothing.
 */
export function relink(db: Db, now: number = Date.now()): void {
  const activities = db
    .select({
      id: garminActivities.id,
      typeKey: garminActivities.typeKey,
      startedAt: garminActivities.startedAt,
      endedAt: garminActivities.endedAt,
      workoutId: garminActivities.workoutId,
    })
    .from(garminActivities)
    .all();
  if (activities.length === 0) return;
  const ended = db
    .select({
      id: workouts.id,
      status: workouts.status,
      timesKnown: workouts.timesKnown,
      startedAt: workouts.startedAt,
      endedAt: workouts.endedAt,
    })
    .from(workouts)
    .where(ne(workouts.status, 'in_progress'))
    .all();
  const links = pairs(ended, activities);
  const changed = new Map(
    [...links].filter(
      ([id, workoutId]) => activities.find((a) => a.id === id)?.workoutId !== workoutId,
    ),
  );
  if (changed.size > 0) writeLinks(db, changed, now);
}
