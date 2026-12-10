import { sql } from 'drizzle-orm';

import { createTestDb } from '../testing/createTestDb';
import { clearGarminState, getGarminState, updateGarminState } from './garminState';
import { getSettings, updateSettings } from './settings';

const zones = {
  floors: [93, 111, 130, 148, 167] as [number, number, number, number, number],
  maxHr: 185,
};

describe('the Garmin connection state', () => {
  it('is empty on a phone that never connected', () => {
    expect(getGarminState(createTestDb())).toEqual({
      connectedAt: null,
      lastOkAt: null,
      lastTryAt: null,
      lastReason: null,
      storedFrom: null,
      zones: null,
      validityDays: null,
      keyEndsOn: null,
    });
  });

  it('reads back what was written, and removes a key set to null', () => {
    const db = createTestDb();
    updateGarminState(db, {
      connectedAt: 1000,
      lastOkAt: 2000,
      lastTryAt: 1500,
      lastReason: 'ok',
      storedFrom: '2026-11-30',
      zones,
      validityDays: 365,
      keyEndsOn: '2027-12-10',
    });
    expect(getGarminState(db)).toEqual({
      connectedAt: 1000,
      lastOkAt: 2000,
      lastTryAt: 1500,
      lastReason: 'ok',
      storedFrom: '2026-11-30',
      zones,
      validityDays: 365,
      keyEndsOn: '2027-12-10',
    });
    updateGarminState(db, { lastReason: 'refused', lastOkAt: null });
    expect(getGarminState(db)).toMatchObject({
      lastReason: 'refused',
      lastOkAt: null,
      connectedAt: 1000,
    });
  });

  it('leaves out a stored value it cannot read', () => {
    const db = createTestDb();
    const now = Date.now();
    for (const [key, value] of [
      ['garmin.lastReason', 'sleepy'],
      ['garmin.validityDays', '45'],
      ['garmin.zones', '{"floors":[1,2]}'],
      ['garmin.storedFrom', 'ontem'],
    ]) {
      db.run(
        sql`INSERT INTO settings (key, value, created_at, updated_at) VALUES (${key}, ${value}, ${now}, ${now})`,
      );
    }
    expect(getGarminState(db)).toMatchObject({
      lastReason: null,
      validityDays: null,
      zones: null,
      storedFrom: null,
    });
  });

  it('does not disturb the app settings, and clearing removes only its own rows', () => {
    const db = createTestDb();
    updateSettings(db, { secondsPerSet: 75 });
    updateGarminState(db, { connectedAt: 1000, zones });
    expect(getSettings(db).secondsPerSet).toBe(75);

    clearGarminState(db);

    expect(getGarminState(db).connectedAt).toBeNull();
    expect(getSettings(db).secondsPerSet).toBe(75);
  });
});
