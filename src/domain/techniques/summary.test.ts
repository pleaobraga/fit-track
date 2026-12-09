import {
  doneSummary,
  heaviestPartLoad,
  pauseSecondsOf,
  plannedSummary,
  techniqueWork,
} from './summary';
import type { Part, Technique } from './types';

const DEFAULTS = { rest_pause: 15, myo_reps: 10, cluster: 20 };

function part(values: Partial<Part>): Part {
  return {
    plannedLoadGrams: null,
    plannedReps: null,
    loadGrams: null,
    reps: null,
    completedAt: null,
    note: null,
    ...values,
  };
}

const dropSetDone: Technique = {
  parts: {
    kind: 'drop_set',
    pauseSeconds: null,
    items: [
      part({ loadGrams: 47600, reps: 8, completedAt: 1 }),
      part({ loadGrams: 37600, reps: 6, completedAt: 2 }),
      part({ loadGrams: 27600, reps: 5, completedAt: 3 }),
    ],
  },
  extras: [{ kind: 'partials', plannedAmount: null, amount: 2 }],
  ways: [],
};

describe('plannedSummary', () => {
  it('is the first part load and the sum of the planned repetitions', () => {
    const technique: Technique = {
      parts: {
        kind: 'rest_pause',
        pauseSeconds: null,
        items: [
          part({ plannedLoadGrams: 60000, plannedReps: 10 }),
          part({ plannedReps: 4 }),
          part({ plannedReps: 3 }),
        ],
      },
      extras: [],
      ways: [],
    };
    expect(plannedSummary(technique)).toEqual({ loadGrams: 60000, reps: 17 });
  });

  it('gives null repetitions when no part has any', () => {
    const technique: Technique = {
      parts: { kind: 'drop_set', pauseSeconds: null, items: [part({}), part({})] },
      extras: [],
      ways: [],
    };
    expect(plannedSummary(technique)).toEqual({ loadGrams: null, reps: null });
  });

  it('is null without parts', () => {
    expect(plannedSummary({ parts: null, extras: [], ways: [] })).toBeNull();
  });
});

describe('doneSummary', () => {
  it('sums the repetitions of the done parts and says when all are done', () => {
    expect(doneSummary(dropSetDone)).toEqual({ loadGrams: 47600, reps: 19, allDone: true });
  });

  it('counts only the done parts of a set half done', () => {
    const technique: Technique = {
      parts: {
        kind: 'rest_pause',
        pauseSeconds: 15,
        items: [
          part({ loadGrams: 67600, reps: 9, completedAt: 1 }),
          part({ loadGrams: 67600, reps: 4, completedAt: 2 }),
          part({ plannedReps: 3 }),
        ],
      },
      extras: [],
      ways: [],
    };
    expect(doneSummary(technique)).toEqual({ loadGrams: 67600, reps: 13, allDone: false });
  });
});

describe('techniqueWork', () => {
  it('sums load times repetitions of each done part, never the extras', () => {
    expect(techniqueWork(dropSetDone.parts!.items, 'total')).toBe(
      47600 * 8 + 37600 * 6 + 27600 * 5,
    );
  });

  it('counts a side twice', () => {
    const items = [part({ loadGrams: 33800, reps: 9, completedAt: 1 })];
    expect(techniqueWork(items, 'per_side')).toBe(67600 * 9);
  });

  it('leaves out a part not done', () => {
    const items = [
      part({ loadGrams: 50000, reps: 10, completedAt: 1 }),
      part({ loadGrams: 40000, reps: 8 }),
    ];
    expect(techniqueWork(items, 'total')).toBe(500000);
  });
});

describe('heaviestPartLoad', () => {
  it('is the heaviest load of the done parts', () => {
    expect(heaviestPartLoad(dropSetDone.parts!.items)).toBe(47600);
  });
});

describe('pauseSecondsOf', () => {
  it("uses the set's own pause, else the default of its kind", () => {
    expect(pauseSecondsOf({ kind: 'rest_pause', pauseSeconds: 25, items: [] }, DEFAULTS)).toBe(25);
    expect(pauseSecondsOf({ kind: 'myo_reps', pauseSeconds: null, items: [] }, DEFAULTS)).toBe(10);
  });

  it('is 0 for a kind with no pause, even with a stored number', () => {
    expect(pauseSecondsOf({ kind: 'drop_set', pauseSeconds: 15, items: [] }, DEFAULTS)).toBe(0);
  });
});
