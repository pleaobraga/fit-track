import { drizzle } from 'drizzle-orm/sql-js';
import { migrate } from 'drizzle-orm/sql-js/migrator';
import { join } from 'node:path';
import initSqlJs, { type Database } from 'sql.js';

import { migrateWithForeignKeysOff } from '@/db/migrate';
import { settings } from '@/db/schema';
import { seedDatabase } from '@/db/seed';
import type { Db } from '@/db/types';

// `import.meta.dirname`, not `import.meta.url`: under jsdom the url is not a file one.
const MIGRATIONS = join(import.meta.dirname, '../../drizzle');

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

/** Marks whose data the database holds, as the app does before sending a copy. */
export function markIdentity(db: Db, identity: string): void {
  const now = Date.UTC(2026, 11, 1);
  db.insert(settings)
    .values({ key: 'dataIdentity', value: identity, createdAt: now, updatedAt: now })
    .onConflictDoUpdate({ target: settings.key, set: { value: identity, updatedAt: now } })
    .run();
}

/** The bytes of a new app database whose data has this identity (none when null). */
export function phoneCopy(identity: string | null): Uint8Array {
  const { client, db } = createAppDatabase();
  if (identity !== null) markIdentity(db, identity);
  return client.export();
}
