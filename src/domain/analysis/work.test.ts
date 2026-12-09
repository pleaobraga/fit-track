import {
  compareWork,
  compareWorkText,
  formatWork,
  formatWorkNumber,
  setsWork,
  setWork,
} from './work';
import type { LoadType } from '@/domain/loadType';
import type { SetKind } from '@/domain/workouts/types';

const a1 = { routineName: 'Ficha A', variationIndex: 0, variationLabel: 'A1', variationCount: 2 };
const b2 = { routineName: 'Ficha B', variationIndex: 1, variationLabel: 'B2', variationCount: 2 };
const named = {
  routineName: 'Ficha A',
  variationIndex: 0,
  variationLabel: 'Foco peito',
  variationCount: 2,
};
const single = {
  routineName: 'Ficha C',
  variationIndex: 0,
  variationLabel: 'C',
  variationCount: 1,
};
const other = {
  routineName: 'Peito e costas',
  variationIndex: 0,
  variationLabel: '1',
  variationCount: 2,
};
const done = (kind: SetKind, loadGrams: number, reps: number, loadType: LoadType = 'total') =>
  ({ kind, measure: 'reps', loadGrams, reps, completedAt: 1, loadType }) as const;

describe('work of a set', () => {
  it('multiplies the load in grams by the repetitions', () => {
    expect(setWork(62500, 7, 'total')).toBe(437500);
  });

  it('counts a load recorded per side twice: 20 kg each side × 12 = 480 kg', () => {
    expect(setWork(20_000, 12, 'per_side')).toBe(480_000);
    expect(setWork(20_000, 12, 'total')).toBe(240_000);
  });
});

describe('work of a list of sets', () => {
  it('counts each set of a list by the way its load was recorded', () => {
    const sets = [
      done('work', 20_000, 12, 'per_side'),
      done('work', 40_000, 10, 'total'),
      done('warmup', 20_000, 12, 'per_side'),
    ];
    expect(setsWork(sets)).toBe(880_000);
  });

  it('sums the done work sets, as in the design example', () => {
    const sets = [done('work', 80000, 8), done('work', 80000, 8), done('work', 80000, 7)];
    expect(setsWork(sets)).toBe(1840000);
    expect(formatWork(setsWork(sets))).toBe('1.840 kg');
  });

  it('leaves warm-up, pending and timed sets out of the work', () => {
    const sets = [
      done('warmup', 40000, 12),
      {
        kind: 'work',
        measure: 'reps',
        loadGrams: 60000,
        reps: 10,
        completedAt: null,
        loadType: 'total',
      } as const,
      {
        kind: 'work',
        measure: 'time',
        loadGrams: 10000,
        reps: null,
        completedAt: 1,
        loadType: 'total',
      } as const,
      done('work', 50000, 10),
    ];
    expect(setsWork(sets.slice(0, 3))).toBe(0);
    expect(setsWork(sets)).toBe(500000);
  });

  it('leaves a timed set out of the work even when it carries reps', () => {
    const timedWithReps = {
      kind: 'work',
      measure: 'time',
      loadGrams: 50000,
      reps: 10,
      completedAt: 1,
      loadType: 'total',
    } as const;
    expect(setsWork([timedWithReps])).toBe(0);
    expect(setsWork([timedWithReps, done('work', 50000, 10)])).toBe(500000);
  });

  it('gives zero for a bodyweight set', () => {
    expect(setsWork([done('work', 0, 15)])).toBe(0);
  });

  it('gives zero for no sets and ignores a done set missing its load or reps', () => {
    expect(setsWork([])).toBe(0);
    expect(
      setsWork([
        {
          kind: 'work',
          measure: 'reps',
          loadGrams: null,
          reps: 8,
          completedAt: 1,
          loadType: 'total',
        },
        {
          kind: 'work',
          measure: 'reps',
          loadGrams: 80000,
          reps: null,
          completedAt: 1,
          loadType: 'total',
        },
      ]),
    ).toBe(0);
  });
});

describe('formatting work', () => {
  it('rounds to whole kilograms with a thousands dot', () => {
    expect(formatWork(437500)).toBe('438 kg');
    expect(formatWork(0)).toBe('0 kg');
    expect(formatWork(12345000)).toBe('12.345 kg');
    expect(formatWork(1234567000)).toBe('1.234.567 kg');
    expect(formatWorkNumber(1400000)).toBe('1.400');
    expect(formatWorkNumber(999499)).toBe('999');
  });
});

describe('comparison wording', () => {
  it('speaks of the label when it is the automatic one of a "Ficha X" with variations', () => {
    expect(compareWorkText(5634000, 5420000, a1)).toBe('214 kg a mais que na A1 anterior');
    expect(compareWorkText(5420000, 5634000, a1)).toBe('214 kg a menos que na A1 anterior');
    expect(compareWorkText(1960000, null, b2)).toBe('primeira vez da B2');
  });

  it('compares the rounded kilograms, so a difference that vanishes is equal', () => {
    expect(compareWorkText(5634000, 5634400, a1)).toBe('igual à A1 anterior');
  });

  it('speaks of the previous time for a custom name', () => {
    expect(compareWorkText(5634000, 5420000, named)).toBe('214 kg a mais que na vez anterior');
    expect(compareWorkText(5420000, 5634000, named)).toBe('214 kg a menos que na vez anterior');
    expect(compareWorkText(5634000, null, named)).toBe('primeira vez desta variação');
  });

  it('speaks of the previous time when the label is only a number', () => {
    expect(compareWorkText(5634000, 5634000, other)).toBe('igual à vez anterior');
    expect(compareWorkText(5634000, null, other)).toBe('primeira vez desta variação');
  });

  it('says "desta ficha" for a routine with a single variation', () => {
    expect(compareWorkText(5634000, null, single)).toBe('primeira vez desta ficha');
    expect(compareWorkText(5634000, 5420000, single)).toBe('214 kg a mais que na vez anterior');
  });

  it('formats the difference with a thousands dot', () => {
    expect(compareWorkText(7000000, 5420000, a1)).toBe('1.580 kg a mais que na A1 anterior');
  });

  it('says it is the first time at this place, or without a place, when it was done elsewhere', () => {
    expect(compareWorkText(900_000, null, a1, 'place')).toBe('primeira vez neste local');
    expect(compareWorkText(900_000, null, a1, 'none')).toBe('primeira vez sem local');
    expect(compareWorkText(900_000, null, single, 'place')).toBe('primeira vez neste local');
  });

  it("keeps today's sentences without firstWhere, and with a previous time", () => {
    expect(compareWorkText(900_000, null, a1)).toBe('primeira vez da A1');
    expect(compareWorkText(1960000, null, b2)).toBe('primeira vez da B2');
    expect(compareWorkText(1960000, null, b2, null)).toBe('primeira vez da B2');
    expect(compareWorkText(900_000, null, named, null)).toBe('primeira vez desta variação');
    expect(compareWorkText(900_000, null, named)).toBe('primeira vez desta variação');
    expect(compareWorkText(5634000, 5420000, a1, 'place')).toBe('214 kg a mais que na A1 anterior');
    expect(compareWorkText(5634000, 5634000, named, 'none')).toBe('igual à vez anterior');
  });
});

describe('comparison parts (mockup 180)', () => {
  it('splits the amount and "a mais" / "a menos" from the rest, with the way it went', () => {
    expect(compareWork(5634000, 5420000, a1)).toEqual({
      lead: { text: '214 kg a mais', direction: 'up' },
      rest: 'que na A1 anterior',
    });
    expect(compareWork(5420000, 5634000, named)).toEqual({
      lead: { text: '214 kg a menos', direction: 'down' },
      rest: 'que na vez anterior',
    });
  });

  it('has no lead for the same work or a first time', () => {
    expect(compareWork(5634000, 5634400, a1)).toEqual({ lead: null, rest: 'igual à A1 anterior' });
    expect(compareWork(900_000, null, a1, 'place')).toEqual({
      lead: null,
      rest: 'primeira vez neste local',
    });
  });
});

describe('the work of a set in parts', () => {
  const part = (loadGrams: number, reps: number, done = true) => ({
    plannedLoadGrams: null,
    plannedReps: null,
    loadGrams,
    reps,
    completedAt: done ? 1 : null,
    note: null,
  });

  it('is the sum of the done parts of a drop set', () => {
    const technique = {
      parts: {
        kind: 'drop_set' as const,
        pauseSeconds: null,
        items: [part(60000, 8), part(47500, 6), part(35000, 5, false)],
      },
      extras: [{ kind: 'partials' as const, plannedAmount: 2, amount: 2 }],
      ways: [],
    };
    const set = {
      kind: 'work' as const,
      measure: 'reps' as const,
      loadGrams: 60000,
      reps: 14,
      completedAt: 1,
      loadType: 'total' as const,
      technique,
    };
    expect(setsWork([set])).toBe(60000 * 8 + 47500 * 6);
  });

  it('counts a side twice in a rest-pause of 67,6 kg × 9+4+3', () => {
    const technique = {
      parts: {
        kind: 'rest_pause' as const,
        pauseSeconds: null,
        items: [part(67600, 9), part(67600, 4), part(67600, 3)],
      },
      extras: [],
      ways: [],
    };
    const set = {
      kind: 'work' as const,
      measure: 'reps' as const,
      loadGrams: 67600,
      reps: 16,
      completedAt: 1,
      loadType: 'per_side' as const,
      technique,
    };
    expect(setsWork([set])).toBe(2 * 67600 * 16);
  });
});
