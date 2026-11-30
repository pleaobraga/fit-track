import type { EmptyRelations } from 'drizzle-orm';
import type { SQLiteAsyncDatabase } from 'drizzle-orm/sqlite-core';

/**
 * The synchronous Drizzle database every repository receives as its first parameter.
 * Both the expo-sqlite database (app) and the better-sqlite3 database (tests) satisfy it,
 * and so does the `tx` handed to a `db.transaction` callback.
 */
export type Db = SQLiteAsyncDatabase<'sync', unknown, EmptyRelations>;

/** A user-correctable input problem. `message` is shown to the user as is (pt-BR). */
export class ValidationError extends Error {
  readonly field: string;

  constructor(field: string, message: string) {
    super(message);
    this.name = 'ValidationError';
    this.field = field;
  }
}
