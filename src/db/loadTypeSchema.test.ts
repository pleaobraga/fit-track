import Database from 'better-sqlite3';
import { eq, sql } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/better-sqlite3';
import { migrate } from 'drizzle-orm/better-sqlite3/migrator';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { saveTestRoutine, seededDb } from '@/testing/routineFixtures';

import { migrateWithForeignKeysOff } from './migrate';
import { exercises, workoutExercises, workouts, workoutSets } from './schema';
import { legacySeed } from './testing/legacySeed';
import { rowCounts } from './testing/tables';
import type { Db } from './types';

const DRIZZLE_FOLDER = path.resolve(__dirname, '../../drizzle');
const OLD_MIGRATIONS = [
  '20261130185123_great_puff_adder',
  '20261201015513_workouts',
  '20261201105230_planning',
  '20261201141032_variation_names',
  '20261201151152_timed_sets',
];

const now = new Date(2026, 11, 2, 18, 42).getTime();

type Row = Record<string, unknown>;

/** The tables this migration alters, plus the one it must leave alone. */
const ALTERED_TABLES = ['exercises', 'workout_sets'];
const UNTOUCHED_TABLES = ['planned_sets'];

function columnsOf(db: Db, table: string): string[] {
  return db.all<{ name: string }>(sql.raw(`PRAGMA table_info("${table}")`)).map((c) => c.name);
}

function rowsOf(db: Db, table: string, columns: string[]): Row[] {
  const list = columns.map((column) => `"${column}"`).join(', ');
  return db.all<Row>(sql.raw(`SELECT ${list} FROM "${table}" ORDER BY id`));
}

describe('load type columns', () => {
  it('makes every existing exercise and workout set a total load, changing nothing else', () => {
    const oldFolder = fs.mkdtempSync(path.join(os.tmpdir(), 'fit-track-part-2-'));
    try {
      for (const name of OLD_MIGRATIONS) {
        fs.cpSync(path.join(DRIZZLE_FOLDER, name), path.join(oldFolder, name), {
          recursive: true,
        });
      }
      const db = drizzle({ client: new Database(':memory:') });
      migrateWithForeignKeysOff(db, () => {
        migrate(db, { migrationsFolder: oldFolder });
      });
      for (const table of ALTERED_TABLES) expect(columnsOf(db, table)).not.toContain('load_type');

      const { workoutId } = legacySeed(db);
      if (workoutId === null) throw new Error('The 0.4.0 database should have workouts');
      db.run(sql`INSERT INTO workout_sets (
          id, created_at, updated_at, workout_exercise_id, kind, position, planned, measure,
          load_grams, seconds, completed_at
        ) VALUES (
          'set-2', ${now}, ${now}, 'workout-exercise-1', 'work', 1, 0, 'time', 10000, 45, ${now}
        )`);

      const before = rowCounts(db);
      for (const table of [...ALTERED_TABLES, ...UNTOUCHED_TABLES, 'routine_versions']) {
        expect(before[table]).toBeGreaterThan(0);
      }
      const checked = [...ALTERED_TABLES, ...UNTOUCHED_TABLES];
      const oldColumns = Object.fromEntries(checked.map((t) => [t, columnsOf(db, t)]));
      const oldRows = Object.fromEntries(
        checked.map((t) => [t, rowsOf(db, t, oldColumns[t] ?? [])]),
      );
      expect(db.all(sql`SELECT hash FROM __drizzle_migrations`)).toHaveLength(
        OLD_MIGRATIONS.length,
      );

      migrateWithForeignKeysOff(db, () => {
        migrate(db, { migrationsFolder: DRIZZLE_FOLDER });
      });

      const migrationFolders = fs
        .readdirSync(DRIZZLE_FOLDER, { withFileTypes: true })
        .filter((entry) => entry.isDirectory());
      expect(db.all(sql`SELECT hash FROM __drizzle_migrations`)).toHaveLength(
        migrationFolders.length,
      );
      expect(rowCounts(db)).toEqual({
        ...before,
        places: 0,
        machine_settings: 0,
        place_routines: 0,
        place_routine_exercises: 0,
        place_planned_sets: 0,
        garmin_activities: 0,
        garmin_days: 0,
        garmin_nights: 0,
      });
      expect(db.all(sql`PRAGMA foreign_key_check`)).toEqual([]);

      for (const table of checked) {
        expect(rowsOf(db, table, oldColumns[table] ?? [])).toEqual(oldRows[table]);
      }
      // migration 9 later adds `technique`; this one adds nothing to planned_sets
      expect(columnsOf(db, 'planned_sets').filter((name) => name !== 'technique')).toEqual(
        oldColumns['planned_sets'],
      );

      const exerciseRows = db.select().from(exercises).all();
      expect(exerciseRows.length).toBeGreaterThan(0);
      for (const exercise of exerciseRows) expect(exercise.loadType).toBe('total');
      const sets = db.select().from(workoutSets).orderBy(workoutSets.position).all();
      expect(sets).toHaveLength(2);
      for (const set of sets) expect(set.loadType).toBe('total');
      expect(sets[1]).toMatchObject({
        id: 'set-2',
        measure: 'time',
        loadGrams: 10000,
        seconds: 45,
      });
    } finally {
      fs.rmSync(oldFolder, { recursive: true, force: true });
    }
  });

  it('stores a per-side exercise and a set recorded per side', () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    const base = db.select().from(exercises).get();
    if (!base) throw new Error('The test routine should have exercises');

    db.insert(exercises)
      .values({
        id: 'dumbbell-press',
        createdAt: now,
        updatedAt: now,
        name: 'Supino com halteres',
        nameNormalized: 'supino com halteres',
        muscleGroupId: base.muscleGroupId,
        loadType: 'per_side',
      })
      .run();
    expect(
      db.select().from(exercises).where(eq(exercises.id, 'dumbbell-press')).get()?.loadType,
    ).toBe('per_side');

    db.insert(workouts)
      .values({
        id: 'workout-1',
        createdAt: now,
        updatedAt: now,
        routineId,
        routineName: 'Ficha A',
        routineVersion: 1,
        variationIndex: 0,
        variationLabel: 'A1',
        variationCount: 2,
        restSeconds: 60,
        estimatedSeconds: 3600,
        status: 'in_progress',
        date: '2026-12-02',
        startedAt: now,
        segmentStartedAt: now,
      })
      .run();
    db.insert(workoutExercises)
      .values({
        id: 'workout-exercise-1',
        createdAt: now,
        updatedAt: now,
        workoutId: 'workout-1',
        exerciseId: 'dumbbell-press',
        position: 0,
      })
      .run();
    db.insert(workoutSets)
      .values({
        id: 'set-1',
        createdAt: now,
        updatedAt: now,
        workoutExerciseId: 'workout-exercise-1',
        kind: 'work',
        position: 0,
        planned: true,
        loadType: 'per_side',
        loadGrams: 20000,
        reps: 10,
        completedAt: now,
      })
      .run();
    db.insert(workoutSets)
      .values({
        id: 'set-2',
        createdAt: now,
        updatedAt: now,
        workoutExerciseId: 'workout-exercise-1',
        kind: 'work',
        position: 1,
        planned: false,
      })
      .run();

    expect(db.select().from(workoutSets).where(eq(workoutSets.id, 'set-1')).get()).toMatchObject({
      loadType: 'per_side',
      loadGrams: 20000,
    });
    expect(db.select().from(workoutSets).where(eq(workoutSets.id, 'set-2')).get()?.loadType).toBe(
      'total',
    );
    expect(base.loadType).toBe('total');
  });
});
