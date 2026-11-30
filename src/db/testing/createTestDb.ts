import Database from 'better-sqlite3';
import { drizzle } from 'drizzle-orm/better-sqlite3';
import { migrate } from 'drizzle-orm/better-sqlite3/migrator';
import path from 'node:path';

import type { Db } from '../types';

const MIGRATIONS_FOLDER = path.resolve(__dirname, '../../../drizzle');

/**
 * Creates an in-memory SQLite database with the real generated migrations applied.
 * For tests only: the app uses `getDb()` from `src/db/client.ts`.
 */
export function createTestDb(): Db {
  const sqlite = new Database(':memory:');
  sqlite.pragma('foreign_keys = ON');
  const db = drizzle({ client: sqlite });
  migrate(db, { migrationsFolder: MIGRATIONS_FOLDER });
  return db;
}
