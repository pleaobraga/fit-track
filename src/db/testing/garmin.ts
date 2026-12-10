import { sql } from 'drizzle-orm';

import type { ActivityRow } from '@/domain/garmin/types';

import type { Db } from '../types';

/** Puts a routine row for test workouts to point at (once). */
function ensureRoutine(db: Db): void {
  db.run(sql`INSERT OR IGNORE INTO routines (
      id, created_at, updated_at, name, rest_seconds, recurrence_type, rest_days, start_date,
      sort_order, current_version
    ) VALUES ('routine-g', 0, 0, 'Ficha A', 60, 'rest_days', 1, '2026-11-01', 0, 1)`);
}

/** A workout row with only what the watch features read: its day, times and status. */
export function insertWorkout(
  db: Db,
  workout: {
    id: string;
    date: string;
    startedAt: number;
    endedAt: number | null;
    status?: 'in_progress' | 'completed' | 'incomplete';
    timesKnown?: boolean;
    routineName?: string;
    variationLabel?: string;
    variationCount?: number;
  },
): void {
  ensureRoutine(db);
  db.run(sql`INSERT INTO workouts (
      id, created_at, updated_at, routine_id, routine_name, routine_version, variation_index,
      variation_label, variation_count, rest_seconds, estimated_seconds, status, date,
      started_at, ended_at, segment_started_at, times_known
    ) VALUES (
      ${workout.id}, 0, 0, 'routine-g', ${workout.routineName ?? 'Ficha A'}, 1, 0,
      ${workout.variationLabel ?? 'A'}, ${workout.variationCount ?? 1}, 60, 3600,
      ${workout.status ?? 'completed'}, ${workout.date}, ${workout.startedAt}, ${workout.endedAt},
      ${workout.startedAt}, ${workout.timesKnown === false ? 0 : 1}
    )`);
}

/** An activity row of the list, with every number null but the times. */
export function activityRow(
  id: string,
  startedAt: number,
  endedAt: number,
  typeKey = 'strength_training',
): ActivityRow {
  return {
    id,
    typeKey,
    startedAt,
    endedAt,
    durationSeconds: Math.round((endedAt - startedAt) / 1000),
    calories: null,
    bmrCalories: null,
    averageHr: null,
    maxHr: null,
    zone1Seconds: null,
    zone2Seconds: null,
    zone3Seconds: null,
    zone4Seconds: null,
    zone5Seconds: null,
    aerobicEffect10: null,
    anaerobicEffect10: null,
    trainingLoad: null,
    bodyBatteryChange: null,
  };
}
