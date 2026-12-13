import { eq } from 'drizzle-orm';

import { newId } from '../ids';
import { settings } from '../schema';
import type { Db } from '../types';

/**
 * Whose data this database holds, for the computer (mockup 286): a random id made once and kept
 * with the data, so a copy sent to a computer says which phone it came from. The site reads the
 * same key (`web/src/data/openCopy.ts`).
 */
export const DATA_IDENTITY_KEY = 'dataIdentity';

/** When a copy last reached a computer ("dados mandados em …", mockup 280 Tela 1). */
export const SENT_TO_COMPUTER_KEY = 'sentToComputerAt';

const IDENTITY = /^[0-9A-Za-z-]{8,64}$/;

function read(db: Db, key: string): string | null {
  return db.select().from(settings).where(eq(settings.key, key)).get()?.value ?? null;
}

function write(db: Db, key: string, value: string): void {
  const now = Date.now();
  db.insert(settings)
    .values({ key, value, createdAt: now, updatedAt: now })
    .onConflictDoUpdate({ target: settings.key, set: { value, updatedAt: now } })
    .run();
}

/** The identity of this database's data, made the first time it is asked for. */
export function getDataIdentity(db: Db): string {
  const kept = read(db, DATA_IDENTITY_KEY);
  if (kept !== null && IDENTITY.test(kept)) return kept;
  const made = newId();
  write(db, DATA_IDENTITY_KEY, made);
  return made;
}

/** When a copy last reached a computer, or null if never. */
export function getSentToComputerAt(db: Db): number | null {
  const value = Number(read(db, SENT_TO_COMPUTER_KEY));
  return Number.isFinite(value) && value > 0 ? value : null;
}

export function recordSentToComputer(db: Db, at: number): void {
  write(db, SENT_TO_COMPUTER_KEY, String(at));
}
