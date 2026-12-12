import { drizzle } from 'drizzle-orm/sql-js';
import { migrate } from 'drizzle-orm/sql-js/migrator';
import { fileURLToPath, URL } from 'node:url';
import initSqlJs, { type Database } from 'sql.js';

import { migrateWithForeignKeysOff } from '@/db/migrate';
import { seedDatabase } from '@/db/seed';
import type { Db } from '@/db/types';

const MIGRATIONS = fileURLToPath(new URL('../../drizzle', import.meta.url));

/** sql.js, loaded once for every test. */
export const sqlJs = await initSqlJs();

/** A drizzle database over a sql.js database, typed as the app's `Db`. */
export function wrap(client: Database): Db {
  return drizzle(client);
}

/**
 * An in-memory database with the app's real migrations and its seed (muscle groups and
 * exercises), like a phone's database on the first day. Invented data only.
 */
export function createAppDatabase(): { client: Database; db: Db } {
  const client = new sqlJs.Database();
  const db = drizzle(client);
  migrateWithForeignKeysOff(db, () => {
    migrate(db, { migrationsFolder: MIGRATIONS });
  });
  seedDatabase(db);
  return { client, db };
}
