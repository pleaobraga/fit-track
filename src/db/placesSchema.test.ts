import Database from 'better-sqlite3';
import { and, eq, isNull, sql } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/better-sqlite3';
import { migrate } from 'drizzle-orm/better-sqlite3/migrator';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { exerciseId, seededDb } from '@/testing/routineFixtures';
import { startTestWorkout } from '@/testing/workoutFixtures';

import { migrateWithForeignKeysOff } from './migrate';
import { machineSettings, places, workouts } from './schema';
import { legacySeed } from './testing/legacySeed';
import { rowCounts, tableNames } from './testing/tables';
import type { Db } from './types';

const DRIZZLE_FOLDER = path.resolve(__dirname, '../../drizzle');
const OLD_MIGRATIONS = [
  '20261130185123_great_puff_adder',
  '20261201015513_workouts',
  '20261201105230_planning',
  '20261201141032_variation_names',
  '20261201151152_timed_sets',
  '20261202195218_load_type',
];

const now = new Date(2026, 11, 2, 18, 42).getTime();

type Row = Record<string, unknown>;

function columnsOf(db: Db, table: string): string[] {
  return db.all<{ name: string }>(sql.raw(`PRAGMA table_info("${table}")`)).map((c) => c.name);
}

function rowsOf(db: Db, table: string, columns: string[]): Row[] {
  const list = columns.map((column) => `"${column}"`).join(', ');
  return db.all<Row>(sql.raw(`SELECT ${list} FROM "${table}" ORDER BY id`));
}

function placeValues(id: string, name: string, normalized: string) {
  return { id, createdAt: now, updatedAt: now, name, nameNormalized: normalized };
}

describe('places and machine settings tables', () => {
  it('leaves every existing workout without place and adds the two empty tables, changing nothing else', () => {
    const oldFolder = fs.mkdtempSync(path.join(os.tmpdir(), 'fit-track-part-4-'));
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
      expect(columnsOf(db, 'workouts')).not.toContain('place_id');
      expect(tableNames(db)).not.toContain('places');
      expect(tableNames(db)).not.toContain('machine_settings');

      const { workoutId } = legacySeed(db);
      if (workoutId === null) throw new Error('The 1.2.1 database should have workouts');
      db.run(sql`INSERT INTO workouts (
          id, created_at, updated_at, routine_id, routine_name, routine_version, variation_index,
          variation_label, variation_count, rest_seconds, estimated_seconds, status, date,
          started_at, segment_started_at
        ) VALUES (
          'workout-2', ${now}, ${now}, 'routine-1', 'Ficha A', 1, 1, 'A2', 2, 60, 3600,
          'in_progress', '2026-12-01', ${now}, ${now}
        )`);

      const before = rowCounts(db);
      expect(before['workouts']).toBe(2);
      for (const table of ['workout_exercises', 'workout_sets', 'routine_versions']) {
        expect(before[table]).toBeGreaterThan(0);
      }
      const oldColumns = columnsOf(db, 'workouts');
      const oldRows = rowsOf(db, 'workouts', oldColumns);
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

      expect(columnsOf(db, 'workouts')).toEqual([...oldColumns, 'place_id']);
      expect(rowsOf(db, 'workouts', oldColumns)).toEqual(oldRows);
      const workoutRows = db.select().from(workouts).all();
      expect(workoutRows).toHaveLength(2);
      for (const workout of workoutRows) expect(workout.placeId).toBeNull();
      expect(workoutRows.find((w) => w.id === 'workout-2')).toMatchObject({
        status: 'in_progress',
        endedAt: null,
        date: '2026-12-01',
      });
    } finally {
      fs.rmSync(oldFolder, { recursive: true, force: true });
    }
  });

  it('stores places with unique names, a workout at a place and the settings of a place and of the default', () => {
    const db = seededDb();
    const bench = exerciseId(db, 'Remada curvada com barra');
    const workoutId = startTestWorkout(db);
    expect(db.select().from(workouts).where(eq(workouts.id, workoutId)).get()?.placeId).toBeNull();

    db.insert(places)
      .values(placeValues('p1', 'Smart Fit Centro', 'smart fit centro'))
      .run();
    expect(() =>
      db
        .insert(places)
        .values(placeValues('p2', 'smart fit  centro', 'smart fit centro'))
        .run(),
    ).toThrow();
    db.insert(places)
      .values(placeValues('p3', 'Bluefit Savassi', 'bluefit savassi'))
      .run();
    expect(db.select().from(places).all()).toHaveLength(2);

    db.update(workouts).set({ placeId: 'p1' }).where(eq(workouts.id, workoutId)).run();
    expect(db.select().from(workouts).where(eq(workouts.id, workoutId)).get()?.placeId).toBe('p1');
    expect(() =>
      db.update(workouts).set({ placeId: 'missing' }).where(eq(workouts.id, workoutId)).run(),
    ).toThrow();

    const defaultList = '[{"name":"Altura do banco","value":"4"}]';
    db.insert(machineSettings)
      .values({
        id: 's-default',
        createdAt: now,
        updatedAt: now,
        exerciseId: bench,
        placeId: null,
        settings: defaultList,
      })
      .run();
    db.insert(machineSettings)
      .values({
        id: 's-p1',
        createdAt: now,
        updatedAt: now,
        exerciseId: bench,
        placeId: 'p1',
        settings: '[]',
      })
      .run();
    expect(
      db
        .select()
        .from(machineSettings)
        .where(and(eq(machineSettings.exerciseId, bench), isNull(machineSettings.placeId)))
        .get(),
    ).toMatchObject({ id: 's-default', settings: defaultList });
    expect(
      db
        .select()
        .from(machineSettings)
        .where(and(eq(machineSettings.exerciseId, bench), eq(machineSettings.placeId, 'p1')))
        .get(),
    ).toMatchObject({ id: 's-p1', settings: '[]' });

    expect(() =>
      db
        .insert(machineSettings)
        .values({
          id: 's-p1-again',
          createdAt: now,
          updatedAt: now,
          exerciseId: bench,
          placeId: 'p1',
          settings: '[]',
        })
        .run(),
    ).toThrow();
    expect(() =>
      db
        .insert(machineSettings)
        .values({
          id: 's-missing',
          createdAt: now,
          updatedAt: now,
          exerciseId: bench,
          placeId: 'missing',
          settings: '[]',
        })
        .run(),
    ).toThrow();
    expect(db.select().from(machineSettings).all()).toHaveLength(2);
  });
});
