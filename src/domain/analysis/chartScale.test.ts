import {
  loadTicks,
  monthLabels,
  secondsTicks,
  totalSecondsTicks,
  workTicks,
  xPositions,
  yPosition,
} from './chartScale';

describe('loadTicks', () => {
  it('uses the 60 / 70 / 80 axis of the approved screen for loads from 67,5 to 75 kg', () => {
    expect(loadTicks([70000, 70000, 72500, 67500, 72500, 75000, 70000, 75000])).toEqual([
      60000, 70000, 80000,
    ]);
  });

  it('moves the base below the lowest load by a whole step', () => {
    expect(loadTicks([55000, 57500, 60000, 65000])).toEqual([50000, 60000, 70000]);
  });

  it('keeps a single load off both the base and the top line', () => {
    expect(loadTicks([60000])).toEqual([57500, 60000, 62500]);
  });

  it('starts at zero when every load is zero', () => {
    expect(loadTicks([0, 0])).toEqual([0, 2500, 5000]);
  });

  it('has no ticks without values', () => {
    expect(loadTicks([])).toEqual([]);
  });
});

describe('secondsTicks', () => {
  it('picks the smallest step that leaves room above the longest time', () => {
    expect(secondsTicks([45, 50, 60])).toEqual([30, 60, 90]);
  });

  it('has no ticks without values', () => {
    expect(secondsTicks([])).toEqual([]);
  });
});

describe('workTicks', () => {
  it('uses the 0 / 700 / 1.400 axis of the approved screen for work up to 1.300 kg', () => {
    expect(workTicks([1300000, 1070000])).toEqual([0, 700000, 1400000]);
  });

  it('rounds the top up to a multiple of 20 kg for three-digit work', () => {
    expect(workTicks([885000])).toEqual([0, 450000, 900000]);
  });

  it('rounds the top up to a multiple of at least 2 kg', () => {
    expect(workTicks([5000])).toEqual([0, 3000, 6000]);
  });

  it('has a single tick when all the work is zero', () => {
    expect(workTicks([0, 0])).toEqual([0]);
  });

  it('has no ticks without values', () => {
    expect(workTicks([])).toEqual([]);
  });
});

describe('totalSecondsTicks', () => {
  it('rounds the top up to a multiple of 20 s for three-digit totals', () => {
    expect(totalSecondsTicks([95, 165])).toEqual([0, 90, 180]);
  });

  it('rounds the top up to a multiple of at least 10 s', () => {
    expect(totalSecondsTicks([25])).toEqual([0, 15, 30]);
  });

  it('has a single tick when every total is zero', () => {
    expect(totalSecondsTicks([0])).toEqual([0]);
  });

  it('has no ticks without values', () => {
    expect(totalSecondsTicks([])).toEqual([]);
  });
});

describe('xPositions', () => {
  it('spreads the points evenly from left to right', () => {
    expect(xPositions(3, 40, 268)).toEqual([40, 154, 268]);
  });

  it('puts a single point in the middle', () => {
    expect(xPositions(1, 40, 268)).toEqual([154]);
  });

  it('has no positions without points', () => {
    expect(xPositions(0, 40, 268)).toEqual([]);
  });
});

describe('yPosition', () => {
  it('maps the first tick to the bottom and the last to the top', () => {
    const ticks = [60000, 70000, 80000];
    expect(yPosition(60000, ticks, 10, 88)).toBe(88);
    expect(yPosition(80000, ticks, 10, 88)).toBe(10);
  });

  it('places a value proportionally between the ticks', () => {
    expect(yPosition(75000, [60000, 70000, 80000], 10, 88)).toBe(29.5); // mockup 32's 26/11 point
  });

  it('uses the bottom when there is a single tick', () => {
    expect(yPosition(0, [0], 10, 76)).toBe(76);
  });
});

describe('monthLabels', () => {
  it('labels the first point of each month and leaves the others empty', () => {
    expect(
      monthLabels(['2026-09-29', '2026-10-06', '2026-10-13', '2026-11-03', '2026-11-26']),
    ).toEqual(['set', 'out', null, 'nov', null]);
  });

  it('labels a month again when the year changes', () => {
    expect(monthLabels(['2025-12-30', '2026-12-02'])).toEqual(['dez', 'dez']);
  });

  it('has no labels without dates', () => {
    expect(monthLabels([])).toEqual([]);
  });

  it('keeps at most six month labels', () => {
    const dates = Array.from(
      { length: 12 },
      (_, month) => `2026-${String(month + 1).padStart(2, '0')}-10`,
    );
    expect(monthLabels(dates)).toEqual([
      'jan',
      null,
      'mar',
      null,
      'mai',
      null,
      'jul',
      null,
      'set',
      null,
      'nov',
      null,
    ]);
  });

  it('keeps every label up to six months', () => {
    const dates = [
      '2026-01-10',
      '2026-02-10',
      '2026-03-10',
      '2026-04-10',
      '2026-05-10',
      '2026-06-10',
    ];
    expect(monthLabels(dates)).toEqual(['jan', 'fev', 'mar', 'abr', 'mai', 'jun']);
  });
});

describe('scales over generated values', () => {
  /** A fixed-seed generator, so a failure is reproducible. */
  function generator(seed: number): () => number {
    let state = seed;
    return () => {
      state = (state * 1664525 + 1013904223) % 4294967296;
      return state / 4294967296;
    };
  }

  function lists(maxValue: number): number[][] {
    const next = generator(42);
    return Array.from({ length: 200 }, () => {
      const length = 1 + Math.floor(next() * 12);
      return Array.from({ length }, () => (next() < 0.05 ? 0 : 1 + Math.floor(next() * maxValue)));
    });
  }

  function expectInside(values: number[], ticks: number[], strict: boolean): void {
    const first = ticks[0] ?? NaN;
    const last = ticks[ticks.length - 1] ?? NaN;
    for (const value of values) {
      expect(value).toBeGreaterThanOrEqual(first);
      expect(value).toBeLessThanOrEqual(last);
      if (strict) expect(value).toBeLessThan(last);
      const y = yPosition(value, ticks, 10, 88);
      expect(y).toBeGreaterThanOrEqual(10);
      expect(y).toBeLessThanOrEqual(88);
    }
  }

  it('keeps every point inside the ticks, for any set of values', () => {
    for (const values of lists(999900)) {
      const ticks = loadTicks(values);
      expect(ticks).toHaveLength(3);
      expectInside(values, ticks, true);
    }
    for (const values of lists(5999)) {
      const ticks = secondsTicks(values);
      expect(ticks).toHaveLength(3);
      expectInside(values, ticks, true);
    }
    for (const values of lists(50000000)) {
      const ticks = workTicks(values);
      expect(ticks[0]).toBe(0);
      if (ticks.length > 1) {
        expect(ticks).toHaveLength(3);
        expectInside(values, ticks, false);
      }
    }
    for (const values of lists(36000)) {
      const ticks = totalSecondsTicks(values);
      expect(ticks[0]).toBe(0);
      if (ticks.length > 1) {
        expect(ticks).toHaveLength(3);
        expectInside(values, ticks, false);
      }
    }
  });

  it('spaces the three ticks evenly', () => {
    for (const values of lists(999900)) {
      const [a = NaN, b = NaN, c = NaN] = loadTicks(values);
      expect(b - a).toBe(c - b);
    }
  });
});
