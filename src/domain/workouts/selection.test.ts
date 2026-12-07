import { buildSlots, initialSelection, selectNewAtEnd, selectSet } from './selection';
import type { WorkoutSet } from './types';

/** Upper case = warm-up, lower case = work, '+' suffix = done. Ids are "set-<index>". */
function sets(...codes: string[]): WorkoutSet[] {
  return codes.map((code, index) => ({
    id: `set-${index}`,
    kind: code.startsWith('W') ? 'warmup' : 'work',
    measure: 'reps',
    planned: true,
    plannedLoadGrams: null,
    plannedReps: null,
    plannedSeconds: null,
    loadGrams: null,
    reps: null,
    seconds: null,
    completedAt: code.endsWith('+') ? 1000 + index : null,
    loadType: 'total',
  }));
}

describe('initialSelection', () => {
  it('starts on the first pending set', () => {
    expect(initialSelection(sets('W+', 'w', 'w', 'w'))).toEqual({ type: 'set', setId: 'set-1' });
  });

  it('offers one more set of the last kind when all are done', () => {
    expect(initialSelection(sets('W+', 'w+', 'w+'))).toEqual({
      type: 'tentative',
      kind: 'work',
      index: 3,
    });
    expect(initialSelection(sets('w+', 'W+'))).toEqual({
      type: 'tentative',
      kind: 'warmup',
      index: 2,
    });
  });

  it('prefers the given kind when all are done, and defaults to work without sets', () => {
    expect(initialSelection(sets('w+'), 'warmup')).toEqual({
      type: 'tentative',
      kind: 'warmup',
      index: 1,
    });
    expect(initialSelection([])).toEqual({ type: 'tentative', kind: 'work', index: 0 });
  });
});

describe('buildSlots', () => {
  it('numbers each kind on its own', () => {
    const list = sets('W', 'w', 'W', 'w');
    const slots = buildSlots(list, selectSet('set-0'));
    expect(slots.map((slot) => slot.ordinal)).toEqual([1, 1, 2, 2]);
    expect(slots.map((slot) => slot.label)).toEqual(['Aquec. 1', 'Trab. 1', 'Aquec. 2', 'Trab. 2']);
  });

  it('marks done and pending slots and the current one', () => {
    const slots = buildSlots(sets('W+', 'w', 'w'), selectSet('set-1'));
    expect(slots.map((slot) => slot.state)).toEqual(['done', 'pending', 'pending']);
    expect(slots.map((slot) => slot.current)).toEqual([false, true, false]);
    expect(slots.map((slot) => slot.setId)).toEqual(['set-0', 'set-1', 'set-2']);
    expect(new Set(slots.map((slot) => slot.key)).size).toBe(3);
  });
});

describe('selectNewAtEnd', () => {
  it('selects a new set at the end on request', () => {
    expect(selectNewAtEnd(sets('W+', 'w'), 'work')).toEqual({
      type: 'tentative',
      kind: 'work',
      index: 2,
    });
  });
});
