import { applyParts, completePartAt } from './ops';
import { partPrefill } from './partPrefill';

const restPause = () => {
  const technique = applyParts(null, 'rest_pause', {
    plannedLoadGrams: 60000,
    plannedReps: 10,
    loadGrams: null,
    reps: null,
  });
  return {
    ...technique,
    parts: {
      ...technique.parts!,
      items: technique.parts!.items.map((part, i) => ({ ...part, plannedReps: [10, 4, 3][i]! })),
    },
  };
};

describe('partPrefill', () => {
  it('gives the planned part with nothing done and no last time', () => {
    expect(partPrefill(restPause(), 1, null, 'total')).toEqual({ loadGrams: 60000, reps: 4 });
  });

  it('carries the load of a part done today to the next in a same-load technique', () => {
    const today = completePartAt(restPause(), 0, { loadGrams: 62500, reps: 9 }, 1);
    expect(partPrefill(today, 1, null, 'total')).toEqual({ loadGrams: 62500, reps: 4 });
  });

  it('takes the same part of last time when it had the same technique', () => {
    let last = completePartAt(restPause(), 0, { loadGrams: 30000, reps: 9 }, 1);
    last = completePartAt(last, 1, { loadGrams: 30000, reps: 5 }, 2);
    expect(partPrefill(restPause(), 1, { technique: last, loadType: 'per_side' }, 'total')).toEqual(
      { loadGrams: 60000, reps: 5 },
    );
  });

  it('ignores last time with another technique', () => {
    const drop = applyParts(null, 'drop_set', {
      plannedLoadGrams: 80000,
      plannedReps: 8,
      loadGrams: 80000,
      reps: 8,
      completedAt: 1,
    });
    expect(partPrefill(restPause(), 0, { technique: drop, loadType: 'total' }, 'total')).toEqual({
      loadGrams: 60000,
      reps: 10,
    });
  });
});
