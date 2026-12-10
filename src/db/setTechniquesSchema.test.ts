import Database from 'better-sqlite3';
import { sql } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/better-sqlite3';
import { migrate } from 'drizzle-orm/better-sqlite3/migrator';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { migrateWithForeignKeysOff } from './migrate';
import { getRoutineDraft } from './repositories/routines';
import { getWorkout } from './repositories/workouts';
import { legacySeed } from './testing/legacySeed';
import { rowCounts } from './testing/tables';

const DRIZZLE_FOLDER = path.resolve(__dirname, '../../drizzle');
const RELEASED_MIGRATIONS = [
  '20261130185123_great_puff_adder',
  '20261201015513_workouts',
  '20261201105230_planning',
  '20261201141032_variation_names',
  '20261201151152_timed_sets',
  '20261202195218_load_type',
  '20261202224406_places',
  '20261208110112_place_routines',
];
const NEW_COLUMNS: Record<string, string[]> = {
  planned_sets: ['technique'],
  place_planned_sets: ['technique'],
  workout_sets: ['technique'],
  routine_exercises: ['group_key', 'group_kind'],
  place_routine_exercises: ['group_key', 'group_kind'],
  workout_exercises: ['group_key', 'group_kind'],
};

const now = new Date(2026, 11, 9, 7, 30).getTime();

type Row = Record<string, unknown>;

function allRows(db: ReturnType<typeof drizzle>, table: string): Row[] {
  return db.all<Row>(sql.raw(`SELECT * FROM "${table}" ORDER BY rowid`));
}

function columns(db: ReturnType<typeof drizzle>, table: string): string[] {
  return db
    .all<{ name: string }>(sql.raw(`PRAGMA table_info("${table}")`))
    .map((column) => column.name);
}

/** The rows as they were, each with the new columns, all null. */
function withNullColumns(rows: Row[], table: string): Row[] {
  const added = Object.fromEntries((NEW_COLUMNS[table] ?? []).map((name) => [name, null]));
  return rows.map((row) => ({ ...row, ...added }));
}

describe('migration 9: technique and group columns', () => {
  it('adds nine empty columns and changes no row, so routines and workouts read as before', () => {
    const oldFolder = fs.mkdtempSync(path.join(os.tmpdir(), 'fit-track-techniques-'));
    try {
      for (const name of RELEASED_MIGRATIONS) {
        fs.cpSync(path.join(DRIZZLE_FOLDER, name), path.join(oldFolder, name), {
          recursive: true,
        });
      }
      const db = drizzle({ client: new Database(':memory:') });
      migrateWithForeignKeysOff(db, () => {
        migrate(db, { migrationsFolder: oldFolder });
      });
      const { routineId, workoutId } = legacySeed(db);
      if (workoutId === null) throw new Error('The old database should have workouts');
      db.run(sql`INSERT INTO places (id, created_at, updated_at, name, name_normalized)
        VALUES ('p1', ${now}, ${now}, 'Smart Fit Centro', 'smart fit centro')`);
      db.run(sql`INSERT INTO place_routines (
          id, created_at, updated_at, place_id, routine_id, variation_position
        ) VALUES ('pr1', ${now}, ${now}, 'p1', ${routineId}, 0)`);
      db.run(sql`INSERT INTO place_routine_exercises (
          id, created_at, updated_at, place_routine_id, exercise_id, position
        ) VALUES ('pre1', ${now}, ${now}, 'pr1', 'exercise-1', 0)`);
      db.run(sql`INSERT INTO place_planned_sets (
          id, created_at, updated_at, place_routine_exercise_id, kind, position, load_grams, reps
        ) VALUES ('pps1', ${now}, ${now}, 'pre1', 'work', 0, 40000, 10)`);

      for (const [table, names] of Object.entries(NEW_COLUMNS)) {
        for (const name of names) expect(columns(db, table)).not.toContain(name);
      }
      const before = rowCounts(db);
      for (const table of Object.keys(NEW_COLUMNS)) expect(before[table]).toBeGreaterThan(0);
      const oldRows = Object.fromEntries(
        Object.keys(before).map((table) => [table, allRows(db, table)]),
      );

      migrateWithForeignKeysOff(db, () => {
        migrate(db, { migrationsFolder: DRIZZLE_FOLDER });
      });

      for (const [table, names] of Object.entries(NEW_COLUMNS)) {
        for (const name of names) expect(columns(db, table)).toContain(name);
      }
      expect(rowCounts(db)).toEqual({
        ...before,
        garmin_activities: 0,
        garmin_days: 0,
        garmin_nights: 0,
      });
      for (const table of Object.keys(before)) {
        expect(allRows(db, table)).toEqual(withNullColumns(oldRows[table] ?? [], table));
      }
      const draft = getRoutineDraft(db, routineId);
      const exercises = draft?.draft.variations.flatMap((variation) => variation.exercises) ?? [];
      expect(exercises.length).toBeGreaterThan(0);
      const workout = getWorkout(db, workoutId);
      expect(workout?.exercises.length).toBeGreaterThan(0);
      expect(db.all(sql`PRAGMA foreign_key_check`)).toEqual([]);
    } finally {
      fs.rmSync(oldFolder, { recursive: true, force: true });
    }
  });
});
