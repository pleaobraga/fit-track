import type { Db } from '../db/types';

import { createErrorEntry, recordError, type ErrorContext, type ErrorEntry } from './errorLog';

export type { ErrorContext };

type ErrorSink = { db: Db; showError: (entry: ErrorEntry) => void };

let currentSink: ErrorSink | null = null;

/**
 * Connects `reportError` to the database and the toast. The provider tree registers it, so
 * `reportError` can be called from anywhere, also outside React. Returns the unregister function.
 */
export function registerErrorSink(sink: ErrorSink): () => void {
  currentSink = sink;
  return () => {
    // A newer registration must survive a late cleanup of an older one.
    if (currentSink === sink) currentSink = null;
  };
}

/**
 * The single path for every error: records it in the local log and shows the error toast.
 * Never throws. Always also logs to the console, so it shows up in `adb logcat` while developing.
 */
export function reportError(error: unknown, context: ErrorContext): void {
  const sink = currentSink;
  const entry = logError(error, context);
  if (sink === null) return;
  try {
    sink.showError(entry);
  } catch (failure) {
    console.error(failure);
  }
}

/**
 * Records an error in the local log with no toast, for a screen that shows its own toast with
 * the entry. Never throws; with no database registered (or a failed write) the entry stays in memory.
 */
export function logError(error: unknown, context: ErrorContext): ErrorEntry {
  console.error(error);
  const sink = currentSink;
  if (sink !== null) {
    try {
      return recordError(sink.db, error, context);
    } catch (writeFailure) {
      console.error(writeFailure);
    }
  }
  return createErrorEntry(error, context);
}
