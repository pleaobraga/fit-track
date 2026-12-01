import { isPastEntry } from './pastEntry';

describe('isPastEntry', () => {
  it('is false for a workout created on its own day, even at 23:59', () => {
    const createdAt = new Date(2026, 10, 30, 23, 59).getTime();
    expect(isPastEntry({ createdAt, date: '2026-11-30' })).toBe(false);
  });

  it('is false for a workout created just after midnight on its own day', () => {
    const createdAt = new Date(2026, 11, 1, 0, 1).getTime();
    expect(isPastEntry({ createdAt, date: '2026-12-01' })).toBe(false);
  });

  it('is true for a workout created on a later day than its date', () => {
    const createdAt = new Date(2026, 11, 1, 0, 1).getTime();
    expect(isPastEntry({ createdAt, date: '2026-11-30' })).toBe(true);
    expect(isPastEntry({ createdAt: new Date(2026, 11, 5, 9).getTime(), date: '2026-11-28' })).toBe(
      true,
    );
  });
});
