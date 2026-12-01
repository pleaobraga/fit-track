import { sql } from 'drizzle-orm';

import type { Db } from '../types';

const now = new Date(2026, 11, 1, 9, 30).getTime();

export type LegacySeed = {
  routineId: string;
  exerciseId: string;
  /** The finished workout, or null when the database does not have the workout tables yet. */
  workoutId: string | null;
};

/**
 * Seeds a database that is still on an old migration, with hand-written SQL that uses only the
 * columns of the first migration (`20261130185123_great_puff_adder`): one muscle group, one
 * exercise, "Ficha A" with its version 1, two variations and their planned sets, one applied seed
 * key (an upgrade test cannot show data loss on an empty table) and, when the workout tables
 * already exist, one finished workout with one done set.
 *
 * Raw SQL on purpose: drizzle-orm writes every column of `schema.ts` into each INSERT, so once
 * the schema has a column an old database lacks, the repositories and `seedDatabase` cannot
 * insert into it. Upgrade tests seed the old database here, migrate it, and only then read.
 */
export function legacySeed(db: Db): LegacySeed {
  db.run(sql`INSERT INTO muscle_groups (
      id, created_at, updated_at, name, name_normalized, is_builtin, sort_order
    ) VALUES ('group-1', ${now}, ${now}, 'Quadríceps', 'quadriceps', 1, 0)`);
  db.run(sql`INSERT INTO exercises (
      id, created_at, updated_at, name, name_normalized, muscle_group_id
    ) VALUES ('exercise-1', ${now}, ${now}, 'Leg press 45°', 'leg press 45°', 'group-1')`);
  db.run(sql`INSERT INTO routines (
      id, created_at, updated_at, name, rest_seconds, recurrence_type, rest_days, start_date,
      sort_order, current_version
    ) VALUES ('routine-1', ${now}, ${now}, 'Ficha A', 60, 'rest_days', 3, '2026-11-30', 0, 1)`);
  db.run(sql`INSERT INTO routine_versions (
      id, created_at, updated_at, routine_id, version, snapshot, summary
    ) VALUES (
      'routine-version-1', ${now}, ${now}, 'routine-1', 1, '{"name":"Ficha A"}', 'Primeira versão'
    )`);
  db.run(sql`INSERT INTO applied_seeds (
      seed_key, created_at, updated_at
    ) VALUES ('legacy-seed', ${now}, ${now})`);

  for (const [index, variationId] of ['variation-1', 'variation-2'].entries()) {
    db.run(sql`INSERT INTO routine_variations (
        id, created_at, updated_at, routine_id, position
      ) VALUES (${variationId}, ${now}, ${now}, 'routine-1', ${index})`);
    db.run(sql`INSERT INTO routine_exercises (
        id, created_at, updated_at, variation_id, exercise_id, position
      ) VALUES (${`routine-exercise-${index + 1}`}, ${now}, ${now}, ${variationId}, 'exercise-1', 0)`);
    db.run(sql`INSERT INTO planned_sets (
        id, created_at, updated_at, routine_exercise_id, kind, position, load_grams, reps
      ) VALUES (
        ${`planned-warmup-${index + 1}`}, ${now}, ${now}, ${`routine-exercise-${index + 1}`},
        'warmup', 0, 20000, 12
      )`);
    db.run(sql`INSERT INTO planned_sets (
        id, created_at, updated_at, routine_exercise_id, kind, position, load_grams, reps
      ) VALUES (
        ${`planned-work-${index + 1}`}, ${now}, ${now}, ${`routine-exercise-${index + 1}`},
        'work', 1, 80000, 10
      )`);
  }

  const hasWorkoutTables =
    db.get(sql`SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'workouts'`) !==
    undefined;
  return {
    routineId: 'routine-1',
    exerciseId: 'exercise-1',
    workoutId: hasWorkoutTables ? insertFinishedWorkout(db) : null,
  };
}

/** A finished workout of "Ficha A" with one exercise and one done set, as release 2 stored it. */
function insertFinishedWorkout(db: Db): string {
  db.run(sql`INSERT INTO workouts (
      id, created_at, updated_at, routine_id, routine_name, routine_version, variation_index,
      variation_label, variation_count, rest_seconds, estimated_seconds, status, date, started_at,
      ended_at, segment_started_at, elapsed_ms
    ) VALUES (
      'workout-1', ${now}, ${now}, 'routine-1', 'Ficha A', 1, 0, 'A1', 2, 60, 3600, 'completed',
      '2026-11-30', ${now}, ${now + 3_000_000}, ${now}, 3000000
    )`);
  db.run(sql`INSERT INTO workout_exercises (
      id, created_at, updated_at, workout_id, exercise_id, position
    ) VALUES ('workout-exercise-1', ${now}, ${now}, 'workout-1', 'exercise-1', 0)`);
  db.run(sql`INSERT INTO workout_sets (
      id, created_at, updated_at, workout_exercise_id, kind, position, planned, load_grams, reps,
      completed_at
    ) VALUES ('set-1', ${now}, ${now}, 'workout-exercise-1', 'work', 0, 1, 80000, 10, ${now})`);
  return 'workout-1';
}
