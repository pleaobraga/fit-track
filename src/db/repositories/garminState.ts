import { eq, like } from 'drizzle-orm';

import {
  KEY_VALIDITIES,
  type HeartRateZones,
  type KeyValidity,
  type SyncReason,
} from '@/domain/garmin/types';

import { settings } from '../schema';
import type { Db } from '../types';

/**
 * The state of the connection to Garmin, kept in `settings` rows whose keys start with
 * `garmin.`. The key itself is never here: it lives in the keystore (`src/garmin/keyStore.ts`).
 */
export type GarminState = {
  /** When "Ligar ao Garmin" was accepted. */
  connectedAt: number | null;
  /** The end of the last sync that worked. */
  lastOkAt: number | null;
  /** The start of the last sync, whether it worked or not. */
  lastTryAt: number | null;
  lastReason: SyncReason | null;
  /** The first day the stored watch data covers, yyyy-mm-dd. */
  storedFrom: string | null;
  zones: HeartRateZones | null;
  /** The validity he chose when connecting, in days. */
  validityDays: KeyValidity | null;
  /** The last day the key is valid, worked out from the validity, yyyy-mm-dd. */
  keyEndsOn: string | null;
};

const PREFIX = 'garmin.';

const EMPTY: GarminState = {
  connectedAt: null,
  lastOkAt: null,
  lastTryAt: null,
  lastReason: null,
  storedFrom: null,
  zones: null,
  validityDays: null,
  keyEndsOn: null,
};

const REASONS: SyncReason[] = ['ok', 'offline', 'refused', 'limited', 'unexpected'];
const DAY = /^\d{4}-\d{2}-\d{2}$/;

function number(text: string): number | null {
  const value = Number(text);
  return Number.isFinite(value) ? value : null;
}

function zones(text: string): HeartRateZones | null {
  try {
    const value: unknown = JSON.parse(text);
    if (typeof value !== 'object' || value === null) return null;
    const { floors, maxHr } = value as { floors?: unknown; maxHr?: unknown };
    if (!Array.isArray(floors) || floors.length !== 5) return null;
    if (!floors.every((floor) => typeof floor === 'number' && Number.isFinite(floor))) return null;
    return {
      floors: floors as HeartRateZones['floors'],
      maxHr: typeof maxHr === 'number' && Number.isFinite(maxHr) ? maxHr : null,
    };
  } catch {
    return null;
  }
}

/** Reads one stored value; anything unreadable is left out (null). */
function parse<K extends keyof GarminState>(key: K, text: string): GarminState[K] | null {
  switch (key) {
    case 'connectedAt':
    case 'lastOkAt':
    case 'lastTryAt':
      return number(text) as GarminState[K];
    case 'lastReason':
      return (REASONS.includes(text as SyncReason) ? text : null) as GarminState[K];
    case 'storedFrom':
    case 'keyEndsOn':
      return (DAY.test(text) ? text : null) as GarminState[K];
    case 'zones':
      return zones(text) as GarminState[K];
    case 'validityDays': {
      const value = number(text);
      return (KEY_VALIDITIES.includes(value as KeyValidity) ? value : null) as GarminState[K];
    }
    default:
      return null;
  }
}

function serialize(value: GarminState[keyof GarminState]): string {
  return typeof value === 'object' ? JSON.stringify(value) : String(value);
}

export function getGarminState(db: Db): GarminState {
  const rows = db
    .select()
    .from(settings)
    .where(like(settings.key, `${PREFIX}%`))
    .all();
  const state: GarminState = { ...EMPTY };
  for (const row of rows) {
    const key = row.key.slice(PREFIX.length) as keyof GarminState;
    if (!(key in EMPTY)) continue;
    (state as Record<keyof GarminState, unknown>)[key] = parse(key, row.value);
  }
  return state;
}

/** Writes the keys present in `patch`; a key set to null is removed. */
export function updateGarminState(db: Db, patch: Partial<GarminState>): void {
  const now = Date.now();
  db.transaction((tx) => {
    for (const key of Object.keys(patch) as (keyof GarminState)[]) {
      if (!(key in EMPTY)) continue;
      const value = patch[key];
      if (value === undefined) continue;
      const row = `${PREFIX}${key}`;
      if (value === null) {
        tx.delete(settings).where(eq(settings.key, row)).run();
        continue;
      }
      const text = serialize(value);
      tx.insert(settings)
        .values({ key: row, value: text, createdAt: now, updatedAt: now })
        .onConflictDoUpdate({ target: settings.key, set: { value: text, updatedAt: now } })
        .run();
    }
  });
}

/** Forgets the connection ("Desligar do Garmin"). The watch data in its tables stays. */
export function clearGarminState(db: Db): void {
  db.delete(settings)
    .where(like(settings.key, `${PREFIX}%`))
    .run();
}
