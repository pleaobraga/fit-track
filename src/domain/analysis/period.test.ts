import { inPeriod, PERIOD_OPTIONS, periodStart } from './period';

describe('periodStart', () => {
  it('goes back the same day of the month', () => {
    expect(periodStart('1m', '2026-12-01')).toBe('2026-11-01');
    expect(periodStart('3m', '2026-12-01')).toBe('2026-09-01');
    expect(periodStart('6m', '2026-12-01')).toBe('2026-06-01');
    expect(periodStart('6m', '2026-03-10')).toBe('2025-09-10');
  });

  it('falls on the last day of a month that is shorter', () => {
    expect(periodStart('1m', '2026-03-31')).toBe('2026-02-28');
    expect(periodStart('1m', '2028-03-31')).toBe('2028-02-29');
  });

  it('has no start for everything', () => {
    expect(periodStart('all', '2026-12-01')).toBeNull();
  });
});

describe('inPeriod', () => {
  it('includes the first day of the period and leaves out the day before', () => {
    expect(inPeriod('2026-09-01', '3m', '2026-12-01')).toBe(true);
    expect(inPeriod('2026-08-31', '3m', '2026-12-01')).toBe(false);
    expect(inPeriod('2026-12-01', '1m', '2026-12-01')).toBe(true);
  });

  it('includes every date for everything', () => {
    expect(inPeriod('2001-01-01', 'all', '2026-12-01')).toBe(true);
  });
});

describe('PERIOD_OPTIONS', () => {
  it('lists the four periods in order, with their labels', () => {
    expect(PERIOD_OPTIONS).toEqual([
      { value: '1m', label: '1 mês' },
      { value: '3m', label: '3 meses' },
      { value: '6m', label: '6 meses' },
      { value: 'all', label: 'Tudo' },
    ]);
  });
});
