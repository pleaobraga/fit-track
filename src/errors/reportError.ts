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
  console.error(error);
  const sink = currentSink;
  if (sink === null) return;
  try {
    let entry: ErrorEntry;
    try {
      entry = recordError(sink.db, error, context);
    } catch (writeFailure) {
      console.error(writeFailure);
      entry = createErrorEntry(error, context);
    }
    sink.showError(entry);
  } catch (failure) {
    console.error(failure);
  }
}
