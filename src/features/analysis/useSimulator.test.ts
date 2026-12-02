import { act, renderHook } from '@testing-library/react-native';

import { DEFAULT_COMBINATION } from '@/domain/analysis/simulator';

import {
  parseSimulatorValue,
  resetSimulatorForTests,
  useSimulator,
  type SimulatorItem,
} from './useSimulator';

beforeEach(resetSimulatorForTests);

const fresh: SimulatorItem = { ...DEFAULT_COMBINATION, source: null };

describe('useSimulator', () => {
  it('starts with two default combinations and no caption', async () => {
    const { result } = await renderHook(() => useSimulator());

    expect(result.current.items).toEqual([fresh, fresh]);
  });

  it('updates the fields given and clears the caption of a combination changed by hand', async () => {
    const { result } = await renderHook(() => useSimulator());
    await act(async () =>
      result.current.fill(0, { sets: 3, reps: 10, loadGrams: 67_500 }, 'X, 26/11'),
    );

    await act(async () => result.current.update(0, { reps: 12 }));

    expect(result.current.items[0]).toEqual({ sets: 3, reps: 12, loadGrams: 67_500, source: null });
    expect(result.current.items[1]).toEqual(fresh);
  });

  it('keeps the caption when the value typed is the one already there', async () => {
    const { result } = await renderHook(() => useSimulator());
    await act(async () =>
      result.current.fill(0, { sets: 3, reps: 10, loadGrams: 67_500 }, 'X, 26/11'),
    );

    await act(async () => result.current.update(0, { reps: 10, loadGrams: 67_500 }));

    expect(result.current.items[0]?.source).toBe('X, 26/11');
  });

  it('ignores an update for a position that does not exist', async () => {
    const { result } = await renderHook(() => useSimulator());
    const before = result.current.items;

    await act(async () => result.current.update(5, { reps: 12 }));

    expect(result.current.items).toBe(before);
  });

  it('adds up to six and removes down to two', async () => {
    const { result } = await renderHook(() => useSimulator());

    await act(async () => {
      for (let count = 0; count < 8; count += 1) result.current.add();
    });
    expect(result.current.items).toHaveLength(6);

    await act(async () => {
      for (let count = 0; count < 8; count += 1) result.current.remove(0);
    });
    expect(result.current.items).toHaveLength(2);
  });

  it('removes the combination asked for and keeps the others in order', async () => {
    const { result } = await renderHook(() => useSimulator());
    await act(async () => result.current.add());
    await act(async () => result.current.update(0, { reps: 1 }));
    await act(async () => result.current.update(1, { reps: 2 }));
    await act(async () => result.current.update(2, { reps: 3 }));

    await act(async () => result.current.remove(1));

    expect(result.current.items.map((item) => item.reps)).toEqual([1, 3]);
  });

  it('fills a combination with the caption of its source', async () => {
    const { result } = await renderHook(() => useSimulator());

    await act(async () =>
      result.current.fill(0, { sets: 3, reps: 10, loadGrams: 67_500 }, 'Rosca, 26/11'),
    );

    expect(result.current.items[0]).toEqual({
      sets: 3,
      reps: 10,
      loadGrams: 67_500,
      source: 'Rosca, 26/11',
    });
  });

  it('keeps two mounted instances in step', async () => {
    const first = await renderHook(() => useSimulator());
    const second = await renderHook(() => useSimulator());

    await act(async () => first.result.current.add());
    await act(async () => second.result.current.update(2, { sets: 4 }));

    expect(first.result.current.items).toHaveLength(3);
    expect(first.result.current.items[2]?.sets).toBe(4);
    expect(second.result.current.items).toEqual(first.result.current.items);
  });

  it('survives the screen that holds it, until the app is closed', async () => {
    const first = await renderHook(() => useSimulator());
    await act(async () => first.result.current.update(1, { reps: 8, loadGrams: 70_000 }));
    await first.unmount();

    const again = await renderHook(() => useSimulator());

    expect(again.result.current.items[1]).toEqual({
      sets: 1,
      reps: 8,
      loadGrams: 70_000,
      source: null,
    });
  });

  it('goes back to the start with resetSimulatorForTests', async () => {
    const { result } = await renderHook(() => useSimulator());
    await act(async () => result.current.add());

    await act(async () => resetSimulatorForTests());

    expect(result.current.items).toEqual([fresh, fresh]);
  });
});

describe('parseSimulatorValue', () => {
  it('accepts 1 to 99 sets', () => {
    expect(parseSimulatorValue('sets', '1')).toBe(1);
    expect(parseSimulatorValue('sets', '99')).toBe(99);
    expect(parseSimulatorValue('sets', '0')).toBeNull();
    expect(parseSimulatorValue('sets', '100')).toBeNull();
    expect(parseSimulatorValue('sets', '')).toBeNull();
  });

  it('accepts 1 to 999 repetitions', () => {
    expect(parseSimulatorValue('reps', '1')).toBe(1);
    expect(parseSimulatorValue('reps', '999')).toBe(999);
    expect(parseSimulatorValue('reps', '0')).toBeNull();
    expect(parseSimulatorValue('reps', '')).toBeNull();
  });

  it('accepts a load from 0 to 999,9 kg, in grams', () => {
    expect(parseSimulatorValue('loadGrams', '0')).toBe(0);
    expect(parseSimulatorValue('loadGrams', '62,5')).toBe(62_500);
    expect(parseSimulatorValue('loadGrams', '999,9')).toBe(999_900);
    expect(parseSimulatorValue('loadGrams', '62,')).toBeNull();
    expect(parseSimulatorValue('loadGrams', '')).toBeNull();
  });
});
