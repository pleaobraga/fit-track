import { diffWords, vitalsOf, type VitalsDay } from './vitals';

function day(
  date: string,
  battery: number | null,
  hrv: number | null,
  resting: number | null,
  reading: number | null = 1,
): VitalsDay {
  return {
    date,
    bodyBatteryLatest: battery,
    hrvLastNight: hrv,
    restingHr: resting,
    lastReadingAt: reading,
  };
}

const week = [
  day('2026-12-04', 50, 44, 56),
  day('2026-12-05', 60, 46, 55),
  day('2026-12-06', 40, 46, 57),
  day('2026-12-07', 70, 45, 54),
  day('2026-12-08', 60, 47, 55),
  day('2026-12-09', 60, 48, 56),
];

describe('vitalsOf', () => {
  it('shows today against the average of the week', () => {
    const vitals = vitalsOf([...week, day('2026-12-10', 74, 46, 54)], '2026-12-10');
    expect(vitals).toMatchObject({ day: '2026-12-10', late: false });
    // Body Battery: average of 50, 60, 40, 70, 60, 60, 74 is 59.1.
    expect(vitals?.bodyBattery).toMatchObject({ value: 74, diff: 15 });
    expect(vitals?.bodyBattery?.series).toHaveLength(7);
    // HRV: average 46.0, so "na média".
    expect(vitals?.hrv?.diff).toBe(0);
    // Resting: average 55.3, so 1 under.
    expect(vitals?.restingHr?.diff).toBe(-1);
    expect(diffWords(15)).toBe('15 da média');
    expect(diffWords(0)).toBe('na média');
    expect(diffWords(-1)).toBe('1 da média');
  });

  it('shows the last day the watch sent when today has no reading yet', () => {
    const vitals = vitalsOf([...week, day('2026-12-10', null, null, null, null)], '2026-12-10');
    expect(vitals).toMatchObject({ day: '2026-12-09', late: true, readingAt: 1 });
    expect(vitals?.bodyBattery?.value).toBe(60);
    expect(vitalsOf(week, '2026-12-10')?.late).toBe(true);
  });

  it('leaves out a number the day does not have, and gives a one-day series', () => {
    const vitals = vitalsOf([day('2026-12-10', 70, null, 52)], '2026-12-10');
    expect(vitals?.hrv).toBeNull();
    expect(vitals?.bodyBattery).toEqual({ value: 70, series: [70], diff: 0 });
  });

  it('has nothing to show with no day at all', () => {
    expect(vitalsOf([], '2026-12-10')).toBeNull();
    expect(vitalsOf([day('2026-12-10', null, null, null, null)], '2026-12-10')).toBeNull();
  });
});
