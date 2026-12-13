import { drizzle } from 'drizzle-orm/sql-js';
import type { Database, SqlJsStatic } from 'sql.js';

import type { Db } from '@/db/types';

import { KNOWN_MIGRATIONS } from './migrations';

/** The `settings` key under which the app keeps the identity of its data. */
export const IDENTITY_KEY = 'dataIdentity';

export type OpenedCopy = {
  ok: true;
  /** The bytes as they came from the phone, to be stored as they are. */
  bytes: Uint8Array;
  client: Database;
  db: Db;
  /** The identity of the data, kept by the app in its own database. */
  identity: string;
};

export type RefusedCopy = {
  ok: false;
  /**
   * broken: not a database, or one that fails SQLite's integrity check, or not the app's;
   * newer: migrated by a newer app than this build of the site knows;
   * no-identity: the app did not mark whose data it is.
   */
  reason: 'broken' | 'newer' | 'no-identity';
  /** What went wrong, for the log. */
  detail: string;
};

function firstColumn(client: Database, query: string): unknown[] {
  return (client.exec(query)[0]?.values ?? []).map((row) => row[0]);
}

function check(client: Database, known: number[]): RefusedCopy | string {
  const integrity = firstColumn(client, 'PRAGMA integrity_check');
  if (integrity.length !== 1 || integrity[0] !== 'ok') {
    return {
      ok: false,
      reason: 'broken',
      detail: `integrity_check: ${integrity.slice(0, 5).join('; ')}`,
    };
  }
  const tables = firstColumn(
    client,
    "SELECT name FROM sqlite_master WHERE type = 'table' AND name IN ('__drizzle_migrations', 'settings')",
  );
  if (tables.length !== 2) {
    return {
      ok: false,
      reason: 'broken',
      detail: `not a fit-track database (tables: ${tables.join(', ')})`,
    };
  }
  const applied = firstColumn(client, 'SELECT created_at FROM __drizzle_migrations').map(Number);
  const unknown = applied.filter((time) => !known.includes(time));
  if (unknown.length > 0) {
    return { ok: false, reason: 'newer', detail: `unknown migrations: ${unknown.join(', ')}` };
  }
  const statement = client.prepare('SELECT value FROM settings WHERE key = ?');
  try {
    statement.bind([IDENTITY_KEY]);
    const identity = statement.step() ? statement.get()[0] : null;
    if (typeof identity !== 'string' || identity === '') {
      return { ok: false, reason: 'no-identity', detail: 'no data identity in settings' };
    }
    return identity;
  } finally {
    statement.free();
  }
}

/**
 * Opens a copy of the app's database that came from a phone and checks it before anything uses
 * or stores it: SQLite's integrity check, that it is the app's database, that this site knows
 * every migration applied to it (an older copy is fine: the site reads only what exists in all of
 * them), and the identity of its data. A refused copy is closed.
 */
export function openCopy(
  sqlJs: SqlJsStatic,
  bytes: Uint8Array,
  known: number[] = KNOWN_MIGRATIONS,
): OpenedCopy | RefusedCopy {
  let client: Database;
  try {
    client = new sqlJs.Database(bytes);
  } catch (error) {
    return { ok: false, reason: 'broken', detail: String(error) };
  }
  let result: RefusedCopy | string;
  try {
    result = check(client, known);
  } catch (error) {
    result = { ok: false, reason: 'broken', detail: String(error) };
  }
  if (typeof result !== 'string') {
    client.close();
    return result;
  }
  return { ok: true, bytes, client, db: drizzle(client), identity: result };
}
