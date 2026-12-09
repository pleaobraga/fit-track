import type { LoadType } from '@/domain/loadType';
import type { RoutineExerciseDraft, SetDraft } from '@/domain/routines/types';
import type { Part, PartsKind, Technique } from '@/domain/techniques/types';
import type { WorkoutExercise, WorkoutSet } from '@/domain/workouts/types';

import { applyParts, addPart, removePartAt, toggleExtra } from '@/domain/techniques/ops';

import { changedSetLines, loadsLine, offerLine, savedLine, setsOffer } from './saveSets';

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

describe('setsOffer with techniques (mockup 238)', () => {
  const part = (
    plannedKg: number | null,
    plannedReps: number | null,
    done?: [number, number],
  ): Part => ({
    plannedLoadGrams: plannedKg === null ? null : plannedKg * 1000,
    plannedReps,
    loadGrams: done ? done[0] * 1000 : null,
    reps: done ? done[1] : null,
    completedAt: done ? 1 : null,
    note: null,
  });
  const tech = (kind: PartsKind, parts: Part[], extra: Partial<Technique> = {}): Technique => ({
    parts: { kind, pauseSeconds: null, items: parts },
    extras: [],
    ways: [],
    ...extra,
  });
  /** The routine: Trab. 1 plain, Trab. 2 with `planned` (or plain). */
  const routineWith = (planned: Technique | null) =>
    entry([
      plan('work', 60_000, 8),
      planned ? { ...plan('work', 60_000, 15), technique: planned } : plan('work', 60_000, 8),
    ]);
  const today = (technique: Technique | null, loadKg = 60, reps = 8) =>
    exercise([
      set('work', { loadGrams: 60_000, reps: 8 }),
      set('work', { loadGrams: loadKg * 1000, reps, technique }),
    ]);

  it('offers the sets with a detail when a parts technique came in', () => {
    const offer = setsOffer(
      routineWith(null),
      today(
        tech('rest_pause', [part(60, 8, [60, 8]), part(60, 4, [60, 4]), part(60, 3, [60, 3])]),
        60,
        15,
      ),
    );
    expect(offer?.kind).toBe('sets');
    expect(offer?.detail).toBe('Trab. 2 com rest-pause');
    // The done technique becomes a plan: each part's done pair is its planned pair, nothing done.
    expect(offer?.next[1]?.technique?.parts?.items).toEqual([
      part(60, 8),
      part(60, 4),
      part(60, 3),
    ]);
    expect(offer?.next[0]).not.toHaveProperty('technique');
  });

  it('offers the sets when it went out, changed, or the number of parts differs', () => {
    const planned = tech('drop_set', [part(60, 8), part(45, 6)]);
    expect(setsOffer(routineWith(planned), today(null))?.detail).toBe('Trab. 2 sem drop set');
    expect(
      setsOffer(
        routineWith(planned),
        today(tech('strip_set', [part(60, 8, [60, 8]), part(45, 6, [45, 6])])),
      )?.detail,
    ).toBe('Trab. 2 strip set no lugar de drop set');
    expect(
      setsOffer(
        routineWith(planned),
        today(
          tech('drop_set', [part(60, 8, [60, 8]), part(45, 6, [45, 6]), part(30, null, [30, 5])]),
        ),
      )?.detail,
    ).toBe('Trab. 2 com 3 partes');
  });

  it('offers the sets when an extra or a way was put', () => {
    const extra = { kind: 'partials' as const, plannedAmount: null, amount: 2 };
    expect(
      setsOffer(routineWith(null), today({ parts: null, extras: [extra], ways: [] }))?.detail,
    ).toBe('Trab. 2 com parciais');
    expect(
      setsOffer(
        routineWith(null),
        today({ parts: null, extras: [], ways: [{ kind: 'peak', seconds: 2 }] }),
      )?.detail,
    ).toBe('Trab. 2 com pico de contração');
  });

  it('offers the loads when only a done part has another load', () => {
    const planned = tech('drop_set', [part(60, 8), part(45, 6)]);
    const offer = setsOffer(
      routineWith(planned),
      today(tech('drop_set', [part(60, 8, [60, 8]), part(45, 6, [47.5, 6])]), 60, 14),
    );
    expect(offer?.kind).toBe('loads');
    expect(offer?.detail).toBeNull();
    expect(offer?.next[1]?.technique?.parts?.items.map((item) => item.plannedLoadGrams)).toEqual([
      60_000, 47_500,
    ]);
    // The planned repetitions stay the routine's.
    expect(offer?.next[1]?.technique?.parts?.items.map((item) => item.plannedReps)).toEqual([8, 6]);
  });

  it('makes no offer for the repetitions of the parts, the pause or the seconds of a way', () => {
    const planned = tech('rest_pause', [part(60, 8), part(60, 4)], {
      ways: [{ kind: 'peak', seconds: 2 }],
    });
    const done = tech('rest_pause', [part(60, 8, [60, 10]), part(60, 4, [60, 2])], {
      ways: [{ kind: 'peak', seconds: 3 }],
    });
    expect(
      setsOffer(
        routineWith(planned),
        today({ ...done, parts: { ...done.parts!, pauseSeconds: 25 } }, 60, 12),
      ),
    ).toBeNull();
  });
});

describe('changedSetLines (mockup 250 · Tela 2)', () => {
  const numbers = { plannedLoadGrams: 20_000, plannedReps: 10, loadGrams: null, reps: null };
  const work = (technique: Technique | null = null): SetDraft => ({
    kind: 'work',
    loadGrams: 20_000,
    reps: 10,
    seconds: null,
    technique,
  });
  const drop = (count: number): Technique => {
    let technique = applyParts(null, 'drop_set', numbers);
    while ((technique.parts?.items.length ?? 0) < count) technique = addPart(technique);
    while ((technique.parts?.items.length ?? 0) > count)
      technique = removePartAt(technique, (technique.parts?.items.length ?? 1) - 1);
    return technique;
  };

  it('is null when no set changed its parts, extras or ways', () => {
    expect(changedSetLines([work(drop(3))], [work(drop(3))])).toBeNull();
  });

  it('says the set whose number of parts changed, on both sides', () => {
    expect(changedSetLines([work(), work(drop(8))], [work(), work(drop(3))])).toEqual({
      planned: 'Trab. 2 · drop set em 8 partes',
      next: 'Trab. 2 · drop set em 3 partes',
    });
  });

  it('says an extra or a way that came in or went out', () => {
    const partials = toggleExtra(null, 'partials');
    expect(changedSetLines([work()], [work(partials)])).toEqual({
      planned: 'Trab. 1 · sem parciais',
      next: 'Trab. 1 · com parciais',
    });
    expect(changedSetLines([work(partials)], [work()])).toEqual({
      planned: 'Trab. 1 · com parciais',
      next: 'Trab. 1 · sem parciais',
    });
  });

  it('leaves out a technique that came in, went out or was replaced: the names differ', () => {
    expect(changedSetLines([work()], [work(drop(3))])).toBeNull();
  });

  it('says the first changed set and how many more', () => {
    expect(
      changedSetLines(
        [work(drop(8)), work(drop(8)), work(drop(8))],
        [work(drop(3)), work(drop(3)), work(drop(4))],
      ),
    ).toEqual({
      planned: 'Trab. 1 · drop set em 8 partes e mais 2 séries',
      next: 'Trab. 1 · drop set em 3 partes e mais 2 séries',
    });
  });
});
