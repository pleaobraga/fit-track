import { buildSlots, initialSelection, selectKind, selectNewAtEnd, selectSet } from './selection';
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

describe('selectKind', () => {
  it('keeps the selection when the kind is already selected', () => {
    const list = sets('W+', 'w', 'w');
    const selection = selectSet('set-1');
    expect(selectKind(list, selection, 'work')).toBe(selection);
    const tentative = selectNewAtEnd(list, 'warmup');
    expect(selectKind(list, tentative, 'warmup')).toBe(tentative);
  });

  it('moves to the next pending set of the chosen kind', () => {
    expect(selectKind(sets('W', 'W+', 'w'), selectSet('set-2'), 'warmup')).toEqual({
      type: 'set',
      setId: 'set-0',
    });
  });

  it('creates a tentative warm-up at the current point, keeping the planned work sets', () => {
    const list = sets('W+', 'w', 'w', 'w');
    const selection = selectKind(list, selectSet('set-1'), 'warmup');
    expect(selection).toEqual({ type: 'tentative', kind: 'warmup', index: 1 });
    expect(list.map((set) => set.kind)).toEqual(['warmup', 'work', 'work', 'work']);

    const slots = buildSlots(list, selection);
    expect(slots.map((slot) => slot.label)).toEqual([
      'aquec. 1',
      'aquec. 2',
      'trab. 1',
      'trab. 2',
      'trab. 3',
    ]);
    const current = slots.filter((slot) => slot.current);
    expect(current).toHaveLength(1);
    expect(current[0]?.label).toBe('aquec. 2');
    expect(current[0]?.setId).toBeNull();
  });

  it('drops the tentative set when going back to the other kind', () => {
    const list = sets('W+', 'w', 'w', 'w');
    const tentative = selectKind(list, selectSet('set-1'), 'warmup');
    const back = selectKind(list, tentative, 'work');
    expect(back).toEqual({ type: 'set', setId: 'set-1' });
    expect(buildSlots(list, back)).toHaveLength(4);
  });

  it('keeps a tentative set at its own index when switching to a kind with no pending set', () => {
    const list = sets('W+', 'w+');
    const tentativeWork = selectNewAtEnd(list, 'work');
    expect(selectKind(list, tentativeWork, 'warmup')).toEqual({
      type: 'tentative',
      kind: 'warmup',
      index: 2,
    });
  });

  it('never changes the kind of a planned set', () => {
    const list = sets('W+', 'w', 'w');
    selectKind(list, selectSet('set-1'), 'warmup');
    expect(list.map((set) => set.kind)).toEqual(['warmup', 'work', 'work']);
  });
});

describe('buildSlots', () => {
  it('numbers each kind on its own', () => {
    const list = sets('W', 'w', 'W', 'w');
    const slots = buildSlots(list, selectSet('set-0'));
    expect(slots.map((slot) => slot.ordinal)).toEqual([1, 1, 2, 2]);
    expect(slots.map((slot) => slot.label)).toEqual(['aquec. 1', 'trab. 1', 'aquec. 2', 'trab. 2']);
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
