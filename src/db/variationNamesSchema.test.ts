import Database from 'better-sqlite3';
import { eq, sql } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/better-sqlite3';
import { migrate } from 'drizzle-orm/better-sqlite3/migrator';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { saveTestRoutine, seededDb } from '@/testing/routineFixtures';

import { migrateWithForeignKeysOff } from './migrate';
import { routineVariations, workouts } from './schema';
import { legacySeed } from './testing/legacySeed';
import type { Db } from './types';

const DRIZZLE_FOLDER = path.resolve(__dirname, '../../drizzle');
const OLD_MIGRATIONS = [
  '20261130185123_great_puff_adder',
  '20261201015513_workouts',
  '20261201105230_planning',
];

function tableNames(db: Db): string[] {
  return db
    .all<{ name: string }>(sql`SELECT name FROM sqlite_master WHERE type = 'table'`)
    .map((row) => row.name);
}

function rowCounts(db: Db): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const name of tableNames(db)) {
    if (name.startsWith('sqlite_') || name === '__drizzle_migrations') continue;
    counts[name] =
      db.get<{ total: number }>(sql.raw(`SELECT count(*) AS total FROM "${name}"`))?.total ?? -1;
  }
  return counts;
}

describe('routine_variations.name', () => {
  it('adds a null name to every variation that already existed', () => {
    const oldFolder = fs.mkdtempSync(path.join(os.tmpdir(), 'fit-track-delivery-3a-'));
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
      const columns = db.all<{ name: string }>(sql`PRAGMA table_info(routine_variations)`);
      expect(columns.map((column) => column.name)).not.toContain('name');

      const { routineId, workoutId } = legacySeed(db);
      if (workoutId === null) throw new Error('The delivery 2 database should have workouts');
      const before = rowCounts(db);
      expect(before['routine_variations']).toBe(2);
      expect(before['workouts']).toBe(1);
      expect(before['workout_sets']).toBe(1);
      expect(db.all(sql`SELECT hash FROM __drizzle_migrations`)).toHaveLength(3);

      migrateWithForeignKeysOff(db, () => {
        migrate(db, { migrationsFolder: DRIZZLE_FOLDER });
      });

      const migrationFolders = fs
        .readdirSync(DRIZZLE_FOLDER, { withFileTypes: true })
        .filter((entry) => entry.isDirectory());
      expect(db.all(sql`SELECT hash FROM __drizzle_migrations`)).toHaveLength(
        migrationFolders.length,
      );
      expect(rowCounts(db)).toEqual(before);
      expect(db.all(sql`PRAGMA foreign_key_check`)).toEqual([]);

      const variations = db
        .select()
        .from(routineVariations)
        .where(eq(routineVariations.routineId, routineId))
        .all();
      expect(variations).toHaveLength(2);
      for (const variation of variations) expect(variation.name).toBeNull();

      const workout = db.select().from(workouts).where(eq(workouts.id, workoutId)).get();
      expect(workout).toMatchObject({ id: workoutId, variationLabel: 'A1', status: 'completed' });
    } finally {
      fs.rmSync(oldFolder, { recursive: true, force: true });
    }
  });

  it('stores a name given to a variation', () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    const [first, second] = db
      .select()
      .from(routineVariations)
      .where(eq(routineVariations.routineId, routineId))
      .orderBy(routineVariations.position)
      .all();
    expect(first?.name).toBeNull();

    db.update(routineVariations)
      .set({ name: 'Peito e tríceps' })
      .where(eq(routineVariations.id, first!.id))
      .run();

    expect(
      db.select().from(routineVariations).where(eq(routineVariations.id, first!.id)).get()?.name,
    ).toBe('Peito e tríceps');
    expect(
      db.select().from(routineVariations).where(eq(routineVariations.id, second!.id)).get()?.name,
    ).toBeNull();
  });
});
