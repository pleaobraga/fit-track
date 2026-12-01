import { sql } from 'drizzle-orm';

import type { Db } from '../types';

export function tableNames(db: Db): string[] {
  return db
    .all<{ name: string }>(sql`SELECT name FROM sqlite_master WHERE type = 'table'`)
    .map((row) => row.name);
}

/** The number of rows of every table of the app, by table name; the migrations table is left out. */
export function rowCounts(db: Db): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const name of tableNames(db)) {
    if (name.startsWith('sqlite_') || name === '__drizzle_migrations') continue;
    counts[name] =
      db.get<{ total: number }>(sql.raw(`SELECT count(*) AS total FROM "${name}"`))?.total ?? -1;
  }
  return counts;
}
