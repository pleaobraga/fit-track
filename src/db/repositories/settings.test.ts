import { createTestDb } from '../testing/createTestDb';
import { settings } from '../schema';
import { getSettings, pauseDefaults, updateSettings } from './settings';

describe('settings repository', () => {
  it('returns the defaults, including the Ocean theme', () => {
    expect(getSettings(createTestDb())).toEqual({
      secondsPerSet: 60,
      defaultRestSeconds: 120,
      loadStepGrams: 2500,
      theme: 'ocean',
      restPauseSeconds: 15,
      myoRepsSeconds: 10,
      clusterSeconds: 20,
    });
  });

  it('stores the short pause of each technique and falls back outside 5 s to 2 min', () => {
    const db = createTestDb();
    updateSettings(db, { restPauseSeconds: 25, myoRepsSeconds: 3, clusterSeconds: 600 });
    expect(getSettings(db)).toMatchObject({
      restPauseSeconds: 25,
      myoRepsSeconds: 10,
      clusterSeconds: 20,
    });
    expect(pauseDefaults(getSettings(db))).toEqual({ rest_pause: 25, myo_reps: 10, cluster: 20 });
  });

  it('persists a change', () => {
    const db = createTestDb();
    updateSettings(db, { loadStepGrams: 1000, theme: 'classic' });
    expect(getSettings(db)).toEqual({
      secondsPerSet: 60,
      defaultRestSeconds: 120,
      loadStepGrams: 1000,
      theme: 'classic',
      restPauseSeconds: 15,
      myoRepsSeconds: 10,
      clusterSeconds: 20,
    });
  });

  it('updates only the keys in the patch and can change a key again', () => {
    const db = createTestDb();
    updateSettings(db, { secondsPerSet: 45 });
    updateSettings(db, { defaultRestSeconds: 90 });
    updateSettings(db, { secondsPerSet: 50 });
    expect(getSettings(db)).toEqual({
      secondsPerSet: 50,
      defaultRestSeconds: 90,
      loadStepGrams: 2500,
      theme: 'ocean',
      restPauseSeconds: 15,
      myoRepsSeconds: 10,
      clusterSeconds: 20,
    });
    expect(db.select().from(settings).all()).toHaveLength(2);
  });

  it('keeps createdAt and bumps updatedAt when a key changes again', () => {
    const db = createTestDb();
    updateSettings(db, { secondsPerSet: 45 });
    const [first] = db.select().from(settings).all();
    updateSettings(db, { secondsPerSet: 50 });
    const [second] = db.select().from(settings).all();
    expect(second?.createdAt).toBe(first?.createdAt);
    expect(second?.updatedAt).toBeGreaterThanOrEqual(first?.updatedAt ?? 0);
  });

  it('ignores unknown keys and falls back to the default for invalid values', () => {
    const db = createTestDb();
    const now = Date.now();
    db.insert(settings)
      .values([
        { key: 'somethingElse', value: '7', createdAt: now, updatedAt: now },
        { key: 'secondsPerSet', value: 'abc', createdAt: now, updatedAt: now },
        { key: 'theme', value: 'neon-pink', createdAt: now, updatedAt: now },
      ])
      .run();
    expect(getSettings(db)).toEqual({
      secondsPerSet: 60,
      defaultRestSeconds: 120,
      loadStepGrams: 2500,
      theme: 'ocean',
      restPauseSeconds: 15,
      myoRepsSeconds: 10,
      clusterSeconds: 20,
    });
  });
});
