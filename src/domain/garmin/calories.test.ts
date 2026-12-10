import { averageLabel, daysCount, noDataText, weekCalories, type CaloriesDay } from './calories';
import { groupThousands } from './text';

const day = (date: string, total: number | null, active = 300): CaloriesDay => ({
  date,
  caloriesTotal: total,
  caloriesActive: total === null ? null : active,
  caloriesResting: total === null ? null : total - active,
});

const TODAY = '2026-12-10';
const days = [
  day('2026-12-04', 2650),
  day('2026-12-05', 2780),
  day('2026-12-06', 2560),
  day('2026-12-07', 2900),
  day('2026-12-08', 2490),
  day('2026-12-09', 2710),
  day(TODAY, 1400, 120),
];
const trained = new Set([
  '2026-12-04',
  '2026-12-05',
  '2026-12-07',
  '2026-12-08',
  '2026-12-09',
  TODAY,
]);

describe('weekCalories', () => {
  it('averages the six ended days, today left out', () => {
    const week = weekCalories(days, trained, TODAY);
    expect(week.rows.map((row) => row.label)).toEqual([
      'hoje',
      'qua',
      'ter',
      'seg',
      'dom',
      'sáb',
      'sex',
    ]);
    expect(week.average).toEqual({ value: 2682, days: 6 });
    expect(week.training).toEqual({ value: 2706, days: 5 });
    expect(week.resting).toEqual({ value: 2560, days: 1 });
    expect(averageLabel(6)).toBe('Média de 6 dias');
    expect(daysCount(1)).toBe('1 dia');
    expect(groupThousands(2682)).toBe('2.682');
    expect(groupThousands(318)).toBe('318');
  });

  it('keeps a day with no data out of the averages', () => {
    const week = weekCalories(
      [...days.filter((d) => d.date !== '2026-12-06'), day('2026-12-06', null)],
      trained,
      TODAY,
    );
    expect(week.rows.find((row) => row.date === '2026-12-06')?.total).toBeNull();
    expect(week.average?.days).toBe(5);
    expect(week.resting).toBeNull();
    const sunday = week.rows.find((row) => row.date === '2026-12-06')!;
    expect(sunday.pending).toBe(false);
    expect(noDataText(sunday, TODAY)).toBe(
      'Sem dados no domingo, 06/12: o relógio não foi usado. As médias contam só os dias com dados.',
    );
  });

  it('says "ainda" for days with nothing newer than them, today included', () => {
    const week = weekCalories(
      days.filter((d) => d.date < '2026-12-08'),
      trained,
      TODAY,
    );
    const row = (date: string) => week.rows.find((r) => r.date === date)!;
    expect(row(TODAY).pending).toBe(true);
    expect(row('2026-12-09').pending).toBe(true);
    expect(row('2026-12-08').pending).toBe(true);
    expect(row('2026-12-07').pending).toBe(false);
    expect(noDataText(row(TODAY), TODAY)).toBe('Sem dados hoje ainda.');
    expect(noDataText(row('2026-12-09'), TODAY)).toBe('Sem dados na quarta, 09/12 ainda.');
    const saturday = weekCalories([], new Set(), '2026-12-07').rows.find(
      (r) => r.date === '2026-12-05',
    )!;
    expect(noDataText(saturday, '2026-12-07')).toBe('Sem dados no sábado, 05/12 ainda.');
  });

  it('stops saying "ainda" for a day once a newer day has data', () => {
    const week = weekCalories(
      days.filter((d) => d.date !== '2026-12-09'),
      trained,
      TODAY,
    );
    const wednesday = week.rows.find((r) => r.date === '2026-12-09')!;
    expect(wednesday.pending).toBe(false);
    expect(
      noDataText(wednesday, TODAY).endsWith(
        'o relógio não foi usado. As médias contam só os dias com dados.',
      ),
    ).toBe(true);
  });

  it('has no rest-day average when every day had a workout', () => {
    const all = new Set(days.map((d) => d.date));
    const week = weekCalories(days, all, TODAY);
    expect(week.training?.days).toBe(6);
    expect(week.resting).toBeNull();
  });

  it('averages a single day of data', () => {
    const week = weekCalories([day('2026-12-09', 2500), day(TODAY, 900)], new Set(), TODAY);
    expect(week.average).toEqual({ value: 2500, days: 1 });
    expect(week.training).toBeNull();
  });
});
