import type { SetKind, WorkoutSet } from './types';
import { lastTimeValues, prefillSeconds, prefillSet } from './prefill';
import type { LastTime, PastSet, Prefill, PrefillInput } from './prefill';

const NO_PLAN = { loadGrams: null, reps: null, seconds: null };

let counter = 0;

/** A set done today, `kg` in kilograms (the helpers convert to grams). */
function done(kind: SetKind, kg: number, reps: number): WorkoutSet {
  counter += 1;
  return {
    id: `set-${counter}`,
    kind,
    measure: 'reps',
    planned: true,
    plannedLoadGrams: null,
    plannedReps: null,
    plannedSeconds: null,
    loadGrams: kg * 1000,
    reps,
    seconds: null,
    completedAt: 1000 + counter,
    loadType: 'total',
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
    measure: 'reps',
    planned: true,
    plannedLoadGrams: plannedKg === null ? null : plannedKg * 1000,
    plannedReps,
    plannedSeconds: null,
    loadGrams: null,
    reps: null,
    seconds: null,
    completedAt: null,
    loadType: 'total',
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
    measure: 'reps',
    done: true,
    loadGrams: kg === null ? null : kg * 1000,
    loadType: 'total',
    reps,
    seconds: null,
    plannedLoadGrams: null,
    plannedReps: null,
    plannedSeconds: null,
    ...options,
  };
}

/** A set done last time by time, `kg` in kilograms. */
function pastTimed(
  kind: SetKind,
  kg: number | null,
  seconds: number | null,
  options: Partial<PastSet> = {},
): PastSet {
  return past(kind, kg, null, { measure: 'time', seconds, ...options });
}

/** A set done today by time, `kg` in kilograms. */
function doneTimed(kind: SetKind, kg: number, seconds: number): WorkoutSet {
  return { ...done(kind, kg, 0), measure: 'time', reps: null, seconds };
}

function lastTime(...sets: PastSet[]): LastTime {
  return { startedAt: 1, sets };
}

const baseInput: PrefillInput = {
  sets: [],
  kind: 'work',
  ordinal: 1,
  planned: NO_PLAN,
  lastSameVariation: null,
  lastAnywhere: null,
};

function prefill(overrides: Partial<PrefillInput>): Prefill {
  return prefillSet({ ...baseInput, ...overrides });
}

function seconds(overrides: Partial<PrefillInput>): number | null {
  return prefillSeconds({ ...baseInput, ...overrides });
}

describe('prefillSet', () => {
  it('uses what was done in the equivalent set of the same variation', () => {
    const last = lastTime(past('work', 60, 10), past('work', 65, 10));
    expect(prefill({ ordinal: 1, lastSameVariation: last })).toEqual({
      loadGrams: 60_000,
      reps: 10,
    });
    expect(prefill({ ordinal: 2, lastSameVariation: last })).toEqual({
      loadGrams: 65_000,
      reps: 10,
    });
  });

  it('matches the equivalent set by kind and ordinal', () => {
    const last = lastTime(past('warmup', 30, 15), past('work', 60, 10));
    expect(prefill({ kind: 'work', ordinal: 1, lastSameVariation: last })).toEqual({
      loadGrams: 60_000,
      reps: 10,
    });
    expect(prefill({ kind: 'warmup', ordinal: 1, lastSameVariation: last })).toEqual({
      loadGrams: 30_000,
      reps: 15,
    });
  });

  it('keeps the pre-filled load with today’s difference, without a note', () => {
    const last = lastTime(past('work', 60, 10), past('work', 65, 10));
    const result = prefill({
      sets: [done('work', 62.5, 10), pending('work')],
      ordinal: 2,
      lastSameVariation: last,
    });
    expect(result).toEqual({ loadGrams: 67_500, reps: 10 });
    expect(result).not.toHaveProperty('note');
  });

  it('applies a negative difference as well', () => {
    const last = lastTime(past('work', 60, 10), past('work', 65, 10));
    const result = prefill({
      sets: [done('work', 57.5, 10), pending('work')],
      ordinal: 2,
      lastSameVariation: last,
    });
    expect(result).toEqual({
      loadGrams: 62_500,
      reps: 10,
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
  });

  it('never lets the load fall below zero', () => {
    const last = lastTime(past('work', 20, 10), past('work', 5, 10));
    const result = prefill({
      sets: [done('work', 2.5, 10), pending('work')],
      ordinal: 2,
      lastSameVariation: last,
    });
    expect(result.loadGrams).toBe(0);
  });

  it('keeps the last time load when today’s load equals the previous set’s last time load', () => {
    const last = lastTime(past('work', 60, 10), past('work', 65, 10));
    const result = prefill({
      sets: [done('work', 60, 8), pending('work')],
      ordinal: 2,
      lastSameVariation: last,
    });
    expect(result).toEqual({ loadGrams: 65_000, reps: 10 });
  });

  it('keeps the last time load when the previous set has no done equivalent in the source', () => {
    const last = lastTime(past('work', 60, 10, { done: false }), past('work', 65, 10));
    const result = prefill({
      sets: [done('work', 62.5, 10), pending('work')],
      ordinal: 2,
      lastSameVariation: last,
    });
    expect(result).toEqual({ loadGrams: 65_000, reps: 10 });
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
    expect(crossKind).toEqual({ loadGrams: 60_000, reps: 10 });
  });

  it('does not apply the difference to a load that did not come from a last time', () => {
    const result = prefill({
      sets: [done('work', 62.5, 10), pending('work', 65, 10)],
      ordinal: 2,
      planned: { loadGrams: 65_000, reps: 10, seconds: null },
    });
    expect(result).toEqual({ loadGrams: 65_000, reps: 10 });
  });

  it('prefers the routine’s planned load when it changed since the last workout of the variation', () => {
    const last = lastTime(past('work', 60, 10, { plannedLoadGrams: 60_000, plannedReps: 10 }));
    const result = prefill({
      ordinal: 1,
      planned: { loadGrams: 65_000, reps: 10, seconds: null },
      lastSameVariation: last,
    });
    expect(result).toEqual({ loadGrams: 65_000, reps: 10 });
  });

  it('prefers the routine’s planned reps when they changed, keeping the load from last time', () => {
    const last = lastTime(past('work', 62.5, 10, { plannedLoadGrams: 60_000, plannedReps: 10 }));
    const result = prefill({
      ordinal: 1,
      planned: { loadGrams: 60_000, reps: 8, seconds: null },
      lastSameVariation: last,
    });
    expect(result).toEqual({ loadGrams: 62_500, reps: 8 });
  });

  it('ignores an unchanged planned value in favour of what was done', () => {
    const last = lastTime(past('work', 62.5, 10, { plannedLoadGrams: 60_000, plannedReps: 10 }));
    const result = prefill({
      ordinal: 1,
      planned: { loadGrams: 60_000, reps: 10, seconds: null },
      lastSameVariation: last,
    });
    expect(result).toEqual({ loadGrams: 62_500, reps: 10 });
  });

  it('uses the changed plan even when the equivalent set was not done last time', () => {
    const last = lastTime(
      past('work', null, null, { done: false, plannedLoadGrams: 60_000, plannedReps: 10 }),
    );
    const result = prefill({
      ordinal: 1,
      planned: { loadGrams: 65_000, reps: 10, seconds: null },
      lastSameVariation: last,
    });
    expect(result.loadGrams).toBe(65_000);
  });

  it('falls back to the last time in any routine', () => {
    const last = lastTime(past('work', 60, 10));
    const result = prefill({
      ordinal: 1,
      planned: { loadGrams: 50_000, reps: 12, seconds: null },
      lastSameVariation: null,
      lastAnywhere: last,
    });
    expect(result).toEqual({ loadGrams: 60_000, reps: 10 });
  });

  it('falls back to the planned value, then to the previous set of the same kind done today', () => {
    const planned = prefill({
      sets: [done('work', 70, 6), pending('work', 50, 12)],
      ordinal: 2,
      planned: { loadGrams: 50_000, reps: 12, seconds: null },
    });
    expect(planned).toEqual({ loadGrams: 50_000, reps: 12 });

    const previous = prefill({
      sets: [done('work', 70, 6), pending('work')],
      ordinal: 2,
    });
    expect(previous).toEqual({ loadGrams: 70_000, reps: 6 });
  });

  it('decides load and reps separately, each from its first source with a value', () => {
    const last = lastTime(past('work', 60, null));
    const result = prefill({
      sets: [done('work', 70, 6), pending('work', null, 12)],
      ordinal: 2,
      planned: { loadGrams: null, reps: 12, seconds: null },
      lastSameVariation: last,
    });
    expect(result).toEqual({ loadGrams: 70_000, reps: 12 });
  });

  it('fills an extra set like the previous set of its kind done today', () => {
    const result = prefill({
      sets: [done('work', 60, 10), done('work', 62.5, 8)],
      ordinal: 3,
    });
    expect(result).toEqual({ loadGrams: 62_500, reps: 8 });
  });

  it('uses the previous set of the same kind with the highest lower ordinal that is done', () => {
    const result = prefill({
      sets: [done('work', 60, 10), pending('work'), pending('work')],
      ordinal: 3,
    });
    expect(result).toEqual({ loadGrams: 60_000, reps: 10 });
  });

  it('leaves both fields empty when nothing is known', () => {
    expect(prefill({})).toEqual({ loadGrams: null, reps: null });
  });

  it('skips an equivalent set that was not done last time', () => {
    const notDone = lastTime(past('work', 60, 10, { done: false }));
    const anywhere = lastTime(past('work', 55, 8));
    expect(prefill({ lastSameVariation: notDone, lastAnywhere: anywhere })).toEqual({
      loadGrams: 55_000,
      reps: 8,
    });
    expect(
      prefill({
        lastSameVariation: notDone,
        planned: { loadGrams: 50_000, reps: 12, seconds: null },
      }),
    ).toEqual({ loadGrams: 50_000, reps: 12 });
  });
});

describe('prefill of a timed set', () => {
  it('fills the load of a timed set by the usual rules', () => {
    const last = lastTime(pastTimed('work', 10, 50));
    expect(prefill({ lastSameVariation: last }).loadGrams).toBe(10_000);
    expect(prefill({ lastAnywhere: last }).loadGrams).toBe(10_000);
    expect(
      prefill({
        lastSameVariation: last,
        planned: { loadGrams: 12_500, reps: null, seconds: 60 },
      }).loadGrams,
    ).toBe(12_500);
  });

  it('carries today’s load difference over to the next timed set', () => {
    const last = lastTime(pastTimed('work', 10, 50), pastTimed('work', 10, 45));
    expect(
      prefill({
        ordinal: 2,
        sets: [doneTimed('work', 12.5, 50), pending('work')],
        lastAnywhere: last,
      }).loadGrams,
    ).toBe(12_500);
  });

  it('gives no reps when the equivalent set was timed', () => {
    expect(prefill({ lastSameVariation: lastTime(pastTimed('work', 10, 50)) }).reps).toBeNull();
  });
});

describe('prefillSeconds', () => {
  it('fills seconds from the last time the same set was timed, then anywhere, then the plan', () => {
    const sameVariation = lastTime(pastTimed('work', 0, 50), pastTimed('work', 0, 45));
    const anywhere = lastTime(pastTimed('work', 0, 40));
    const planned = { loadGrams: null, reps: null, seconds: 30 };
    expect(
      seconds({ ordinal: 2, lastSameVariation: sameVariation, lastAnywhere: anywhere, planned }),
    ).toBe(45);
    expect(seconds({ lastSameVariation: null, lastAnywhere: anywhere, planned })).toBe(40);
    expect(seconds({ planned })).toBe(30);
    expect(seconds({})).toBeNull();
  });

  it('skips a same-variation set that was by repetitions and looks anywhere', () => {
    const sameVariation = lastTime(past('work', 60, 10));
    const anywhere = lastTime(pastTimed('work', 0, 40));
    expect(seconds({ lastSameVariation: sameVariation, lastAnywhere: anywhere })).toBe(40);
  });

  it('gives no seconds when the equivalent set last time was by repetitions and nothing is planned', () => {
    expect(seconds({ lastSameVariation: lastTime(past('work', 60, 10)) })).toBeNull();
  });

  it('matches the equivalent set by kind and ordinal', () => {
    const last = lastTime(pastTimed('warmup', 0, 20), pastTimed('work', 0, 50));
    expect(seconds({ kind: 'work', ordinal: 1, lastSameVariation: last })).toBe(50);
    expect(seconds({ kind: 'warmup', ordinal: 1, lastSameVariation: last })).toBe(20);
    expect(seconds({ kind: 'work', ordinal: 2, lastSameVariation: last })).toBeNull();
  });

  it('skips a timed set that was not done', () => {
    const last = lastTime(pastTimed('work', 0, 50, { done: false }));
    expect(
      seconds({ lastSameVariation: last, planned: { loadGrams: null, reps: null, seconds: 30 } }),
    ).toBe(30);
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
      { measure: 'reps', loadGrams: 30_000, reps: 10, seconds: null },
      null,
      { measure: 'reps', loadGrams: 60_000, reps: 10, seconds: null },
      { measure: 'reps', loadGrams: 65_000, reps: 10, seconds: null },
      null,
    ]);
  });

  it('marks the measure of each last-time value', () => {
    const last = lastTime(
      past('work', 60, 10),
      pastTimed('work', 0, 50),
      pastTimed('work', 10, 45),
    );
    const slots: { kind: SetKind; ordinal: number }[] = [1, 2, 3].map((ordinal) => ({
      kind: 'work',
      ordinal,
    }));
    expect(lastTimeValues(slots, last)).toEqual([
      { measure: 'reps', loadGrams: 60_000, reps: 10, seconds: null },
      { measure: 'time', loadGrams: 0, reps: null, seconds: 50 },
      { measure: 'time', loadGrams: 10_000, reps: null, seconds: 45 },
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
