import { useCallback, useEffect, useState } from 'react';

import { useDb } from '@/db/DbProvider';
import { getGarminState, type GarminState } from '@/db/repositories/garminState';
import type { SyncReason } from '@/domain/garmin/types';
import { reportError } from '@/errors/reportError';

import { createGarminClient } from './client';
import { notifyGarminChanged, useReloadOnGarminChanged } from './garminEvents';
import { readKey } from './keyStore';
import { isSyncRunning, requestSync } from './sync';

/** One client for the app, so the gap between requests holds across syncs. */
let loudClient: ReturnType<typeof createGarminClient> | null = null;
let quietClient: ReturnType<typeof createGarminClient> | null = null;

function clientFor(quiet: boolean) {
  if (quiet) {
    quietClient ??= createGarminClient();
    return quietClient;
  }
  loudClient ??= createGarminClient({
    onUnexpected: (error) => reportError(error, { screen: 'garmin', action: 'sync' }),
  });
  return loudClient;
}

/** Whether a key is stored; null while the keystore is being read. */
let knownConnected: boolean | null = null;

/** Tells the screens the key was saved or deleted. */
export function setGarminConnected(connected: boolean): void {
  knownConnected = connected;
  notifyGarminChanged();
}

export type GarminView = GarminState & {
  /** Whether a key is stored; null until the keystore answered. */
  connected: boolean | null;
  running: boolean;
  /**
   * Starts a sync, or joins the one running. With no key it does nothing. `quiet` is the try of
   * the day: an unexpected answer is not reported.
   */
  syncNow: (options?: { quiet?: boolean }) => Promise<SyncReason | null>;
};

export function useGarminState(): GarminView {
  const db = useDb();
  const [state, setState] = useState<GarminState>(() => getGarminState(db));
  const [connected, setConnected] = useState<boolean | null>(knownConnected);
  const [running, setRunning] = useState(isSyncRunning());

  const reload = useCallback(() => {
    setState(getGarminState(db));
    setRunning(isSyncRunning());
    if (knownConnected !== null) setConnected(knownConnected);
  }, [db]);
  useReloadOnGarminChanged(reload);

  useEffect(() => {
    if (knownConnected !== null) return;
    let alive = true;
    void readKey()
      .then((key) => {
        knownConnected = key !== null;
        if (alive) setConnected(knownConnected);
      })
      .catch(() => {
        if (alive) setConnected(false);
      });
    return () => {
      alive = false;
    };
  }, []);

  const syncNow = useCallback(
    (options?: { quiet?: boolean }) =>
      requestSync(db, { readKey, client: clientFor(options?.quiet === true) }),
    [db],
  );

  return { ...state, connected, running, syncNow };
}

/** For tests: forget what is known about the keystore. */
export function resetGarminConnectedForTests(): void {
  knownConnected = null;
}
