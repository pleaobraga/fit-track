import Database from 'better-sqlite3';
import { sql } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/better-sqlite3';
import { migrate } from 'drizzle-orm/better-sqlite3/migrator';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { exerciseId, saveTestRoutine, seededDb } from '@/testing/routineFixtures';

import { migrateWithForeignKeysOff } from './migrate';
import { createPlace } from './repositories/places';
import { placePlannedSets, placeRoutineExercises, placeRoutines } from './schema';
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
  '20261202224406_places',
];
const NEW_TABLES = ['place_routines', 'place_routine_exercises', 'place_planned_sets'];
const KEPT_TABLES = [
  'routines',
  'routine_variations',
  'routine_exercises',
  'planned_sets',
  'places',
  'machine_settings',
  'workouts',
];

const now = new Date(2026, 11, 8, 18, 42).getTime();

type Row = Record<string, unknown>;

function allRows(db: Db, table: string): Row[] {
  return db.all<Row>(sql.raw(`SELECT * FROM "${table}" ORDER BY id`));
}

/** The columns migration 9 adds later, null on every old row. */
const LATER_COLUMNS: Record<string, string[]> = {
  planned_sets: ['technique'],
  routine_exercises: ['group_key', 'group_kind'],
};

function withLaterColumns(rows: Row[], table: string): Row[] {
  const added = Object.fromEntries((LATER_COLUMNS[table] ?? []).map((name) => [name, null]));
  return rows.map((row) => ({ ...row, ...added }));
}

function stamp(id: string) {
  return { id, createdAt: now, updatedAt: now };
}

describe("a place's own routine list tables", () => {
  it('adds the three empty tables and changes no row of the routines, the places or the workouts', () => {
    const oldFolder = fs.mkdtempSync(path.join(os.tmpdir(), 'fit-track-part-5-'));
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
      for (const table of NEW_TABLES) expect(tableNames(db)).not.toContain(table);

      const { workoutId, exerciseId: seededExercise } = legacySeed(db);
      if (workoutId === null) throw new Error('The old database should have workouts');
      db.run(sql`INSERT INTO places (id, created_at, updated_at, name, name_normalized)
        VALUES ('p1', ${now}, ${now}, 'Smart Fit Centro', 'smart fit centro')`);
      db.run(sql`INSERT INTO places (id, created_at, updated_at, name, name_normalized)
        VALUES ('p2', ${now}, ${now}, 'Bluefit Savassi', 'bluefit savassi')`);
      db.run(sql`UPDATE workouts SET place_id = 'p1' WHERE id = ${workoutId}`);
      const lists: [string, string | null, string][] = [
        ['s-default', null, '[{"name":"Altura do banco","value":"4"}]'],
        ['s-p1', 'p1', '[{"name":"Altura do banco","value":"6"},{"name":"Encosto","value":"3"}]'],
        ['s-p2', 'p2', '[]'],
      ];
      for (const [id, placeId, settings] of lists) {
        db.run(sql`INSERT INTO machine_settings (
            id, created_at, updated_at, exercise_id, place_id, settings
          ) VALUES (${id}, ${now}, ${now}, ${seededExercise}, ${placeId}, ${settings})`);
      }

      const before = rowCounts(db);
      for (const table of KEPT_TABLES) expect(before[table]).toBeGreaterThan(0);
      const oldRows = Object.fromEntries(KEPT_TABLES.map((table) => [table, allRows(db, table)]));

      migrateWithForeignKeysOff(db, () => {
        migrate(db, { migrationsFolder: DRIZZLE_FOLDER });
      });

      expect(rowCounts(db)).toEqual({
        ...before,
        place_routines: 0,
        place_routine_exercises: 0,
        place_planned_sets: 0,
        garmin_activities: 0,
        garmin_days: 0,
        garmin_nights: 0,
      });
      for (const table of KEPT_TABLES) {
        expect(allRows(db, table)).toEqual(withLaterColumns(oldRows[table] ?? [], table));
      }
      expect(allRows(db, 'machine_settings').map((row) => row['settings'])).toEqual(
        lists.map(([, , settings]) => settings),
      );
      const migrationFolders = fs
        .readdirSync(DRIZZLE_FOLDER, { withFileTypes: true })
        .filter((entry) => entry.isDirectory());
      expect(db.all(sql`SELECT hash FROM __drizzle_migrations`)).toHaveLength(
        migrationFolders.length,
      );
      expect(db.all(sql`PRAGMA foreign_key_check`)).toEqual([]);
    } finally {
      fs.rmSync(oldFolder, { recursive: true, force: true });
    }
  });

  it("stores a place's own list of a variation, once per place, routine and variation", () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    const place = createPlace(db, 'Smart Fit Centro');
    const row = exerciseId(db, 'Remada curvada com barra');

    db.insert(placeRoutines)
      .values({ ...stamp('pr1'), placeId: place.id, routineId, variationPosition: 0 })
      .run();
    db.insert(placeRoutineExercises)
      .values({ ...stamp('pre1'), placeRoutineId: 'pr1', exerciseId: row, position: 0 })
      .run();
    db.insert(placePlannedSets)
      .values({
        ...stamp('pps1'),
        placeRoutineExerciseId: 'pre1',
        kind: 'work',
        position: 0,
        loadGrams: 40_000,
        reps: 10,
        seconds: null,
      })
      .run();

    expect(db.select().from(placeRoutines).all()).toEqual([
      { ...stamp('pr1'), placeId: place.id, routineId, variationPosition: 0 },
    ]);
    expect(db.select().from(placeRoutineExercises).all()).toEqual([
      {
        ...stamp('pre1'),
        placeRoutineId: 'pr1',
        exerciseId: row,
        position: 0,
        groupKey: null,
        groupKind: null,
      },
    ]);
    expect(db.select().from(placePlannedSets).all()).toEqual([
      {
        ...stamp('pps1'),
        placeRoutineExerciseId: 'pre1',
        kind: 'work',
        position: 0,
        loadGrams: 40_000,
        reps: 10,
        seconds: null,
        technique: null,
      },
    ]);

    expect(() =>
      db
        .insert(placeRoutines)
        .values({ ...stamp('pr2'), placeId: place.id, routineId, variationPosition: 0 })
        .run(),
    ).toThrow();
    db.insert(placeRoutines)
      .values({ ...stamp('pr3'), placeId: place.id, routineId, variationPosition: 1 })
      .run();
    expect(() =>
      db
        .insert(placeRoutineExercises)
        .values({ ...stamp('pre2'), placeRoutineId: 'pr1', exerciseId: 'missing', position: 1 })
        .run(),
    ).toThrow();
    expect(() =>
      db.run(sql`INSERT INTO place_planned_sets (
          id, created_at, updated_at, place_routine_exercise_id, kind, position
        ) VALUES ('pps2', ${now}, ${now}, 'pre1', 'other', 1)`),
    ).toThrow();
  });
});
