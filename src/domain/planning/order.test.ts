import { byNextDate } from './order';

describe('byNextDate', () => {
  it('puts the closest next day first, keeps the given order on ties and leaves an unknown day last', () => {
    const options = [
      { routineId: 'a' },
      { routineId: 'b' },
      { routineId: 'c' },
      { routineId: 'd' },
    ];
    const nextDates = { a: '2026-12-10', b: '2026-12-08', d: '2026-12-08' };

    expect(byNextDate(options, nextDates).map((option) => option.routineId)).toEqual([
      'b',
      'd',
      'a',
      'c',
    ]);
  });
});
