import type { LoadType } from '@/domain/loadType';
import type { Measure } from '@/domain/measure';
import type { SetKind, WorkoutExercise, WorkoutSet } from '@/domain/workouts/types';

import { workoutBreakdown } from './workoutBreakdown';

const at = (hour: number, minute: number) => new Date(2026, 10, 26, hour, minute).getTime();

type SetSpec = {
  kind?: SetKind;
  measure?: Measure;
  loadGrams?: number | null;
  reps?: number | null;
  seconds?: number | null;
  completedAt?: number | null;
  loadType?: LoadType;
};

let nextId = 0;
const makeSet = (spec: SetSpec): WorkoutSet => {
  nextId += 1;
  return {
    id: `set-${nextId}`,
    kind: spec.kind ?? 'work',
    measure: spec.measure ?? 'reps',
    planned: true,
    plannedLoadGrams: null,
    plannedReps: null,
    plannedSeconds: null,
    loadGrams: spec.loadGrams ?? null,
    reps: spec.reps ?? null,
    seconds: spec.seconds ?? null,
    completedAt: spec.completedAt ?? null,
    loadType: spec.loadType ?? 'total',
  };
};

const exercise = (
  name: string,
  groupName: string,
  sets: SetSpec[],
  skipped = false,
): WorkoutExercise => ({
  id: `we-${name}`,
  exerciseId: `ex-${name}`,
  exerciseName: name,
  groupName,
  originalExerciseName: null,
  defaultMeasure: 'reps',
  defaultLoadType: 'total',
  skipped,
  sets: sets.map(makeSet),
});

const repsSet = (loadKg: number, reps: number, completedAt: number | null): SetSpec => ({
  loadGrams: loadKg * 1000,
  reps,
  completedAt,
});

describe('workoutBreakdown', () => {
  it('lists the exercises in the order they were done, then the ones with nothing done', () => {
    const { byExercise } = workoutBreakdown({
      pastEntry: false,
      exercises: [
        exercise('Leg press', 'Pernas', [repsSet(100, 10, at(18, 30))]),
        exercise('Remada', 'Costas', [repsSet(50, 10, at(18, 20))]),
        exercise('Rosca', 'Bíceps', [repsSet(20, 10, null)]),
      ],
    });
    expect(byExercise.map((item) => item.name)).toEqual(['Remada', 'Leg press', 'Rosca']);
    expect(byExercise[2]?.work).toBe(0);
  });

  it('puts a skipped exercise with a done set where its first done set puts it', () => {
    const { byExercise } = workoutBreakdown({
      pastEntry: false,
      exercises: [
        exercise('Leg press', 'Pernas', [repsSet(100, 10, at(18, 30))]),
        exercise('Remada', 'Costas', [repsSet(50, 10, at(18, 20)), repsSet(50, 10, null)], true),
      ],
    });
    expect(byExercise.map((item) => item.name)).toEqual(['Remada', 'Leg press']);
  });

  it('puts an exercise with only a warm-up done after the done ones, in list order', () => {
    const { byExercise } = workoutBreakdown({
      pastEntry: false,
      exercises: [
        exercise('Rosca', 'Bíceps', [
          { kind: 'warmup', loadGrams: 10000, reps: 12, completedAt: at(18, 5) },
          repsSet(20, 10, null),
        ]),
        exercise('Leg press', 'Pernas', [repsSet(100, 10, at(18, 30))]),
        exercise('Remada', 'Costas', [repsSet(50, 10, null)]),
      ],
    });
    // The warm-up of the first exercise came earlier, but it does not count as having done it.
    expect(byExercise.map((item) => item.name)).toEqual(['Leg press', 'Rosca', 'Remada']);
  });

  it('orders an exercise by its first done set, warm-up included, once a work set is done', () => {
    const { byExercise } = workoutBreakdown({
      pastEntry: false,
      exercises: [
        exercise('Leg press', 'Pernas', [repsSet(100, 10, at(18, 30))]),
        exercise('Rosca', 'Bíceps', [
          { kind: 'warmup', loadGrams: 10000, reps: 12, completedAt: at(18, 5) },
          repsSet(20, 10, at(18, 40)),
        ]),
      ],
    });
    expect(byExercise.map((item) => item.name)).toEqual(['Rosca', 'Leg press']);
  });

  it('keeps the list order for a workout launched for a past day', () => {
    const { byExercise } = workoutBreakdown({
      pastEntry: true,
      exercises: [
        exercise('Leg press', 'Pernas', [repsSet(100, 10, at(18, 30))]),
        exercise('Remada', 'Costas', [repsSet(50, 10, at(18, 20))]),
        exercise('Rosca', 'Bíceps', [repsSet(20, 10, null)]),
      ],
    });
    expect(byExercise.map((item) => item.name)).toEqual(['Leg press', 'Remada', 'Rosca']);
  });

  it('sums the work per exercise and per group, in order of first appearance', () => {
    const breakdown = workoutBreakdown({
      pastEntry: false,
      exercises: [
        exercise('Remada', 'Costas', [
          repsSet(62.5, 10, at(18, 20)),
          repsSet(62.5, 10, at(18, 25)),
        ]),
        exercise('Leg press', 'Pernas', [repsSet(100, 10, at(18, 30))]),
        exercise('Puxada', 'Costas', [
          repsSet(57.5, 10, at(18, 40)),
          repsSet(57.5, 10, at(18, 45)),
        ]),
      ],
    });
    expect(breakdown.byExercise.map((item) => [item.name, item.work])).toEqual([
      ['Remada', 1250000],
      ['Leg press', 1000000],
      ['Puxada', 1150000],
    ]);
    expect(breakdown.byGroup).toEqual([
      { group: 'Costas', work: 2400000 },
      { group: 'Pernas', work: 1000000 },
    ]);
    expect(breakdown.work).toBe(3400000);
    expect(breakdown.byExercise[0]).toMatchObject({
      id: 'we-Remada',
      groupName: 'Costas',
      timedSeconds: null,
    });
  });

  it('shows the total time of a timed exercise, keeps it out of the work and leaves a timed-only group out', () => {
    const breakdown = workoutBreakdown({
      pastEntry: false,
      exercises: [
        exercise('Remada', 'Costas', [repsSet(50, 10, at(18, 20))]),
        exercise('Prancha', 'Abdômen', [
          { measure: 'time', seconds: 50, completedAt: at(18, 30) },
          { measure: 'time', seconds: 45, completedAt: at(18, 33) },
          { measure: 'time', seconds: 40, completedAt: null },
        ]),
      ],
    });
    const plank = breakdown.byExercise.find((item) => item.name === 'Prancha');
    expect(plank?.timedSeconds).toBe(95);
    expect(plank?.work).toBe(0);
    expect(breakdown.byGroup.map((item) => item.group)).toEqual(['Costas']);
    expect(breakdown.hasTimedSets).toBe(true);
    expect(breakdown.work).toBe(500000);
  });

  it('does not say there are timed sets when none of them is done', () => {
    const breakdown = workoutBreakdown({
      pastEntry: false,
      exercises: [
        exercise('Prancha', 'Abdômen', [{ measure: 'time', seconds: 40, completedAt: null }]),
      ],
    });
    expect(breakdown.hasTimedSets).toBe(false);
    expect(breakdown.byExercise[0]?.timedSeconds).toBeNull();
    expect(breakdown.byGroup).toEqual([]);
  });

  it('does not say there are timed sets when only a warm-up is done by time', () => {
    const breakdown = workoutBreakdown({
      pastEntry: false,
      exercises: [
        exercise('Prancha', 'Abdômen', [
          { kind: 'warmup', measure: 'time', seconds: 20, completedAt: at(18, 10) },
          { measure: 'time', seconds: 40, completedAt: null },
        ]),
        exercise('Remada', 'Costas', [repsSet(50, 10, at(18, 20))]),
      ],
    });
    expect(breakdown.hasTimedSets).toBe(false);
  });

  it('counts the reps sets of an exercise that also has timed sets', () => {
    const breakdown = workoutBreakdown({
      pastEntry: false,
      exercises: [
        exercise('Prancha com peso', 'Abdômen', [
          repsSet(10, 12, at(18, 20)),
          { measure: 'time', loadGrams: 10000, seconds: 30, completedAt: at(18, 22) },
        ]),
      ],
    });
    expect(breakdown.byExercise[0]).toMatchObject({ work: 120000, timedSeconds: 30 });
    expect(breakdown.byGroup).toEqual([{ group: 'Abdômen', work: 120000 }]);
    expect(breakdown.hasTimedSets).toBe(true);
  });

  it('ignores warm-up sets in the work and in the time', () => {
    const breakdown = workoutBreakdown({
      pastEntry: false,
      exercises: [
        exercise('Supino reto', 'Peito', [
          { kind: 'warmup', loadGrams: 20000, reps: 12, completedAt: at(18, 10) },
          { kind: 'warmup', measure: 'time', seconds: 20, completedAt: at(18, 11) },
          repsSet(60, 10, at(18, 15)),
        ]),
      ],
    });
    expect(breakdown.byExercise[0]).toMatchObject({ work: 600000, timedSeconds: null });
  });

  it('gives zero work, and no NaN anywhere, when every load is zero', () => {
    const breakdown = workoutBreakdown({
      pastEntry: false,
      exercises: [
        exercise('Flexão', 'Peito', [repsSet(0, 15, at(18, 20)), repsSet(0, 12, at(18, 22))]),
        exercise('Barra', 'Costas', [repsSet(0, 8, at(18, 30))]),
      ],
    });
    expect(breakdown.work).toBe(0);
    expect(breakdown.byExercise.map((item) => item.work)).toEqual([0, 0]);
    expect(breakdown.byGroup).toEqual([
      { group: 'Peito', work: 0 },
      { group: 'Costas', work: 0 },
    ]);
    const numbers = [
      breakdown.work,
      ...breakdown.byExercise.map((item) => item.work),
      ...breakdown.byGroup.map((item) => item.work),
    ];
    expect(numbers.every(Number.isFinite)).toBe(true);
  });

  it('counts the per-side sets twice, in the exercise, in its group and in the total', () => {
    const perSide = (loadKg: number, reps: number, completedAt: number): SetSpec => ({
      ...repsSet(loadKg, reps, completedAt),
      loadType: 'per_side',
    });
    const breakdown = workoutBreakdown({
      pastEntry: false,
      exercises: [
        exercise('Crucifixo', 'Peito', [
          perSide(20, 12, at(18, 10)),
          repsSet(40, 10, at(18, 15)),
          { ...perSide(20, 12, at(18, 5)), kind: 'warmup' },
        ]),
        exercise('Supino', 'Peito', [repsSet(60, 10, at(18, 30))]),
      ],
    });
    expect(breakdown.byExercise.map((item) => [item.name, item.work])).toEqual([
      ['Crucifixo', 880_000],
      ['Supino', 600_000],
    ]);
    expect(breakdown.byGroup).toEqual([{ group: 'Peito', work: 1_480_000 }]);
    expect(breakdown.work).toBe(1_480_000);
  });

  it('is empty for a workout without exercises', () => {
    expect(workoutBreakdown({ pastEntry: false, exercises: [] })).toEqual({
      work: 0,
      byExercise: [],
      byGroup: [],
      hasTimedSets: false,
    });
  });
});
