import type { LoadType } from '@/domain/loadType';

import type { ExerciseSession, SessionSet } from '../evolution';

type Day = { month: number; day: number };

/** A done set of the bench press by reps; `order` places its completion time within the workout. */
export function repsSet(
  start: number,
  order: number,
  kind: SessionSet['kind'],
  loadKg: number,
  reps: number,
  loadType: LoadType = 'total',
): SessionSet {
  return {
    kind,
    measure: 'reps',
    loadGrams: Math.round(loadKg * 1000),
    reps,
    seconds: null,
    completedAt: start + order * 120_000,
    loadType,
  };
}

function benchSession(
  { month, day }: Day,
  position: number,
  workSets: readonly (readonly [number, number])[],
): ExerciseSession {
  const startedAt = new Date(2026, month - 1, day, 18, 0).getTime();
  return {
    workoutId: `w-${month}-${day}`,
    date: `2026-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`,
    startedAt,
    title: 'Ficha A, Foco peito',
    titleParts: { name: 'Ficha A', variation: 'Foco peito' },
    placeId: null,
    placeName: null,
    routineName: 'Ficha A',
    variationLabel: 'Foco peito',
    position,
    sets: [
      repsSet(startedAt, 0, 'warmup', 40, 12),
      ...workSets.map(([load, reps], index) => repsSet(startedAt, index + 1, 'work', load, reps)),
    ],
  };
}

/**
 * The eight sessions of the bench press of mockup 30, oldest first, each with a warm-up of
 * 40 kg × 12 before the work sets. The 20/10 and 18/11 sessions were done in the 3rd position.
 */
export const bench: ExerciseSession[] = [
  benchSession({ month: 9, day: 29 }, 1, [
    [65, 10],
    [70, 8],
  ]),
  benchSession({ month: 10, day: 6 }, 1, [
    [65, 10],
    [70, 9],
  ]),
  benchSession({ month: 10, day: 13 }, 1, [
    [70, 10],
    [72.5, 6],
  ]),
  benchSession({ month: 10, day: 20 }, 3, [
    [62.5, 10],
    [67.5, 6],
  ]),
  benchSession({ month: 11, day: 3 }, 1, [
    [70, 10],
    [72.5, 8],
  ]),
  benchSession({ month: 11, day: 11 }, 1, [
    [70, 10],
    [75, 7],
  ]),
  benchSession({ month: 11, day: 18 }, 3, [
    [65, 10],
    [70, 6],
  ]),
  benchSession({ month: 11, day: 26 }, 1, [
    [70, 10],
    [75, 8],
  ]),
];
