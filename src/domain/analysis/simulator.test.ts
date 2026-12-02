import {
  barFraction,
  combinationLetter,
  combinationWork,
  DEFAULT_COMBINATION,
  describeDifference,
  fromLastSession,
  MAX_COMBINATIONS,
  MIN_COMBINATIONS,
  shownBarFraction,
  type Combination,
} from './simulator';
import { formatWork } from './work';

const a: Combination = { sets: 1, reps: 15, loadGrams: 59000 }; // 885 kg
const b: Combination = { sets: 1, reps: 8, loadGrams: 70000 }; // 560 kg
const c: Combination = { sets: 2, reps: 6, loadGrams: 72500 }; // 870 kg
const noLoad: Combination = { sets: 1, reps: 10, loadGrams: 0 };

describe('combination limits and default', () => {
  it('allows two to six combinations', () => {
    expect(MIN_COMBINATIONS).toBe(2);
    expect(MAX_COMBINATIONS).toBe(6);
  });

  it('starts at 1 set of 10 reps with 50 kg', () => {
    expect(DEFAULT_COMBINATION).toEqual({ sets: 1, reps: 10, loadGrams: 50000 });
  });
});

describe('combinationLetter', () => {
  it('names the combinations A, B, C…', () => {
    expect(combinationLetter(0)).toBe('A');
    expect(combinationLetter(1)).toBe('B');
    expect(combinationLetter(2)).toBe('C');
    expect(combinationLetter(25)).toBe('Z');
  });

  it('gives a question mark for an index outside the alphabet', () => {
    expect(combinationLetter(-1)).toBe('?');
    expect(combinationLetter(26)).toBe('?');
    expect(combinationLetter(1.5)).toBe('?');
    expect(combinationLetter(Number.NaN)).toBe('?');
  });
});

describe('combinationWork', () => {
  it('multiplies sets, reps and load', () => {
    expect(formatWork(combinationWork(a))).toBe('885 kg');
    expect(formatWork(combinationWork(b))).toBe('560 kg');
    expect(formatWork(combinationWork(c))).toBe('870 kg');
  });

  it('is 0 when sets, reps or load is 0', () => {
    expect(combinationWork({ sets: 0, reps: 10, loadGrams: 50000 })).toBe(0);
    expect(combinationWork({ sets: 3, reps: 0, loadGrams: 50000 })).toBe(0);
    expect(combinationWork(noLoad)).toBe(0);
  });

  it('is 0 for a number that is not finite or is negative', () => {
    expect(combinationWork({ sets: Number.NaN, reps: 10, loadGrams: 50000 })).toBe(0);
    expect(combinationWork({ sets: 1, reps: Number.POSITIVE_INFINITY, loadGrams: 50000 })).toBe(0);
    expect(combinationWork({ sets: 1, reps: -10, loadGrams: 50000 })).toBe(0);
  });
});

describe('barFraction', () => {
  it('is the work over the largest work of the list', () => {
    expect(barFraction([a, b], 0)).toBe(1);
    expect(barFraction([a, b], 1)).toBeCloseTo(560 / 885);
  });

  it('is 0 when the largest work is 0', () => {
    expect(barFraction([noLoad, { sets: 1, reps: 5, loadGrams: 0 }], 0)).toBe(0);
  });

  it('is 0 for an index outside the list', () => {
    expect(barFraction([a, b], 2)).toBe(0);
    expect(barFraction([a, b], -1)).toBe(0);
    expect(barFraction([a, b], 0.5)).toBe(0);
    expect(barFraction([], 0)).toBe(0);
  });

  it('is 0 for a combination with no work next to others with work', () => {
    expect(barFraction([a, noLoad], 1)).toBe(0);
  });
});

describe('shownBarFraction', () => {
  it('is the share of the whole kilograms each card shows', () => {
    // 1,4 kg and 2,4 kg read "1 kg" and "2 kg": the bars are 50% and 100%, not 58%.
    const small: Combination = { sets: 1, reps: 1, loadGrams: 1400 };
    const large: Combination = { sets: 1, reps: 1, loadGrams: 2400 };
    expect(shownBarFraction([small, large], 0)).toBe(0.5);
    expect(shownBarFraction([small, large], 1)).toBe(1);
    expect(barFraction([small, large], 0)).toBeCloseTo(1400 / 2400);
  });

  it('gives cards that both read "0 kg" the same bar', () => {
    const first: Combination = { sets: 1, reps: 1, loadGrams: 100 };
    const second: Combination = { sets: 1, reps: 1, loadGrams: 400 };
    expect(shownBarFraction([first, second], 0)).toBe(shownBarFraction([first, second], 1));
    expect(shownBarFraction([first, second], 1)).toBe(0);
  });

  it('keeps the usual bars for whole kilograms, and gives 0 for an index outside the list', () => {
    expect(shownBarFraction([a, b], 0)).toBe(1);
    expect(shownBarFraction([a, b], 1)).toBeCloseTo(560 / 885);
    expect(shownBarFraction([a, b], 2)).toBe(0);
    expect(shownBarFraction([], 0)).toBe(0);
  });
});

describe('describeDifference', () => {
  it('rounds an exact half of a percent up: 200 kg against 229 kg is 15% more', () => {
    const least: Combination = { sets: 1, reps: 10, loadGrams: 20000 };
    const most: Combination = { sets: 1, reps: 10, loadGrams: 22900 };
    expect(describeDifference([least, most])).toBe(
      'A combinação B gera 29 kg a mais de trabalho que a A, 15% a mais.',
    );
  });

  it('compares the combination with more work against the one with less', () => {
    expect(describeDifference([a, b])).toBe(
      'A combinação A gera 325 kg a mais de trabalho que a B, 58% a mais.',
    );
    expect(describeDifference([b, a])).toBe(
      'A combinação B gera 325 kg a mais de trabalho que a A, 58% a mais.',
    );
    expect(describeDifference([a, b, c])).toBe(
      'A combinação A gera 325 kg a mais de trabalho que a B, 58% a mais.',
    );
  });

  it('says the same work for equal combinations', () => {
    expect(describeDifference([a, a])).toBe('As combinações geram o mesmo trabalho.');
    expect(describeDifference([noLoad, { sets: 0, reps: 5, loadGrams: 20000 }])).toBe(
      'As combinações geram o mesmo trabalho.',
    );
  });

  it('breaks a tie for the largest and the smallest toward the lowest letter', () => {
    const big = { sets: 1, reps: 10, loadGrams: 100000 };
    expect(describeDifference([b, big, big, b])).toBe(
      'A combinação B gera 440 kg a mais de trabalho que a A, 79% a mais.',
    );
  });

  it('drops the percentage when the smallest work is 0', () => {
    expect(describeDifference([a, noLoad])).toBe(
      'A combinação A gera 885 kg a mais de trabalho que a B.',
    );
  });

  it('is null for fewer than two combinations', () => {
    expect(describeDifference([a])).toBeNull();
    expect(describeDifference([])).toBeNull();
  });

  it('prints the difference between the two numbers the screen shows', () => {
    // 1.4 kg and 2.6 kg of work show as 1 kg and 3 kg: the difference is 2 kg, not 1,2 kg.
    const low = { sets: 1, reps: 1, loadGrams: 1400 };
    const high = { sets: 1, reps: 1, loadGrams: 2600 };
    expect(describeDifference([low, high])).toBe(
      'A combinação B gera 2 kg a mais de trabalho que a A, 200% a mais.',
    );
  });

  it('says the same work when the shown numbers are equal', () => {
    const low = { sets: 1, reps: 1, loadGrams: 1000 };
    const high = { sets: 1, reps: 1, loadGrams: 1400 };
    expect(describeDifference([low, high])).toBe('As combinações geram o mesmo trabalho.');
  });

  it('drops the percentage when the smallest shows as 0 kg', () => {
    const tiny = { sets: 1, reps: 1, loadGrams: 400 };
    expect(describeDifference([tiny, a])).toBe(
      'A combinação B gera 885 kg a mais de trabalho que a A.',
    );
  });

  it('uses the thousands dot for large differences', () => {
    const big = { sets: 10, reps: 10, loadGrams: 100000 }; // 10.000 kg
    expect(describeDifference([big, noLoad])).toBe(
      'A combinação A gera 10.000 kg a mais de trabalho que a B.',
    );
  });
});

describe('combinationWork with a load type', () => {
  it('counts both sides of a per-side load, and a total load once', () => {
    expect(combinationWork({ sets: 2, reps: 12, loadGrams: 20_000, loadType: 'per_side' })).toBe(
      960_000,
    );
    expect(combinationWork({ sets: 2, reps: 12, loadGrams: 20_000, loadType: 'total' })).toBe(
      480_000,
    );
    // No type: total.
    expect(combinationWork({ sets: 2, reps: 12, loadGrams: 20_000 })).toBe(480_000);
  });

  it('keeps the guards for numbers that are not valid', () => {
    expect(
      combinationWork({ sets: 2, reps: Number.NaN, loadGrams: 20_000, loadType: 'per_side' }),
    ).toBe(0);
    expect(combinationWork({ sets: -1, reps: 10, loadGrams: 20_000, loadType: 'per_side' })).toBe(
      0,
    );
  });
});

describe('fromLastSession', () => {
  it('takes the number of sets, the rounded average of the reps and the heaviest load', () => {
    const session = fromLastSession(
      [
        { loadGrams: 70000, reps: 10, loadType: 'total' },
        { loadGrams: 70000, reps: 8, loadType: 'total' },
      ],
      'total',
    );
    expect(session).toEqual({ sets: 2, reps: 9, loadGrams: 70000, loadType: 'total' });
    // 1.260 kg, as the workout.
    expect(session === null ? 0 : combinationWork(session)).toBe(1_260_000);
    // 28 / 3 = 9.33
    expect(
      fromLastSession(
        [
          { loadGrams: 60000, reps: 10, loadType: 'total' },
          { loadGrams: 65000, reps: 8, loadType: 'total' },
          { loadGrams: 65000, reps: 10, loadType: 'total' },
        ],
        'total',
      ),
    ).toEqual({ sets: 3, reps: 9, loadGrams: 65000, loadType: 'total' });
  });

  it('rounds half a rep up', () => {
    expect(
      fromLastSession(
        [
          { loadGrams: 70000, reps: 10, loadType: 'total' },
          { loadGrams: 70000, reps: 9, loadType: 'total' },
        ],
        'total',
      )?.reps,
    ).toBe(10);
  });

  it('is null when there are no sets', () => {
    expect(fromLastSession([], 'total')).toBeNull();
    expect(fromLastSession([], 'per_side')).toBeNull();
  });

  it('keeps the load of one side of a per-side exercise and takes that type', () => {
    expect(
      fromLastSession(
        [
          { loadGrams: 20_000, reps: 12, loadType: 'per_side' },
          { loadGrams: 20_000, reps: 10, loadType: 'per_side' },
        ],
        'per_side',
      ),
    ).toEqual({ sets: 2, reps: 11, loadGrams: 20_000, loadType: 'per_side' });
  });

  it('writes every load in the type of the exercise before taking the heaviest', () => {
    // 40 kg in total is 20 kg a side: the heaviest is the 22,5 kg a side.
    expect(
      fromLastSession(
        [
          { loadGrams: 40_000, reps: 12, loadType: 'total' },
          { loadGrams: 22_500, reps: 10, loadType: 'per_side' },
        ],
        'per_side',
      ),
    ).toEqual({ sets: 2, reps: 11, loadGrams: 22_500, loadType: 'per_side' });
    // And the other way: 20 kg a side is 40 kg in total.
    expect(
      fromLastSession([{ loadGrams: 20_000, reps: 12, loadType: 'per_side' }], 'total'),
    ).toEqual({ sets: 1, reps: 12, loadGrams: 40_000, loadType: 'total' });
  });
});
