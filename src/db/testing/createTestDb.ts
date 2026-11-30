import Database from 'better-sqlite3';
import { drizzle } from 'drizzle-orm/better-sqlite3';
import { migrate } from 'drizzle-orm/better-sqlite3/migrator';
import path from 'node:path';

import { migrateWithForeignKeysOff } from '../migrate';
import type { Db } from '../types';

const MIGRATIONS_FOLDER = path.resolve(__dirname, '../../../drizzle');

/**
 * Creates an in-memory SQLite database with the real generated migrations applied, the same way
 * the app applies them (foreign keys off during the migrations, checked and on afterwards).
 * For tests only: the app uses `getDb()` from `src/db/client.ts`.
 */
export function createTestDb(): Db {
  const db = drizzle({ client: new Database(':memory:') });
  migrateWithForeignKeysOff(db, () => {
    migrate(db, { migrationsFolder: MIGRATIONS_FOLDER });
  });
  return db;
}
