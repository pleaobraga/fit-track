import type { LoadType } from '@/domain/loadType';
import type { RoutineDraft, RoutineExerciseDraft } from '@/domain/routines/types';

import {
  draftKey,
  duplicateVariationAt,
  joinExercisesAt,
  removeExerciseAt,
  separateGroupAt,
  setGroupKindAt,
  setLoadTypeFor,
  setTechniqueAt,
} from './routineDraftOps';

function exercise(
  exerciseId: string,
  loadType: LoadType,
  loadGrams: number | null = 80_000,
): RoutineExerciseDraft {
  return {
    exerciseId,
    exerciseName: exerciseId,
    groupName: 'Peito',
    measure: 'reps',
    loadType,
    sets: [{ kind: 'work', loadGrams, reps: 10 }],
  };
}

const DRAFT: RoutineDraft = {
  name: 'Ficha A',
  restSeconds: 60,
  recurrence: { type: 'rest_days', restDays: 3 },
  startDate: '2026-11-26',
  variations: [
    { exercises: [exercise('fly', 'total'), exercise('pull-up', 'total')] },
    { exercises: [exercise('pull-up', 'total'), exercise('fly', 'total', 25_000)] },
  ],
};

describe('setLoadTypeFor', () => {
  it('gives the type to the exercise in every variation and leaves the loads and the others alone', () => {
    const next = setLoadTypeFor(DRAFT, 'fly', 'per_side');

    expect(next.variations.map((v) => v.exercises.map((e) => e.loadType))).toEqual([
      ['per_side', 'total'],
      ['total', 'per_side'],
    ]);
    expect(next.variations.map((v) => v.exercises.map((e) => e.sets[0]?.loadGrams))).toEqual([
      [80_000, 80_000],
      [80_000, 25_000],
    ]);
  });

  it('shares what it did not change', () => {
    const next = setLoadTypeFor(DRAFT, 'fly', 'per_side');

    expect(next.variations[0]?.exercises[1]).toBe(DRAFT.variations[0]?.exercises[1]);
    expect(next.variations[0]?.exercises[0]?.sets).toBe(DRAFT.variations[0]?.exercises[0]?.sets);
  });

  it('returns the same draft when the exercise already has the type', () => {
    expect(setLoadTypeFor(DRAFT, 'fly', 'total')).toBe(DRAFT);
  });

  it('returns the same draft for an exercise the draft does not have', () => {
    expect(setLoadTypeFor(DRAFT, 'missing', 'per_side')).toBe(DRAFT);
  });
});

describe('techniques and groups in the draft', () => {
  const ex = (id: string, group?: { key: number; kind: 'bi_set' }) => ({
    exerciseId: id,
    exerciseName: id,
    groupName: 'Costas',
    sets: [{ kind: 'work' as const, loadGrams: 50000, reps: 10 }],
    ...(group ? { group } : {}),
  });
  const draftOf = (exercises: ReturnType<typeof ex>[]) => ({
    name: 'Ficha',
    restSeconds: null,
    recurrence: { type: 'rest_days' as const, restDays: 3 },
    startDate: '2026-12-09',
    variations: [{ exercises }],
  });
  const technique = {
    parts: null,
    extras: [{ kind: 'partials' as const, plannedAmount: 2, amount: null }],
    ways: [],
  };

  it('puts a technique on a set and takes it off, and the key notices', () => {
    const draft = draftOf([ex('a')]);
    const withTechnique = setTechniqueAt(draft, 0, 0, 0, technique);
    expect(withTechnique.variations[0]?.exercises[0]?.sets[0]?.technique).toEqual(technique);
    expect(draftKey(withTechnique)).not.toBe(draftKey(draft));
    const without = setTechniqueAt(withTechnique, 0, 0, 0, null);
    expect(draftKey(without)).toBe(draftKey(draft));
  });

  it('joins, renames and separates a group', () => {
    const draft = draftOf([ex('a'), ex('b'), ex('c')]);
    const joined = joinExercisesAt(draft, 0, [0, 2], 'bi_set');
    expect(joined.variations[0]?.exercises.map((e) => e.exerciseId)).toEqual(['a', 'c', 'b']);
    expect(draftKey(joined)).not.toBe(draftKey(draft));
    const renamed = setGroupKindAt(joined, 0, 1, 'superset');
    expect(renamed.variations[0]?.exercises[0]?.group?.kind).toBe('superset');
    const separated = separateGroupAt(renamed, 0, 1);
    expect(separated.variations[0]?.exercises.every((e) => !e.group)).toBe(true);
  });

  it('dissolves a group when one of its two exercises is removed', () => {
    const draft = draftOf([
      ex('a', { key: 1, kind: 'bi_set' }),
      ex('b', { key: 1, kind: 'bi_set' }),
    ]);
    const left = removeExerciseAt(draft, 0, 1);
    expect(left.variations[0]?.exercises[0]?.group ?? null).toBeNull();
  });

  it('copies techniques and groups when a variation is duplicated', () => {
    const draft = setTechniqueAt(
      draftOf([ex('a', { key: 1, kind: 'bi_set' }), ex('b', { key: 1, kind: 'bi_set' })]),
      0,
      0,
      0,
      technique,
    );
    const copy = duplicateVariationAt(draft, 0).variations[1];
    expect(copy?.exercises[0]?.sets[0]?.technique).toEqual(technique);
    expect(copy?.exercises[1]?.group).toEqual({ key: 1, kind: 'bi_set' });
  });
});
