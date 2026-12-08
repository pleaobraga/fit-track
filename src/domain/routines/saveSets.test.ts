import type { LoadType } from '@/domain/loadType';
import type { RoutineExerciseDraft, SetDraft } from '@/domain/routines/types';
import type { WorkoutExercise, WorkoutSet } from '@/domain/workouts/types';

import { loadsLine, offerLine, savedLine, setsOffer } from './saveSets';

const plan = (kind: SetDraft['kind'], loadGrams: number | null, reps: number | null): SetDraft => ({
  kind,
  loadGrams,
  reps,
  seconds: null,
});

function entry(sets: SetDraft[], loadType: LoadType = 'total'): RoutineExerciseDraft {
  return {
    exerciseId: 'squat',
    exerciseName: 'Agachamento livre',
    groupName: 'Quadríceps',
    measure: 'reps',
    loadType,
    sets,
  };
}

let nextId = 0;
function set(
  kind: WorkoutSet['kind'],
  values: Partial<WorkoutSet> & { done?: boolean } = {},
): WorkoutSet {
  const { done = true, ...rest } = values;
  nextId += 1;
  return {
    id: `s${nextId}`,
    kind,
    measure: 'reps',
    planned: true,
    plannedLoadGrams: null,
    plannedReps: null,
    plannedSeconds: null,
    loadGrams: null,
    reps: null,
    seconds: null,
    completedAt: done ? 1 : null,
    loadType: 'total',
    ...rest,
  };
}

function exercise(sets: WorkoutSet[], extra: Partial<WorkoutExercise> = {}): WorkoutExercise {
  return {
    id: 'we1',
    exerciseId: 'squat',
    exerciseName: 'Agachamento livre',
    groupName: 'Quadríceps',
    originalExerciseName: null,
    defaultMeasure: 'reps',
    defaultLoadType: 'total',
    skipped: false,
    sets,
    ...extra,
  };
}

// The routine of the examples: 1 warm-up and 2 work sets, 60 kg of work.
const routine = entry([
  plan('warmup', 40_000, 12),
  plan('work', 60_000, 8),
  plan('work', 60_000, 8),
]);

describe('setsOffer', () => {
  it('offers nothing when today matches the routine', () => {
    const today = exercise([
      set('warmup', { loadGrams: 40_000, reps: 12 }),
      set('work', { loadGrams: 60_000, reps: 8 }),
      set('work', { loadGrams: 60_000, reps: 8 }),
    ]);
    expect(setsOffer(routine, today)).toBeNull();
  });

  it('offers nothing when only the reps differ (user: "se alterar repetições isso não deve aparecer")', () => {
    const today = exercise([
      set('warmup', { loadGrams: 40_000, reps: 15 }),
      set('work', { loadGrams: 60_000, reps: 10 }),
      set('work', { loadGrams: 60_000, reps: 6 }),
    ]);
    expect(setsOffer(routine, today)).toBeNull();
  });

  it('offers nothing when only the time of a timed set differs', () => {
    const timed = entry([{ kind: 'work', loadGrams: null, reps: null, seconds: 60 }]);
    const today = exercise([set('work', { measure: 'time', seconds: 90 })], {
      defaultMeasure: 'time',
    });
    expect(setsOffer(timed, today)).toBeNull();
  });

  it('offers nothing for a skipped exercise or one with no set done', () => {
    const changed = [set('warmup', { loadGrams: 40_000, reps: 12 }), set('work'), set('work')];
    expect(setsOffer(routine, exercise(changed, { skipped: true }))).toBeNull();
    const nothingDone = exercise([
      set('warmup', { done: false }),
      set('warmup', { done: false }),
      set('work', { done: false }),
    ]);
    expect(setsOffer(routine, nothingDone)).toBeNull();
  });

  it("offers the sets when their kinds differ, today's values for the done ones and the planned for the rest", () => {
    const today = exercise([
      set('warmup', { loadGrams: 40_000, reps: 12 }),
      set('warmup', { loadGrams: 50_000, reps: 10 }),
      set('work', { loadGrams: 67_600, reps: 8 }),
      set('work', { done: false, plannedLoadGrams: 60_000, plannedReps: 8 }),
    ]);
    const offer = setsOffer(routine, today);
    expect(offer?.kind).toBe('sets');
    expect(offer?.planned).toEqual(routine.sets);
    expect(offer?.next).toEqual([
      plan('warmup', 40_000, 12),
      plan('warmup', 50_000, 10),
      plan('work', 67_600, 8),
      plan('work', 60_000, 8),
    ]);
  });

  it('offers the loads when a done set has another load than a planned one, keeping the planned reps', () => {
    const today = exercise([
      set('warmup', { loadGrams: 40_000, reps: 15 }),
      set('work', { loadGrams: 67_600, reps: 9 }),
      set('work', { loadGrams: 67_600, reps: 7 }),
    ]);
    const offer = setsOffer(routine, today);
    expect(offer?.kind).toBe('loads');
    expect(offer?.next).toEqual([
      plan('warmup', 40_000, 12),
      plan('work', 67_600, 8),
      plan('work', 67_600, 8),
    ]);
  });

  it('keeps the planned load of a set not done in the loads case', () => {
    const today = exercise([
      set('warmup', { loadGrams: 40_000, reps: 12 }),
      set('work', { loadGrams: 67_600, reps: 8 }),
      set('work', { done: false }),
    ]);
    expect(setsOffer(routine, today)?.next[2]).toEqual(plan('work', 60_000, 8));
  });

  it('does not count a load against an empty planned one, but saves it once there is an offer', () => {
    const noLoads = entry([plan('warmup', null, 12), plan('work', 60_000, 8)]);
    const sameWork = exercise([
      set('warmup', { loadGrams: 30_000, reps: 12 }),
      set('work', { loadGrams: 60_000, reps: 8 }),
    ]);
    expect(setsOffer(noLoads, sameWork)).toBeNull();
    const heavierWork = exercise([
      set('warmup', { loadGrams: 30_000, reps: 12 }),
      set('work', { loadGrams: 62_500, reps: 8 }),
    ]);
    expect(setsOffer(noLoads, heavierWork)?.next).toEqual([
      plan('warmup', 30_000, 12),
      plan('work', 62_500, 8),
    ]);
  });

  it("compares and saves loads in the exercise's load type", () => {
    const perSide = entry([plan('work', 33_800, 8)], 'per_side');
    const sameInTotal = exercise([set('work', { loadGrams: 67_600, reps: 8, loadType: 'total' })], {
      defaultLoadType: 'per_side',
    });
    expect(setsOffer(perSide, sameInTotal)).toBeNull();
    const heavier = exercise([set('work', { loadGrams: 80_000, reps: 8, loadType: 'total' })], {
      defaultLoadType: 'per_side',
    });
    expect(setsOffer(perSide, heavier)?.next).toEqual([plan('work', 40_000, 8)]);
  });
});

describe('the lines of an offer', () => {
  it('says the heaviest work load in the routine and today, in total kg', () => {
    const today = exercise([
      set('warmup', { loadGrams: 40_000, reps: 12 }),
      set('work', { loadGrams: 65_000, reps: 8 }),
      set('work', { loadGrams: 67_600, reps: 8 }),
    ]);
    const offer = setsOffer(routine, today);
    if (offer === null) throw new Error('expected an offer');
    expect(offerLine(offer)).toEqual({ kind: 'loads', planned: 60_000, today: 67_600 });
    expect(loadsLine({ planned: 60_000, today: 67_600 })).toBe('na ficha 60 kg · hoje 67,6 kg');
    expect(savedLine(offer)).toBe('agora 67,6 kg');
  });

  it('doubles a per-side load to say it in total kg', () => {
    const perSide = entry([plan('work', 30_000, 8)], 'per_side');
    const today = exercise([set('work', { loadGrams: 33_800, reps: 8, loadType: 'per_side' })], {
      defaultLoadType: 'per_side',
    });
    const offer = setsOffer(perSide, today);
    if (offer === null) throw new Error('expected an offer');
    expect(offerLine(offer)).toEqual({ kind: 'loads', planned: 60_000, today: 67_600 });
  });

  it('says the sets of the routine and of today', () => {
    const today = exercise([
      set('warmup', { loadGrams: 40_000, reps: 12 }),
      set('warmup', { loadGrams: 50_000, reps: 10 }),
      set('work', { loadGrams: 60_000, reps: 8 }),
      set('work', { loadGrams: 60_000, reps: 8 }),
      set('work', { loadGrams: 60_000, reps: 8 }),
      set('work', { loadGrams: 60_000, reps: 8 }),
    ]);
    const offer = setsOffer(routine, today);
    if (offer === null) throw new Error('expected an offer');
    expect(offerLine(offer)).toEqual({
      kind: 'sets',
      planned: '1 aquec. + 2 trab.',
      next: '2 aquec. + 4 trab.',
    });
    expect(savedLine(offer)).toBe('agora 2 aquec. + 4 trab.');
  });
});
