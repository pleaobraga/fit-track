import type { SetKind, WorkoutSet } from './types';
import { lastTimeValues, prefillSet } from './prefill';
import type { LastTime, PastSet, Prefill, PrefillInput } from './prefill';

const NO_PLAN = { loadGrams: null, reps: null };

let counter = 0;

/** A set done today, `kg` in kilograms (the helpers convert to grams). */
function done(kind: SetKind, kg: number, reps: number): WorkoutSet {
  counter += 1;
  return {
    id: `set-${counter}`,
    kind,
    planned: true,
    plannedLoadGrams: null,
    plannedReps: null,
    loadGrams: kg * 1000,
    reps,
    completedAt: 1000 + counter,
  };
}

function pending(
  kind: SetKind,
  plannedKg: number | null = null,
  plannedReps: number | null = null,
) {
  counter += 1;
  const set: WorkoutSet = {
    id: `set-${counter}`,
    kind,
    planned: true,
    plannedLoadGrams: plannedKg === null ? null : plannedKg * 1000,
    plannedReps,
    loadGrams: null,
    reps: null,
    completedAt: null,
  };
  return set;
}

function past(
  kind: SetKind,
  kg: number | null,
  reps: number | null,
  options: Partial<PastSet> = {},
): PastSet {
  return {
    kind,
    done: true,
    loadGrams: kg === null ? null : kg * 1000,
    reps,
    plannedLoadGrams: null,
    plannedReps: null,
    ...options,
  };
}

function lastTime(...sets: PastSet[]): LastTime {
  return { startedAt: 1, sets };
}

function prefill(overrides: Partial<PrefillInput>): Prefill {
  return prefillSet({
    sets: [],
    kind: 'work',
    ordinal: 1,
    planned: NO_PLAN,
    lastSameVariation: null,
    lastAnywhere: null,
    ...overrides,
  });
}

describe('prefillSet', () => {
  it('uses what was done in the equivalent set of the same variation', () => {
    const last = lastTime(past('work', 60, 10), past('work', 65, 10));
    expect(prefill({ ordinal: 1, lastSameVariation: last })).toEqual({
      loadGrams: 60_000,
      reps: 10,
      note: null,
    });
    expect(prefill({ ordinal: 2, lastSameVariation: last })).toEqual({
      loadGrams: 65_000,
      reps: 10,
      note: null,
    });
  });

  it('matches the equivalent set by kind and ordinal', () => {
    const last = lastTime(past('warmup', 30, 15), past('work', 60, 10));
    expect(prefill({ kind: 'work', ordinal: 1, lastSameVariation: last })).toEqual({
      loadGrams: 60_000,
      reps: 10,
      note: null,
    });
    expect(prefill({ kind: 'warmup', ordinal: 1, lastSameVariation: last })).toEqual({
      loadGrams: 30_000,
      reps: 15,
      note: null,
    });
  });

  it('applies today’s load difference to the following sets of the same kind', () => {
    const last = lastTime(past('work', 60, 10), past('work', 65, 10));
    const result = prefill({
      sets: [done('work', 62.5, 10), pending('work')],
      ordinal: 2,
      lastSameVariation: last,
    });
    expect(result).toEqual({
      loadGrams: 67_500,
      reps: 10,
      note: 'última vez 65 kg, mais 2,5 de hoje',
    });
  });

  it('writes a negative difference as "menos"', () => {
    const last = lastTime(past('work', 60, 10), past('work', 65, 10));
    const result = prefill({
      sets: [done('work', 57.5, 10), pending('work')],
      ordinal: 2,
      lastSameVariation: last,
    });
    expect(result).toEqual({
      loadGrams: 62_500,
      reps: 10,
      note: 'última vez 65 kg, menos 2,5 de hoje',
    });
  });

  it('applies the difference to a load that comes from the last time in any routine', () => {
    const last = lastTime(past('work', 60, 10), past('work', 65, 10));
    const result = prefill({
      sets: [done('work', 62.5, 10), pending('work')],
      ordinal: 2,
      lastAnywhere: last,
    });
    expect(result.loadGrams).toBe(67_500);
    expect(result.note).toBe('última vez 65 kg, mais 2,5 de hoje');
  });

  it('never lets the load fall below zero', () => {
    const last = lastTime(past('work', 20, 10), past('work', 5, 10));
    const result = prefill({
      sets: [done('work', 2.5, 10), pending('work')],
      ordinal: 2,
      lastSameVariation: last,
    });
    expect(result.loadGrams).toBe(0);
    expect(result.note).toBe('última vez 5 kg, menos 17,5 de hoje');
  });

  it('has no note when today’s load equals the previous set’s last time load', () => {
    const last = lastTime(past('work', 60, 10), past('work', 65, 10));
    const result = prefill({
      sets: [done('work', 60, 8), pending('work')],
      ordinal: 2,
      lastSameVariation: last,
    });
    expect(result).toEqual({ loadGrams: 65_000, reps: 10, note: null });
  });

  it('has no note when the previous set has no done equivalent in the source', () => {
    const last = lastTime(past('work', 60, 10, { done: false }), past('work', 65, 10));
    const result = prefill({
      sets: [done('work', 62.5, 10), pending('work')],
      ordinal: 2,
      lastSameVariation: last,
    });
    expect(result).toEqual({ loadGrams: 65_000, reps: 10, note: null });
  });

  it('does not apply the difference to reps, nor across kinds', () => {
    const last = lastTime(past('warmup', 30, 15), past('work', 60, 10), past('work', 65, 10));
    const result = prefill({
      sets: [done('warmup', 40, 15), done('work', 62.5, 12), pending('work')],
      ordinal: 2,
      lastSameVariation: last,
    });
    expect(result.reps).toBe(10);

    const crossKind = prefill({
      sets: [done('warmup', 40, 15), pending('work')],
      kind: 'work',
      ordinal: 1,
      lastSameVariation: last,
    });
    expect(crossKind).toEqual({ loadGrams: 60_000, reps: 10, note: null });
  });

  it('does not apply the difference to a load that did not come from a last time', () => {
    const result = prefill({
      sets: [done('work', 62.5, 10), pending('work', 65, 10)],
      ordinal: 2,
      planned: { loadGrams: 65_000, reps: 10 },
    });
    expect(result).toEqual({ loadGrams: 65_000, reps: 10, note: null });
  });

  it('prefers the routine’s planned load when it changed since the last workout of the variation', () => {
    const last = lastTime(past('work', 60, 10, { plannedLoadGrams: 60_000, plannedReps: 10 }));
    const result = prefill({
      ordinal: 1,
      planned: { loadGrams: 65_000, reps: 10 },
      lastSameVariation: last,
    });
    expect(result).toEqual({ loadGrams: 65_000, reps: 10, note: null });
  });

  it('prefers the routine’s planned reps when they changed, keeping the load from last time', () => {
    const last = lastTime(past('work', 62.5, 10, { plannedLoadGrams: 60_000, plannedReps: 10 }));
    const result = prefill({
      ordinal: 1,
      planned: { loadGrams: 60_000, reps: 8 },
      lastSameVariation: last,
    });
    expect(result).toEqual({ loadGrams: 62_500, reps: 8, note: null });
  });

  it('ignores an unchanged planned value in favour of what was done', () => {
    const last = lastTime(past('work', 62.5, 10, { plannedLoadGrams: 60_000, plannedReps: 10 }));
    const result = prefill({
      ordinal: 1,
      planned: { loadGrams: 60_000, reps: 10 },
      lastSameVariation: last,
    });
    expect(result).toEqual({ loadGrams: 62_500, reps: 10, note: null });
  });

  it('uses the changed plan even when the equivalent set was not done last time', () => {
    const last = lastTime(
      past('work', null, null, { done: false, plannedLoadGrams: 60_000, plannedReps: 10 }),
    );
    const result = prefill({
      ordinal: 1,
      planned: { loadGrams: 65_000, reps: 10 },
      lastSameVariation: last,
    });
    expect(result.loadGrams).toBe(65_000);
  });

  it('falls back to the last time in any routine', () => {
    const last = lastTime(past('work', 60, 10));
    const result = prefill({
      ordinal: 1,
      planned: { loadGrams: 50_000, reps: 12 },
      lastSameVariation: null,
      lastAnywhere: last,
    });
    expect(result).toEqual({ loadGrams: 60_000, reps: 10, note: null });
  });

  it('falls back to the planned value, then to the previous set of the same kind done today', () => {
    const planned = prefill({
      sets: [done('work', 70, 6), pending('work', 50, 12)],
      ordinal: 2,
      planned: { loadGrams: 50_000, reps: 12 },
    });
    expect(planned).toEqual({ loadGrams: 50_000, reps: 12, note: null });

    const previous = prefill({
      sets: [done('work', 70, 6), pending('work')],
      ordinal: 2,
    });
    expect(previous).toEqual({ loadGrams: 70_000, reps: 6, note: null });
  });

  it('decides load and reps separately, each from its first source with a value', () => {
    const last = lastTime(past('work', 60, null));
    const result = prefill({
      sets: [done('work', 70, 6), pending('work', null, 12)],
      ordinal: 2,
      planned: { loadGrams: null, reps: 12 },
      lastSameVariation: last,
    });
    expect(result).toEqual({ loadGrams: 70_000, reps: 12, note: null });
  });

  it('fills an extra set like the previous set of its kind done today', () => {
    const result = prefill({
      sets: [done('work', 60, 10), done('work', 62.5, 8)],
      ordinal: 3,
    });
    expect(result).toEqual({ loadGrams: 62_500, reps: 8, note: null });
  });

  it('uses the previous set of the same kind with the highest lower ordinal that is done', () => {
    const result = prefill({
      sets: [done('work', 60, 10), pending('work'), pending('work')],
      ordinal: 3,
    });
    expect(result).toEqual({ loadGrams: 60_000, reps: 10, note: null });
  });

  it('leaves both fields empty when nothing is known', () => {
    expect(prefill({})).toEqual({ loadGrams: null, reps: null, note: null });
  });

  it('skips an equivalent set that was not done last time', () => {
    const notDone = lastTime(past('work', 60, 10, { done: false }));
    const anywhere = lastTime(past('work', 55, 8));
    expect(prefill({ lastSameVariation: notDone, lastAnywhere: anywhere })).toEqual({
      loadGrams: 55_000,
      reps: 8,
      note: null,
    });
    expect(
      prefill({ lastSameVariation: notDone, planned: { loadGrams: 50_000, reps: 12 } }),
    ).toEqual({ loadGrams: 50_000, reps: 12, note: null });
  });
});

describe('lastTimeValues', () => {
  it('lists last time’s values per plate, with null where there was no equivalent', () => {
    const last = lastTime(
      past('warmup', 30, 10),
      past('work', 60, 10),
      past('work', 65, 10),
      past('work', 70, 8, { done: false }),
    );
    const slots: { kind: SetKind; ordinal: number }[] = [
      { kind: 'warmup', ordinal: 1 },
      { kind: 'warmup', ordinal: 2 },
      { kind: 'work', ordinal: 1 },
      { kind: 'work', ordinal: 2 },
      { kind: 'work', ordinal: 3 },
    ];
    expect(lastTimeValues(slots, last)).toEqual([
      { loadGrams: 30_000, reps: 10 },
      null,
      { loadGrams: 60_000, reps: 10 },
      { loadGrams: 65_000, reps: 10 },
      null,
    ]);
  });

  it('returns null for every plate when there is no last time', () => {
    const slots: { kind: SetKind; ordinal: number }[] = [
      { kind: 'work', ordinal: 1 },
      { kind: 'work', ordinal: 2 },
    ];
    expect(lastTimeValues(slots, null)).toEqual([null, null]);
  });
});
