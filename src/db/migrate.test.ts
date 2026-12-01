import Database from 'better-sqlite3';
import { sql } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/better-sqlite3';
import { migrate } from 'drizzle-orm/better-sqlite3/migrator';
import fs from 'node:fs';
import path from 'node:path';

import { migrateWithForeignKeysOff, migrateWithForeignKeysOffAsync } from './migrate';
import { exercises, muscleGroups } from './schema';
import { seedDatabase } from './seed';
import { createTestDb } from './testing/createTestDb';
import type { Db } from './types';

const MIGRATIONS_FOLDER = path.resolve(__dirname, '../../drizzle');

type TestDb = ReturnType<typeof openEmptyDb>;

function openEmptyDb() {
  return drizzle({ client: new Database(':memory:') });
}

const applyMigrations = (db: TestDb) => () => {
  migrate(db, { migrationsFolder: MIGRATIONS_FOLDER });
};

const foreignKeysEnabled = (db: Db) =>
  db.get<{ foreign_keys: number }>(sql`PRAGMA foreign_keys`)?.foreign_keys;

function insertOrphanExercise(db: Db): void {
  db.insert(exercises)
    .values({
      id: 'orphan',
      name: 'Órfão',
      nameNormalized: 'orfao',
      muscleGroupId: 'missing-group',
      createdAt: 1,
      updatedAt: 1,
    })
    .run();
}

describe('migrateWithForeignKeysOff', () => {
  it('leaves foreign keys enforced after the test database opens', () => {
    const db = createTestDb();
    expect(foreignKeysEnabled(db)).toBe(1);
    expect(() => insertOrphanExercise(db)).toThrow();
    expect(db.select().from(exercises).all()).toHaveLength(0);
  });

  it('runs the migrations with foreign keys off and turns them on afterwards', () => {
    const db = openEmptyDb();
    let duringMigration: number | undefined;

    migrateWithForeignKeysOff(db, () => {
      duringMigration = foreignKeysEnabled(db);
      applyMigrations(db)();
    });

    expect(duringMigration).toBe(0);
    expect(foreignKeysEnabled(db)).toBe(1);
    expect(() => insertOrphanExercise(db)).toThrow();
  });

  it('is a no-op when run a second time', () => {
    const db = openEmptyDb();
    migrateWithForeignKeysOff(db, applyMigrations(db));
    seedDatabase(db);
    const groupsBefore = db.select().from(muscleGroups).all();

    migrateWithForeignKeysOff(db, applyMigrations(db));

    expect(db.select().from(muscleGroups).all()).toEqual(groupsBefore);
    const migrationFolders = fs
      .readdirSync(MIGRATIONS_FOLDER, { withFileTypes: true })
      .filter((entry) => entry.isDirectory());
    expect(db.all(sql`SELECT hash FROM __drizzle_migrations`)).toHaveLength(
      migrationFolders.length,
    );
    expect(foreignKeysEnabled(db)).toBe(1);
  });

  it('fails when the foreign key check reports a violation, and turns foreign keys back on', () => {
    const db = openEmptyDb();
    migrateWithForeignKeysOff(db, applyMigrations(db));
    db.run(sql`PRAGMA foreign_keys = OFF`);
    insertOrphanExercise(db);

    expect(() => migrateWithForeignKeysOff(db, applyMigrations(db))).toThrow(
      'Database migration left 1 foreign key violation(s): exercises -> muscle_groups',
    );
    expect(foreignKeysEnabled(db)).toBe(1);
  });

  it('turns foreign keys back on when a migration fails', () => {
    const db = openEmptyDb();
    const failure = new Error('migration failed');

    expect(() =>
      migrateWithForeignKeysOff(db, () => {
        throw failure;
      }),
    ).toThrow(failure);
    expect(foreignKeysEnabled(db)).toBe(1);
  });
});

describe('migrateWithForeignKeysOffAsync', () => {
  it('waits for the migrations, then checks and turns foreign keys on', async () => {
    const db = openEmptyDb();
    let duringMigration: number | undefined;

    await migrateWithForeignKeysOffAsync(db, async () => {
      await Promise.resolve();
      duringMigration = foreignKeysEnabled(db);
      applyMigrations(db)();
    });

    expect(duringMigration).toBe(0);
    expect(foreignKeysEnabled(db)).toBe(1);
    expect(() => insertOrphanExercise(db)).toThrow();
  });

  it('rejects when the foreign key check reports a violation', async () => {
    const db = openEmptyDb();
    migrateWithForeignKeysOff(db, applyMigrations(db));
    db.run(sql`PRAGMA foreign_keys = OFF`);
    insertOrphanExercise(db);

    await expect(
      migrateWithForeignKeysOffAsync(db, async () => applyMigrations(db)()),
    ).rejects.toThrow('foreign key violation');
    expect(foreignKeysEnabled(db)).toBe(1);
  });
});
