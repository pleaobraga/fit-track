import {
  averageOfDays,
  axisDates,
  bandWord,
  historyDay,
  isHistoryMetric,
  lineSegments,
  periodAverageLabel,
  periodDates,
  seriesOn,
  xPositions,
} from './history';

const TODAY = '2026-12-10';

describe('history', () => {
  it('gives the days of each period, ending today', () => {
    expect(periodDates(TODAY, 7, '2026-01-01')).toHaveLength(7);
    expect(periodDates(TODAY, 30, '2026-01-01')[0]).toBe('2026-11-11');
    expect(periodDates(TODAY, 90, '2026-01-01')).toHaveLength(90);
    expect(periodAverageLabel('90')).toBe('Média de 3 meses');
  });

  it('never goes before the first workout, even in a longer period', () => {
    const dates = periodDates(TODAY, 90, '2026-12-01');
    expect(dates[0]).toBe('2026-12-01');
    expect(dates).toHaveLength(10);
  });

  it('leaves a hole for a day with no value, and averages only the days with one', () => {
    const dates = ['2026-12-08', '2026-12-09', '2026-12-10'];
    const values = seriesOn(
      dates,
      new Map([
        ['2026-12-08', 40],
        ['2026-12-10', 50],
      ]),
    );
    expect(values).toEqual([40, null, 50]);
    expect(averageOfDays(values)).toBe(45);
    const segments = lineSegments(values, xPositions(3, 100));
    expect(segments).toEqual([[{ x: 0, value: 40 }], [{ x: 100, value: 50 }]]);
  });

  it('says below, above or normal, the edges inside the band', () => {
    expect(bandWord(41, 41, 49)).toBe('no normal');
    expect(bandWord(49, 41, 49)).toBe('no normal');
    expect(bandWord(40, 41, 49)).toBe('abaixo');
    expect(bandWord(50, 41, 49)).toBe('acima');
    expect(bandWord(45, null, 49)).toBeNull();
  });

  it('places a single point in the middle', () => {
    expect(xPositions(1, 100)).toEqual([50]);
    expect(axisDates(['2026-12-10'], TODAY)).toEqual(['hoje', 'hoje']);
  });

  it('writes the days of the list and of the axis', () => {
    expect(historyDay('2026-12-10', TODAY)).toBe('qui, 10/12');
    expect(historyDay('2026-12-10', TODAY, true)).toBe('hoje, 10/12');
    expect(axisDates(periodDates(TODAY, 30, '2026-01-01'), TODAY)).toEqual([
      '11/11',
      '25/11',
      'hoje',
    ]);
    expect(isHistoryMetric('hrv')).toBe(true);
    expect(isHistoryMetric('steps')).toBe(false);
  });
});
