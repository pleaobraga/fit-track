import {
  scoreLevel,
  scoreWord,
  sevenNights,
  sleepDuration,
  stageShares,
  stagesOf,
  type SleepNight,
} from './sleep';

function night(date: string, hours: number, score: number | null): SleepNight {
  return {
    date,
    startedAt: null,
    endedAt: null,
    sleepSeconds: hours * 3600,
    deepSeconds: 5280,
    lightSeconds: 12000,
    remSeconds: 6240,
    awakeSeconds: 1200,
    score,
    scoreKey: null,
  };
}

describe('sleep', () => {
  it('writes the duration as drawn', () => {
    expect(sleepDuration(7 * 3600 + 12 * 60)).toBe('7 h 12');
    expect(sleepDuration(3600 + 5 * 60)).toBe('1 h 05');
    expect(sleepDuration(7 * 3600)).toBe('7 h');
    expect(sleepDuration(20 * 60)).toBe('20 min');
  });

  it('says the score in Portuguese and colours it by step', () => {
    expect(scoreWord('GOOD')).toBe('boa');
    expect(scoreWord('FAIR')).toBe('razoável');
    expect(scoreWord('SOMETHING_NEW')).toBeNull();
    expect(scoreWord(null)).toBeNull();
    expect([scoreLevel(80), scoreLevel(79), scoreLevel(60), scoreLevel(59)]).toEqual([
      'good',
      'fair',
      'fair',
      'poor',
    ]);
  });

  it('gives the four stages shares that add up to the whole', () => {
    const shares = stageShares(stagesOf(night('2026-12-10', 7, 82)));
    expect(shares).toHaveLength(4);
    expect(shares.reduce((a, b) => a + b, 0)).toBeCloseTo(1);
    expect(
      stagesOf({
        ...night('2026-12-10', 7, 82),
        deepSeconds: null,
        lightSeconds: null,
        remSeconds: null,
        awakeSeconds: null,
      }),
    ).toEqual([]);
  });

  it('draws seven days ending today, a day with no night included', () => {
    const bars = sevenNights(
      [night('2026-12-10', 7.2, 82), night('2026-12-08', 6, null)],
      new Set(['2026-12-08']),
      '2026-12-10',
    );
    expect(bars.map((bar) => bar.weekday)).toEqual([
      'sex',
      'sáb',
      'dom',
      'seg',
      'ter',
      'qua',
      'qui',
    ]);
    expect(bars[6]).toMatchObject({ hours: 7.2, score: 82, isToday: true, trained: false });
    expect(bars[4]).toMatchObject({ hours: 6, score: null, trained: true });
    expect(bars[5]).toMatchObject({ hours: null, score: null });
  });
});
