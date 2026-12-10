import { useCallback, useEffect, useState } from 'react';

import { useDb } from '@/db/DbProvider';
import { getGarminState, type GarminState } from '@/db/repositories/garminState';
import type { SyncReason } from '@/domain/garmin/types';
import { reportError } from '@/errors/reportError';

import { createGarminClient, type GarminSession } from './client';
import { notifyGarminChanged, useReloadOnGarminChanged } from './garminEvents';
import { readKey } from './keyStore';
import { isSyncRunning, requestSync } from './sync';

type ClientOptions = NonNullable<Parameters<typeof createGarminClient>[0]>;

/** Options every client gets; tests take the one-second gap out here. */
let baseOptions: ClientOptions = {};

/** One client for the app, so the gap between requests holds across syncs. */
let loudClient: ReturnType<typeof createGarminClient> | null = null;
let quietClient: ReturnType<typeof createGarminClient> | null = null;

function clientFor(quiet: boolean) {
  if (quiet) {
    quietClient ??= createGarminClient(baseOptions);
    return quietClient;
  }
  loudClient ??= createGarminClient({
    ...baseOptions,
    onUnexpected: (error) => reportError(error, { screen: 'garmin', action: 'sync' }),
  });
  return loudClient;
}

/** The app's client, the one a tap uses: a new key is checked with it, so the gap holds. */
export function appGarminClient(): ReturnType<typeof createGarminClient> {
  return clientFor(false);
}

/** For tests: clients without the gap between requests. */
export function setFastGarminClientsForTests(): void {
  baseOptions = { wait: async () => undefined };
  loudClient = null;
  quietClient = null;
}

/** Whether a key is stored; null while the keystore is being read. */
let knownConnected: boolean | null = null;

/** Tells the screens the key was saved or deleted. */
export function setGarminConnected(connected: boolean): void {
  knownConnected = connected;
  notifyGarminChanged();
}

/** Reads the keystore once for the whole app. */
function useKnownConnected(): boolean | null {
  const [connected, setConnected] = useState<boolean | null>(knownConnected);
  useReloadOnGarminChanged(
    useCallback(() => {
      if (knownConnected !== null) setConnected(knownConnected);
    }, []),
  );
  useEffect(() => {
    if (knownConnected !== null) return undefined;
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
  return connected;
}

/**
 * Whether a Garmin key is stored, for places outside the database provider (the tab bar).
 * Null while the keystore is being read.
 */
export function useGarminConnected(): boolean | null {
  return useKnownConnected();
}

export type GarminView = GarminState & {
  /** Whether a key is stored; null until the keystore answered. */
  connected: boolean | null;
  running: boolean;
  /**
   * Starts a sync, or joins the one running. With no key it does nothing. `quiet` is the try of
   * the day: an unexpected answer is not reported.
   */
  syncNow: (options?: { quiet?: boolean; session?: GarminSession }) => Promise<SyncReason | null>;
};

export function useGarminState(): GarminView {
  const db = useDb();
  const [state, setState] = useState<GarminState>(() => getGarminState(db));
  const connected = useKnownConnected();
  const [running, setRunning] = useState(isSyncRunning());

  const reload = useCallback(() => {
    setState(getGarminState(db));
    setRunning(isSyncRunning());
  }, [db]);
  useReloadOnGarminChanged(reload);

  const syncNow = useCallback(
    (options?: { quiet?: boolean; session?: GarminSession }) =>
      requestSync(db, {
        readKey,
        client: clientFor(options?.quiet === true),
        session: options?.session,
        // The try of the day stays quiet; a tap's sync tells the error log.
        onError:
          options?.quiet === true
            ? undefined
            : (error) => reportError(error, { screen: 'garmin', action: 'sync' }),
      }),
    [db],
  );

  return { ...state, connected, running, syncNow };
}

/** For tests: forget what is known about the keystore. */
export function resetGarminConnectedForTests(): void {
  knownConnected = null;
}
