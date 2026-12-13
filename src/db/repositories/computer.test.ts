import { settings } from '../schema';
import { createTestDb } from '../testing/createTestDb';
import {
  DATA_IDENTITY_KEY,
  getDataIdentity,
  getSentToComputerAt,
  recordSentToComputer,
} from './computer';

describe('computer repository', () => {
  it('makes the identity of the data once and keeps it', () => {
    const db = createTestDb();
    const first = getDataIdentity(db);
    expect(first).toMatch(/^[0-9a-f-]{36}$/);
    expect(getDataIdentity(db)).toBe(first);
  });

  it('replaces a kept identity that is not one', () => {
    const db = createTestDb();
    const now = Date.now();
    db.insert(settings)
      .values({ key: DATA_IDENTITY_KEY, value: 'x', createdAt: now, updatedAt: now })
      .run();
    expect(getDataIdentity(db)).toMatch(/^[0-9a-f-]{36}$/);
  });

  it('remembers when a copy last reached a computer', () => {
    const db = createTestDb();
    expect(getSentToComputerAt(db)).toBeNull();
    recordSentToComputer(db, 1_780_000_000_000);
    expect(getSentToComputerAt(db)).toBe(1_780_000_000_000);
  });
});
