import { dailyTryDue, rangesToFetch, windows } from './syncPlan';

describe('the windows of a request', () => {
  it('cuts a range into pieces of at most 31 days', () => {
    expect(windows({ from: '2026-10-01', to: '2026-12-09' })).toEqual([
      { from: '2026-10-01', to: '2026-10-31' },
      { from: '2026-11-01', to: '2026-12-01' },
      { from: '2026-12-02', to: '2026-12-09' },
    ]);
    expect(windows({ from: '2026-12-09', to: '2026-12-09' })).toEqual([
      { from: '2026-12-09', to: '2026-12-09' },
    ]);
  });
});

describe('what a sync asks for', () => {
  it('asks from the first workout on a first sync, and nothing earlier', () => {
    expect(
      rangesToFetch({
        firstWorkoutDate: '2026-11-30',
        storedFrom: null,
        lastSyncDate: null,
        today: '2026-12-10',
      }),
    ).toEqual([{ from: '2026-11-30', to: '2026-12-10' }]);
  });

  it('asks only today with no workout', () => {
    expect(
      rangesToFetch({
        firstWorkoutDate: null,
        storedFrom: null,
        lastSyncDate: null,
        today: '2026-12-10',
      }),
    ).toEqual([{ from: '2026-12-10', to: '2026-12-10' }]);
  });

  it('asks the last 3 days again after a sync, not further', () => {
    expect(
      rangesToFetch({
        firstWorkoutDate: '2026-11-01',
        storedFrom: '2026-11-01',
        lastSyncDate: '2026-12-10',
        today: '2026-12-10',
      }),
    ).toEqual([{ from: '2026-12-07', to: '2026-12-10' }]);
  });

  it('asks from 3 days before the last sync when days went by', () => {
    expect(
      rangesToFetch({
        firstWorkoutDate: '2026-11-01',
        storedFrom: '2026-11-01',
        lastSyncDate: '2026-12-02',
        today: '2026-12-10',
      }),
    ).toEqual([{ from: '2026-11-29', to: '2026-12-10' }]);
  });

  it('asks the days now missing when the first workout moved back', () => {
    expect(
      rangesToFetch({
        firstWorkoutDate: '2026-11-20',
        storedFrom: '2026-12-01',
        lastSyncDate: '2026-12-10',
        today: '2026-12-10',
      }),
    ).toEqual([
      { from: '2026-11-20', to: '2026-11-30' },
      { from: '2026-12-07', to: '2026-12-10' },
    ]);
  });

  it('never reaches before the first workout, even for the 3 days again', () => {
    expect(
      rangesToFetch({
        firstWorkoutDate: '2026-12-09',
        storedFrom: '2026-12-09',
        lastSyncDate: '2026-12-10',
        today: '2026-12-10',
      }),
    ).toEqual([{ from: '2026-12-09', to: '2026-12-10' }]);
  });
});

describe('the try of the day', () => {
  const at = (day: number, hour: number) => new Date(2026, 11, day, hour, 0).getTime();

  it('is due with no try yet, not again the same day, and again after midnight', () => {
    expect(dailyTryDue({ lastTryAt: null, now: at(10, 8), refused: false })).toBe(true);
    expect(dailyTryDue({ lastTryAt: at(10, 8), now: at(10, 22), refused: false })).toBe(false);
    expect(dailyTryDue({ lastTryAt: at(10, 23), now: at(11, 0), refused: false })).toBe(true);
  });

  it('makes no try while the key is refused: it could only fail', () => {
    expect(dailyTryDue({ lastTryAt: null, now: at(10, 8), refused: true })).toBe(false);
    expect(dailyTryDue({ lastTryAt: at(9, 8), now: at(10, 8), refused: true })).toBe(false);
  });
});
