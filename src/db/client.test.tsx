import { renderHook, waitFor } from '@testing-library/react-native';
import Database from 'better-sqlite3';
import { sql } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/better-sqlite3';
import { migrate } from 'drizzle-orm/better-sqlite3/migrator';
import path from 'node:path';

import { getDb, resetDatabaseForTests, useDatabaseReady } from './client';
import { exercises } from './schema';
import type { Db } from './types';

// The app opens expo-sqlite, whose native module does not exist under Jest. These mocks put an
// in-memory better-sqlite3 database behind the same calls, so `client.ts` runs its real sequence.
const mockOpenDatabaseSync = jest.fn<Database.Database, [string]>();

jest.mock('expo-sqlite', () => ({
  openDatabaseSync: (name: string) => mockOpenDatabaseSync(name),
}));

jest.mock('drizzle-orm/expo-sqlite', () => {
  const actual = jest.requireActual<typeof import('drizzle-orm/better-sqlite3')>(
    'drizzle-orm/better-sqlite3',
  );
  return { drizzle: (client: Database.Database) => actual.drizzle({ client }) };
});

jest.mock('drizzle-orm/expo-sqlite/migrator', () => {
  const actual = jest.requireActual<typeof import('drizzle-orm/better-sqlite3/migrator')>(
    'drizzle-orm/better-sqlite3/migrator',
  );
  const nodePath = jest.requireActual<typeof import('node:path')>('node:path');
  return {
    migrate: async (db: Parameters<typeof actual.migrate>[0]) => {
      actual.migrate(db, { migrationsFolder: nodePath.resolve(process.cwd(), 'drizzle') });
    },
  };
});

const MIGRATIONS_FOLDER = path.resolve(__dirname, '../../drizzle');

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

beforeEach(() => {
  mockOpenDatabaseSync.mockReset();
  resetDatabaseForTests();
});

describe('useDatabaseReady', () => {
  it('migrates and seeds the database, then leaves foreign keys enforced', async () => {
    mockOpenDatabaseSync.mockImplementation(() => new Database(':memory:'));
    const { result } = await renderHook(() => useDatabaseReady());

    await waitFor(() => expect(result.current).toEqual({ ready: true, error: null }));
    const db = getDb();
    expect(db.get<{ foreign_keys: number }>(sql`PRAGMA foreign_keys`)?.foreign_keys).toBe(1);
    expect(db.select().from(exercises).all()).toHaveLength(90);
    expect(() => insertOrphanExercise(db)).toThrow();
  });

  it('reports a foreign key violation left after the migrations as a startup error', async () => {
    mockOpenDatabaseSync.mockImplementation(() => {
      const sqlite = new Database(':memory:');
      const db = drizzle({ client: sqlite });
      migrate(db, { migrationsFolder: MIGRATIONS_FOLDER });
      sqlite.pragma('foreign_keys = OFF');
      insertOrphanExercise(db);
      return sqlite;
    });
    const { result } = await renderHook(() => useDatabaseReady());

    await waitFor(() => expect(result.current.error).not.toBeNull());
    expect(result.current.ready).toBe(false);
    expect(result.current.error?.message).toContain('foreign key violation');
  });

  it('reports a failure to open the database as a startup error instead of throwing', async () => {
    const failure = new Error('unable to open database file');
    mockOpenDatabaseSync.mockImplementation(() => {
      throw failure;
    });
    const { result } = await renderHook(() => useDatabaseReady());

    await waitFor(() => expect(result.current).toEqual({ ready: false, error: failure }));
  });
});
