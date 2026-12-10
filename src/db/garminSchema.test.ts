import Database from 'better-sqlite3';
import { sql } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/better-sqlite3';
import { migrate } from 'drizzle-orm/better-sqlite3/migrator';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { migrateWithForeignKeysOff } from './migrate';
import { deleteWorkout } from './repositories/workoutLifecycle';
import { getWorkout } from './repositories/workouts';
import { legacySeed } from './testing/legacySeed';
import { rowCounts, tableNames } from './testing/tables';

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
  '20261209101514_set_techniques',
];
const NEW_TABLES = ['garmin_activities', 'garmin_days', 'garmin_nights'];

const now = new Date(2026, 11, 10, 7, 30).getTime();

type Row = Record<string, unknown>;

function allRows(db: ReturnType<typeof drizzle>, table: string): Row[] {
  return db.all<Row>(sql.raw(`SELECT * FROM "${table}" ORDER BY rowid`));
}

/** A database on the last released migration, with the legacy rows, before migration 10. */
function releasedDatabase(): { db: ReturnType<typeof drizzle>; workoutId: string } {
  const oldFolder = fs.mkdtempSync(path.join(os.tmpdir(), 'fit-track-garmin-'));
  try {
    for (const name of RELEASED_MIGRATIONS) {
      fs.cpSync(path.join(DRIZZLE_FOLDER, name), path.join(oldFolder, name), { recursive: true });
    }
    const db = drizzle({ client: new Database(':memory:') });
    migrateWithForeignKeysOff(db, () => {
      migrate(db, { migrationsFolder: oldFolder });
    });
    const { workoutId } = legacySeed(db);
    if (workoutId === null) throw new Error('The old database should have workouts');
    return { db, workoutId };
  } finally {
    fs.rmSync(oldFolder, { recursive: true, force: true });
  }
}

function migrateToLatest(db: ReturnType<typeof drizzle>): void {
  migrateWithForeignKeysOff(db, () => {
    migrate(db, { migrationsFolder: DRIZZLE_FOLDER });
  });
}

describe('migration 10: the watch tables', () => {
  it('creates three empty tables and changes no existing row', () => {
    const { db, workoutId } = releasedDatabase();
    for (const table of NEW_TABLES) expect(tableNames(db)).not.toContain(table);
    const before = rowCounts(db);
    const oldRows = Object.fromEntries(
      Object.keys(before).map((table) => [table, allRows(db, table)]),
    );

    migrateToLatest(db);

    expect(rowCounts(db)).toEqual({
      ...before,
      garmin_activities: 0,
      garmin_days: 0,
      garmin_nights: 0,
    });
    for (const table of Object.keys(before)) {
      expect(allRows(db, table)).toEqual(oldRows[table]);
    }
    expect(getWorkout(db, workoutId)?.exercises.length).toBeGreaterThan(0);
    expect(db.all(sql`PRAGMA foreign_key_check`)).toEqual([]);
  });

  it('keeps an activity, unlinked, when its workout is deleted', () => {
    const { db, workoutId } = releasedDatabase();
    migrateToLatest(db);
    db.run(sql`INSERT INTO garmin_activities (
        id, created_at, updated_at, type_key, started_at, ended_at, workout_id
      ) VALUES ('21000000001', ${now}, ${now}, 'strength_training', ${now}, ${now + 3_600_000},
        ${workoutId})`);

    deleteWorkout(db, workoutId);

    expect(allRows(db, 'garmin_activities')).toEqual([
      expect.objectContaining({ id: '21000000001', workout_id: null }),
    ]);
    expect(db.all(sql`PRAGMA foreign_key_check`)).toEqual([]);
  });

  it('lets one workout have one activity only', () => {
    const { db, workoutId } = releasedDatabase();
    migrateToLatest(db);
    const insert = (id: string) =>
      db.run(sql`INSERT INTO garmin_activities (
          id, created_at, updated_at, started_at, ended_at, workout_id
        ) VALUES (${id}, ${now}, ${now}, ${now}, ${now}, ${workoutId})`);
    insert('a1');
    expect(() => insert('a2')).toThrow();
  });
});
