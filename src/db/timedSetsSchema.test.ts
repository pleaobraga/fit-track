import Database from 'better-sqlite3';
import { eq, sql } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/better-sqlite3';
import { migrate } from 'drizzle-orm/better-sqlite3/migrator';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { saveTestRoutine, seededDb } from '@/testing/routineFixtures';

import { migrateWithForeignKeysOff } from './migrate';
import {
  exercises,
  plannedSets,
  routineExercises,
  workoutExercises,
  workouts,
  workoutSets,
} from './schema';
import { legacySeed } from './testing/legacySeed';
import { rowCounts } from './testing/tables';
import type { Db } from './types';

const DRIZZLE_FOLDER = path.resolve(__dirname, '../../drizzle');
const OLD_MIGRATIONS = [
  '20261130185123_great_puff_adder',
  '20261201015513_workouts',
  '20261201105230_planning',
  '20261201141032_variation_names',
];

const now = new Date(2026, 11, 1, 18, 42).getTime();

type Row = Record<string, unknown>;

/** The tables this migration alters, with the columns they already had before it. */
const ALTERED_TABLES = ['exercises', 'planned_sets', 'workout_sets'];

function columnsOf(db: Db, table: string): string[] {
  return db.all<{ name: string }>(sql.raw(`PRAGMA table_info("${table}")`)).map((c) => c.name);
}

function rowsOf(db: Db, table: string, columns: string[]): Row[] {
  const list = columns.map((column) => `"${column}"`).join(', ');
  return db.all<Row>(sql.raw(`SELECT ${list} FROM "${table}" ORDER BY id`));
}

describe('timed sets columns', () => {
  it('makes every existing exercise, planned set and workout set a repetitions one', () => {
    const oldFolder = fs.mkdtempSync(path.join(os.tmpdir(), 'fit-track-delivery-3b-'));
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
      expect(columnsOf(db, 'exercises')).not.toContain('measure');
      expect(columnsOf(db, 'planned_sets')).not.toContain('seconds');
      expect(columnsOf(db, 'workout_sets')).not.toContain('planned_seconds');

      const { workoutId } = legacySeed(db);
      if (workoutId === null) throw new Error('The delivery 3a database should have workouts');
      const before = rowCounts(db);
      for (const table of [...ALTERED_TABLES, 'routine_versions', 'applied_seeds']) {
        expect(before[table]).toBeGreaterThan(0);
      }
      const oldColumns = Object.fromEntries(ALTERED_TABLES.map((t) => [t, columnsOf(db, t)]));
      const oldRows = Object.fromEntries(
        ALTERED_TABLES.map((t) => [t, rowsOf(db, t, oldColumns[t] ?? [])]),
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

      for (const table of ALTERED_TABLES) {
        expect(rowsOf(db, table, oldColumns[table] ?? [])).toEqual(oldRows[table]);
      }
      const exerciseRows = db.select().from(exercises).all();
      expect(exerciseRows.length).toBeGreaterThan(0);
      for (const exercise of exerciseRows) expect(exercise.measure).toBe('reps');
      const planned = db.select().from(plannedSets).all();
      expect(planned).toHaveLength(4);
      for (const set of planned) {
        expect(set.seconds).toBeNull();
        expect(set.reps).not.toBeNull();
      }
      const doneSets = db.select().from(workoutSets).all();
      expect(doneSets).toHaveLength(1);
      expect(doneSets[0]).toMatchObject({
        id: 'set-1',
        measure: 'reps',
        loadGrams: 80000,
        reps: 10,
        seconds: null,
        plannedSeconds: null,
      });
    } finally {
      fs.rmSync(oldFolder, { recursive: true, force: true });
    }
  });

  it('stores a timed exercise and a timed set with its seconds', () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    const base = db.select().from(exercises).get();
    const routineExercise = db.select().from(routineExercises).get();
    if (!base || !routineExercise) throw new Error('The test routine should have exercises');

    db.insert(exercises)
      .values({
        id: 'plank',
        createdAt: now,
        updatedAt: now,
        name: 'Prancha',
        nameNormalized: 'prancha',
        muscleGroupId: base.muscleGroupId,
        measure: 'time',
      })
      .run();
    expect(db.select().from(exercises).where(eq(exercises.id, 'plank')).get()?.measure).toBe(
      'time',
    );

    db.insert(plannedSets)
      .values({
        id: 'planned-plank',
        createdAt: now,
        updatedAt: now,
        routineExerciseId: routineExercise.id,
        kind: 'work',
        position: 9,
        seconds: 45,
      })
      .run();
    expect(
      db.select().from(plannedSets).where(eq(plannedSets.id, 'planned-plank')).get(),
    ).toMatchObject({ seconds: 45, reps: null, loadGrams: null });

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
        date: '2026-12-01',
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
        exerciseId: 'plank',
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
        measure: 'time',
        plannedSeconds: 45,
        seconds: 52,
        completedAt: now,
      })
      .run();

    expect(db.select().from(workoutSets).get()).toMatchObject({
      measure: 'time',
      plannedSeconds: 45,
      seconds: 52,
      reps: null,
      plannedReps: null,
      loadGrams: null,
    });
  });
});
