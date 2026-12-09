import { estimateSeconds, estimateWorkoutSeconds, formatEstimate, formatMinutes } from './estimate';
import { applyParts } from '@/domain/techniques/ops';

describe('estimateSeconds', () => {
  it('adds the set time and the rests between sets (90 s rest)', () => {
    expect(estimateSeconds(20, 60, 90)).toBe(2910);
  });

  it('adds the set time and the rests between sets (120 s rest)', () => {
    expect(estimateSeconds(20, 60, 120)).toBe(3480);
  });

  it('is zero without sets', () => {
    expect(estimateSeconds(0, 60, 120)).toBe(0);
  });

  it('has no rest with a single set', () => {
    expect(estimateSeconds(1, 60, 120)).toBe(60);
  });
});

describe('formatMinutes', () => {
  it('rounds to the nearest minute', () => {
    expect(formatMinutes(2910)).toBe('49 min');
    expect(formatMinutes(3480)).toBe('58 min');
  });

  it('shows at least 1 min when there is some time', () => {
    expect(formatMinutes(20)).toBe('1 min');
  });

  it('shows 0 min when there is no time', () => {
    expect(formatMinutes(0)).toBe('0 min');
  });
});

describe('formatEstimate', () => {
  it('keeps minutes under an hour, rounded, at least 1 with some time', () => {
    expect(formatEstimate(0)).toBe('0 min');
    expect(formatEstimate(30)).toBe('1 min');
    expect(formatEstimate(49 * 60)).toBe('49 min');
    expect(formatEstimate(59 * 60 + 29)).toBe('59 min');
  });

  it('writes an hour or more in hours and minutes, after rounding to the minute', () => {
    expect(formatEstimate(59 * 60 + 30)).toBe('1 h');
    expect(formatEstimate(60 * 60)).toBe('1 h');
    expect(formatEstimate(75 * 60)).toBe('1 h 15 min');
    expect(formatEstimate(76_920)).toBe('21 h 22 min');
  });

  it('leaves formatMinutes, the time of a workout, in minutes', () => {
    expect(formatMinutes(75 * 60)).toBe('75 min');
  });
});

describe('estimateWorkoutSeconds', () => {
  const options = {
    secondsPerSet: 60,
    restSeconds: 90,
    pauses: { rest_pause: 15, myo_reps: 10, cluster: 20 },
  };
  const plain = (count: number) => ({ sets: Array.from({ length: count }, () => ({})) });

  it('equals estimateSeconds for a list with no technique and no group', () => {
    expect(estimateWorkoutSeconds([plain(3), plain(4), plain(2)], options)).toBe(
      estimateSeconds(9, 60, 90),
    );
    expect(estimateWorkoutSeconds([], options)).toBe(0);
  });

  it('adds two short pauses for a rest-pause set of three parts', () => {
    const technique = applyParts(null, 'rest_pause', {
      plannedLoadGrams: 60000,
      plannedReps: 10,
      loadGrams: null,
      reps: null,
    });
    const list = [{ sets: [{}, { technique }] }];
    expect(estimateWorkoutSeconds(list, options)).toBe(estimateSeconds(2, 60, 90) + 2 * 15);
  });

  it('adds no pause for a drop set', () => {
    const technique = applyParts(null, 'drop_set', {
      plannedLoadGrams: 60000,
      plannedReps: 10,
      loadGrams: null,
      reps: null,
    });
    expect(estimateWorkoutSeconds([{ sets: [{ technique }] }], options)).toBe(60);
  });

  it('rests a bi-set of 4 rounds 3 times, not 7', () => {
    const group = { key: 1 };
    const list = [
      { ...plain(4), group },
      { ...plain(4), group },
    ];
    expect(estimateWorkoutSeconds(list, options)).toBe(8 * 60 + 3 * 90);
    // and a lone exercise after it: one rest between them
    expect(estimateWorkoutSeconds([...list, plain(2)], options)).toBe(10 * 60 + (3 + 1 + 1) * 90);
  });
});
