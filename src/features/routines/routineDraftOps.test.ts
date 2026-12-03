import type { LoadType } from '@/domain/loadType';
import type { RoutineDraft, RoutineExerciseDraft } from '@/domain/routines/types';

import { setLoadTypeFor } from './routineDraftOps';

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
