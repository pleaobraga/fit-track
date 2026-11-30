import { sql } from 'drizzle-orm';

import type { Db } from './types';

/*
 * Drizzle applies every pending migration inside one transaction, where `PRAGMA foreign_keys`
 * is a no-op. A migration that rebuilds a referenced table (SQLite's way to alter a column)
 * would then fail on a database that already holds data. So foreign keys are switched off
 * before the migrations run, outside any transaction, checked once they are done and switched
 * back on whatever happens.
 */

type ForeignKeyViolation = { table: string; parent: string };

function setForeignKeys(db: Db, enabled: boolean): void {
  db.run(sql.raw(`PRAGMA foreign_keys = ${enabled ? 'ON' : 'OFF'}`));
}

function assertNoForeignKeyViolations(db: Db): void {
  const violations = db.all<ForeignKeyViolation>(sql`PRAGMA foreign_key_check`);
  if (violations.length === 0) return;
  const pairs = [...new Set(violations.map((row) => `${row.table} -> ${row.parent}`))];
  throw new Error(
    `Database migration left ${violations.length} foreign key violation(s): ${pairs.join(', ')}`,
  );
}

function assertForeignKeysEnabled(db: Db): void {
  const row = db.get<{ foreign_keys: number }>(sql`PRAGMA foreign_keys`);
  if (row?.foreign_keys !== 1) {
    throw new Error('Foreign keys could not be turned back on after the database migration');
  }
}

/** Runs `apply` (synchronous migrations) with foreign keys off, then checks and re-enables them. */
export function migrateWithForeignKeysOff(db: Db, apply: () => void): void {
  setForeignKeys(db, false);
  try {
    apply();
    assertNoForeignKeyViolations(db);
  } finally {
    setForeignKeys(db, true);
  }
  assertForeignKeysEnabled(db);
}

/** Same as `migrateWithForeignKeysOff`, for a migrator that returns a promise. */
export async function migrateWithForeignKeysOffAsync(
  db: Db,
  apply: () => Promise<void>,
): Promise<void> {
  setForeignKeys(db, false);
  try {
    await apply();
    assertNoForeignKeyViolations(db);
  } finally {
    setForeignKeys(db, true);
  }
  assertForeignKeysEnabled(db);
}
