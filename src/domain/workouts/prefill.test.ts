import type { SetKind, WorkoutSet } from './types';
import {
  lastTimeIn,
  lastTimeValues,
  prefillSeconds,
  prefillSet,
  setsIn,
  valuesIn,
} from './prefill';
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

  // Each set stands on its own (user, 08/12/2026: "cada série é independente da outra, peso e repetições ou
  // tempo, mudar uma não ajusta nenhuma outra"): a load changed today never moves the next set's load.
  it('keeps the next set on its own last time when today’s set was heavier, without a note', () => {
    const last = lastTime(past('work', 60, 10), past('work', 65, 10));
    const result = prefill({
      sets: [done('work', 62.5, 10), pending('work')],
      ordinal: 2,
      lastSameVariation: last,
    });
    expect(result).toEqual({ loadGrams: 65_000, reps: 10 });
    expect(result).not.toHaveProperty('note');
  });

  it('keeps the next set on its own last time when today’s set was lighter', () => {
    const last = lastTime(past('work', 60, 10), past('work', 65, 10));
    const result = prefill({
      sets: [done('work', 57.5, 10), pending('work')],
      ordinal: 2,
      lastSameVariation: last,
    });
    expect(result).toEqual({ loadGrams: 65_000, reps: 10 });
  });

  it('keeps every later set as it was, whatever the earlier ones were changed to', () => {
    const last = lastTime(past('work', 60, 10), past('work', 65, 8), past('work', 70, 6));
    const sets = [done('work', 40, 12), done('work', 45, 12), pending('work')];
    expect(prefill({ sets, ordinal: 3, lastSameVariation: last })).toEqual({
      loadGrams: 70_000,
      reps: 6,
    });
  });

  it('keeps the next set on the last time in any routine as well', () => {
    const last = lastTime(past('work', 60, 10), past('work', 65, 10));
    const result = prefill({
      sets: [done('work', 62.5, 10), pending('work')],
      ordinal: 2,
      lastAnywhere: last,
    });
    expect(result.loadGrams).toBe(65_000);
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

  it('keeps the next timed set on its own last load, whatever today’s set had', () => {
    const last = lastTime(pastTimed('work', 10, 50), pastTimed('work', 10, 45));
    expect(
      prefill({
        ordinal: 2,
        sets: [doneTimed('work', 12.5, 50), pending('work')],
        lastAnywhere: last,
      }).loadGrams,
    ).toBe(10_000);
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
      { measure: 'reps', loadType: 'total', loadGrams: 30_000, reps: 10, seconds: null },
      null,
      { measure: 'reps', loadType: 'total', loadGrams: 60_000, reps: 10, seconds: null },
      { measure: 'reps', loadType: 'total', loadGrams: 65_000, reps: 10, seconds: null },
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
      { measure: 'reps', loadType: 'total', loadGrams: 60_000, reps: 10, seconds: null },
      { measure: 'time', loadType: 'total', loadGrams: 0, reps: null, seconds: 50 },
      { measure: 'time', loadType: 'total', loadGrams: 10_000, reps: null, seconds: 45 },
    ]);
  });

  it('marks the load type of each last-time value', () => {
    const last = lastTime(past('work', 35, 10), past('work', 17.5, 10, { loadType: 'per_side' }));
    const slots: { kind: SetKind; ordinal: number }[] = [1, 2].map((ordinal) => ({
      kind: 'work',
      ordinal,
    }));
    expect(lastTimeValues(slots, last)).toEqual([
      { measure: 'reps', loadType: 'total', loadGrams: 35_000, reps: 10, seconds: null },
      { measure: 'reps', loadType: 'per_side', loadGrams: 17_500, reps: 10, seconds: null },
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

describe('the load type of the card', () => {
  const lastWith35kgTotal = lastTime(past('work', 35, 12));

  it('fills a per-side set with half of the total done last time, and a total set with twice a side', () => {
    expect(
      prefill({ lastSameVariation: lastTimeIn(lastWith35kgTotal, 'per_side') }).loadGrams,
    ).toBe(17_500);
    const perSide = lastTime(past('work', 17.5, 12, { loadType: 'per_side' }));
    expect(prefill({ lastSameVariation: lastTimeIn(perSide, 'total') }).loadGrams).toBe(35_000);
    expect(prefill({ lastSameVariation: lastTimeIn(perSide, 'per_side') }).loadGrams).toBe(17_500);
  });

  it('does not take a plan left alone when the type changed for a changed plan', () => {
    const last = lastTime(past('work', 80, 10, { plannedLoadGrams: 80_000, plannedReps: 10 }));
    const lastPerSide = lastTimeIn(last, 'per_side');
    // Nobody converts the routine: it still plans 80 kg in an exercise that is per side now.
    expect(
      prefill({
        planned: { loadGrams: 80_000, reps: 10, seconds: null },
        lastSameVariation: lastPerSide,
      }).loadGrams,
    ).toBe(40_000);
    // An edited plan counts, and its number is written in the type of the card.
    expect(
      prefill({
        planned: { loadGrams: 60_000, reps: 10, seconds: null },
        lastSameVariation: lastPerSide,
      }).loadGrams,
    ).toBe(60_000);
  });

  it('leaves the planned loads of the last time and of today as they are', () => {
    const last = lastTime(past('work', 80, 10, { plannedLoadGrams: 80_000 }));
    expect(lastTimeIn(last, 'per_side')?.sets[0]).toMatchObject({
      loadGrams: 40_000,
      loadType: 'per_side',
      plannedLoadGrams: 80_000,
    });
    const today = [{ ...done('work', 80, 10), plannedLoadGrams: 80_000 }];
    expect(setsIn(today, 'per_side')[0]).toMatchObject({
      loadGrams: 40_000,
      loadType: 'per_side',
      plannedLoadGrams: 80_000,
    });
  });

  it('keeps the next set on its own last time, in the type of the card', () => {
    // Last time 40 kg total (20 a side) twice; today the first set was recorded as 45 kg total
    // (22,5 a side). The second set still comes from its own last time: 20 a side.
    const last = lastTime(past('work', 40, 10), past('work', 40, 10));
    const todays = [{ ...done('work', 45, 10), loadType: 'total' as const }, pending('work')];
    expect(
      prefill({
        sets: setsIn(todays, 'per_side'),
        ordinal: 2,
        lastSameVariation: lastTimeIn(last, 'per_side'),
      }).loadGrams,
    ).toBe(20_000);
  });

  it('converts today’s done sets written the other way, keeping nulls and the rest', () => {
    const todays = [done('work', 40, 10), pending('work', 80, 10)];
    const [first, second] = setsIn(todays, 'per_side');
    expect(first).toEqual({ ...todays[0], loadGrams: 20_000, loadType: 'per_side' });
    expect(second).toEqual({ ...todays[1], loadType: 'per_side' });
    expect(setsIn(todays, 'total')).toEqual(todays);
  });

  it('writes a last-time value in the other type', () => {
    expect(
      valuesIn(
        { measure: 'reps', loadType: 'total', loadGrams: 35_000, reps: 12, seconds: null },
        'per_side',
      ),
    ).toEqual({
      measure: 'reps',
      loadType: 'per_side',
      loadGrams: 17_500,
      reps: 12,
      seconds: null,
    });
  });

  it('reads a last-time value without load type as total', () => {
    expect(
      valuesIn({ measure: 'reps', loadGrams: 35_000, reps: 12, seconds: null }, 'per_side'),
    ).toMatchObject({ loadType: 'per_side', loadGrams: 17_500 });
    expect(
      valuesIn({ measure: 'reps', loadGrams: null, reps: 12, seconds: null }, 'per_side'),
    ).toMatchObject({ loadType: 'per_side', loadGrams: null });
  });

  it('gives no last time back for no last time', () => {
    expect(lastTimeIn(null, 'per_side')).toBeNull();
  });
});

describe('prefill of the first workout at a place', () => {
  const planned = { loadGrams: 80_000, reps: 10, seconds: null };

  it('starts a first workout at a place from the last time elsewhere, before the planned load', () => {
    const elsewhere = lastTime(past('work', 70, 8));
    expect(prefill({ planned, lastAnywhere: null, lastElsewhere: elsewhere })).toEqual({
      loadGrams: 70_000,
      reps: 8,
    });
  });

  it('takes nothing from elsewhere once the exercise was done here, even without that set', () => {
    const same = { plannedLoadGrams: 80_000, plannedReps: 10 };
    const here = lastTime(
      past('warmup', 20, 12, same),
      past('work', null, null, { done: false, ...same }),
    );
    const elsewhere = lastTime(past('warmup', 20, 12), past('work', 70, 8));
    expect(prefill({ planned, lastAnywhere: here, lastElsewhere: elsewhere })).toEqual({
      loadGrams: 80_000,
      reps: 10,
    });
    expect(
      prefill({ planned, lastSameVariation: here, lastAnywhere: here, lastElsewhere: elsewhere }),
    ).toEqual({ loadGrams: 80_000, reps: 10 });
  });

  it('keeps the last time here before the last time elsewhere', () => {
    const here = lastTime(past('work', 60, 10, { plannedLoadGrams: 80_000, plannedReps: 10 }));
    const elsewhere = lastTime(past('work', 70, 8));
    expect(prefill({ planned, lastAnywhere: here, lastElsewhere: elsewhere })).toEqual({
      loadGrams: 60_000,
      reps: 10,
    });
    expect(
      prefill({ planned, lastSameVariation: here, lastAnywhere: here, lastElsewhere: elsewhere }),
    ).toEqual({ loadGrams: 60_000, reps: 10 });
  });

  it('keeps a changed plan before the last time elsewhere', () => {
    const here = lastTime(past('work', 60, 10, { plannedLoadGrams: 50_000, plannedReps: 10 }));
    const elsewhere = lastTime(past('work', 70, 8));
    expect(
      prefill({
        planned,
        lastSameVariation: here,
        lastAnywhere: here,
        lastElsewhere: elsewhere,
      }),
    ).toEqual({ loadGrams: 80_000, reps: 10 });
  });

  it('keeps the next set on its own load from elsewhere, whatever today’s set had', () => {
    const elsewhere = lastTime(past('work', 70, 8), past('work', 70, 8));
    expect(
      prefill({
        sets: [done('work', 75, 8), pending('work')],
        ordinal: 2,
        planned,
        lastElsewhere: elsewhere,
      }),
    ).toEqual({ loadGrams: 70_000, reps: 8 });
  });

  it('opens the time pad of a first workout at a place on the time done elsewhere', () => {
    const elsewhere = lastTime(pastTimed('work', 0, 45));
    const timePlan = { loadGrams: null, reps: null, seconds: 30 };
    expect(seconds({ planned: timePlan, lastElsewhere: elsewhere })).toBe(45);
    expect(
      seconds({
        planned: timePlan,
        lastAnywhere: lastTime(past('work', 60, 10)),
        lastElsewhere: elsewhere,
      }),
    ).toBe(30);
    expect(
      seconds({
        planned: timePlan,
        lastAnywhere: lastTime(pastTimed('work', 0, 40)),
        lastElsewhere: elsewhere,
      }),
    ).toBe(40);
  });

  it('reads an input without lastElsewhere as before', () => {
    const timedPlan = { loadGrams: null, reps: null, seconds: 45 };
    for (const absent of [{}, { lastElsewhere: null }]) {
      expect(prefill({ planned, lastSameVariation: null, lastAnywhere: null, ...absent })).toEqual({
        loadGrams: 80_000,
        reps: 10,
      });
      expect(
        seconds({ planned: timedPlan, lastSameVariation: null, lastAnywhere: null, ...absent }),
      ).toBe(45);
    }
  });
});

describe("prefill from the place's own list", () => {
  const planned = { loadGrams: 50_000, reps: 12, seconds: null };
  const elsewhere = lastTime(past('work', 70, 8));

  it("starts a first workout at a place from the planned load of the place's list, before the last time elsewhere", () => {
    expect(
      prefill({ planned, plannedAtPlace: true, lastAnywhere: null, lastElsewhere: elsewhere }),
    ).toEqual({ loadGrams: 50_000, reps: 12 });
  });

  it('keeps the last time here before the planned load of the place', () => {
    const here = lastTime(past('work', 60, 10));
    expect(
      prefill({ planned, plannedAtPlace: true, lastAnywhere: here, lastElsewhere: elsewhere }),
    ).toEqual({ loadGrams: 60_000, reps: 10 });
  });

  it("goes on to the last time elsewhere when the place's list plans nothing", () => {
    expect(
      prefill({
        planned: NO_PLAN,
        plannedAtPlace: true,
        lastAnywhere: null,
        lastElsewhere: elsewhere,
      }),
    ).toEqual({ loadGrams: 70_000, reps: 8 });
  });

  it("keeps the order of part 4 when the plan is the routine's", () => {
    for (const absent of [{}, { plannedAtPlace: false }]) {
      expect(prefill({ planned, lastAnywhere: null, lastElsewhere: elsewhere, ...absent })).toEqual(
        {
          loadGrams: 70_000,
          reps: 8,
        },
      );
    }
  });

  it('opens the time pad on the time the place plans before the time done elsewhere', () => {
    const timedElsewhere = lastTime(pastTimed('work', 0, 45));
    const timePlan = { loadGrams: null, reps: null, seconds: 30 };
    expect(
      seconds({ planned: timePlan, plannedAtPlace: true, lastElsewhere: timedElsewhere }),
    ).toBe(30);
    expect(seconds({ planned: timePlan, lastElsewhere: timedElsewhere })).toBe(45);
    expect(
      seconds({
        planned: timePlan,
        plannedAtPlace: true,
        lastAnywhere: lastTime(pastTimed('work', 0, 40)),
        lastElsewhere: timedElsewhere,
      }),
    ).toBe(40);
  });
});
