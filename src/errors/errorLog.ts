import { desc, notInArray, sql } from 'drizzle-orm';

import { APP_VERSION } from '@/appInfo';

import { newId } from '../db/ids';
import { errorLog } from '../db/schema';
import type { Db } from '../db/types';

/** The most recent errors kept in the local log. */
const MAX_ENTRIES = 50;

export type ErrorContext = { screen: string; action: string };

/** Only technical facts: never workout data. */
export type ErrorEntry = {
  id: string;
  occurredAt: number;
  screen: string;
  action: string;
  message: string;
  stack: string | null;
  appVersion: string;
};

function describeMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  try {
    return String(error);
  } catch {
    // Objects without a usable string form (for example `Object.create(null)`).
    return 'Unknown error';
  }
}

/** Builds an entry without touching the database. Also used when the database is unavailable. */
export function createErrorEntry(
  error: unknown,
  context: ErrorContext,
  now: number = Date.now(),
): ErrorEntry {
  return {
    id: newId(),
    occurredAt: now,
    screen: context.screen,
    action: context.action,
    message: describeMessage(error),
    stack: error instanceof Error ? (error.stack ?? null) : null,
    appVersion: APP_VERSION,
  };
}

// Newest first; `rowid` keeps entries recorded in the same millisecond in insertion order.
const newestFirst = [desc(errorLog.occurredAt), desc(sql`rowid`)];

/** Records an error and keeps only the 50 most recent. Returns the recorded entry. */
export function recordError(
  db: Db,
  error: unknown,
  context: ErrorContext,
  now: number = Date.now(),
): ErrorEntry {
  const entry = createErrorEntry(error, context, now);
  db.transaction((tx) => {
    tx.insert(errorLog)
      .values({
        id: entry.id,
        createdAt: now,
        updatedAt: now,
        occurredAt: entry.occurredAt,
        screen: entry.screen,
        action: entry.action,
        message: entry.message,
        stack: entry.stack,
        appVersion: entry.appVersion,
      })
      .run();
    const keep = tx
      .select({ id: errorLog.id })
      .from(errorLog)
      .orderBy(...newestFirst)
      .limit(MAX_ENTRIES)
      .all();
    tx.delete(errorLog)
      .where(
        notInArray(
          errorLog.id,
          keep.map((row) => row.id),
        ),
      )
      .run();
  });
  return entry;
}

/** The recorded errors, newest first. */
export function listErrors(db: Db): ErrorEntry[] {
  return db
    .select()
    .from(errorLog)
    .orderBy(...newestFirst)
    .all()
    .map((row) => ({
      id: row.id,
      occurredAt: row.occurredAt,
      screen: row.screen ?? '',
      action: row.action ?? '',
      message: row.message,
      stack: row.stack,
      appVersion: row.appVersion ?? '',
    }));
}

const pad = (value: number) => String(value).padStart(2, '0');

/** `dd/mm/aaaa hh:mm` in the device's local time. */
function formatDateTime(timestamp: number): string {
  const date = new Date(timestamp);
  const day = `${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()}`;
  return `${day} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/** Plain text for the clipboard: one block per entry, in the order given. */
export function formatErrorLog(entries: ErrorEntry[]): string {
  if (entries.length === 0) return 'Nenhum erro registrado.';
  return entries
    .map((entry) =>
      [
        formatDateTime(entry.occurredAt),
        `Tela: ${entry.screen}`,
        `Ação: ${entry.action}`,
        entry.message,
        ...(entry.stack ? [entry.stack] : []),
        `Versão: ${entry.appVersion}`,
      ].join('\n'),
    )
    .join('\n\n');
}
