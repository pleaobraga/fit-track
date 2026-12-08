import type { SliceSet, SliceWorkout } from '@/domain/analysis/slices';

/** A done work set by reps: its group, exercise, load in kg and reps. */
export type Done = [group: string, exercise: string, loadKg: number, reps: number];

const GROUP_IDS: Record<string, string> = {
  Costas: 'g-costas',
  Bíceps: 'g-biceps',
  Abdômen: 'g-abs',
};

export const PUXADA = 'Puxada alta pela frente';
export const CURVADA = 'Remada curvada com barra';
export const BAIXA = 'Remada baixa na polia';
export const ROSCA_W = 'Rosca direta com barra W';
export const MARTELO = 'Rosca martelo';

const MINUTE_MS = 60_000;

export function sliceSet(
  [group, exercise, loadKg, reps]: Done,
  extra: Partial<SliceSet> = {},
): SliceSet {
  return {
    exerciseId: `ex-${exercise}`,
    exerciseName: exercise,
    groupId: GROUP_IDS[group] ?? group,
    groupName: group,
    kind: 'work',
    measure: 'reps',
    loadGrams: loadKg * 1000,
    reps,
    completedAt: 1,
    loadType: 'total',
    ...extra,
  };
}

export function sliceSession(
  date: string,
  done: Done[],
  extra: { sets?: SliceSet[]; minutes?: number } & Partial<SliceWorkout> = {},
): SliceWorkout {
  const { sets = [], minutes = 45, ...rest } = extra;
  return {
    workoutId: `w-${date}`,
    routineId: 'r-b',
    routineName: 'Ficha B',
    titleParts: { name: 'Ficha B', variation: null },
    date,
    startedAt: new Date(`${date}T18:00:00`).getTime(),
    placeId: null,
    placeName: null,
    timesKnown: true,
    elapsedMs: minutes * MINUTE_MS,
    sets: [...done.map((item) => sliceSet(item)), ...sets],
    ...rest,
  };
}

/** The emulator's Ficha B, without place (mockups 199 and 200): 4.230, 5.432, 5.679 and 5.512 kg. */
export const FICHA_B: SliceWorkout[] = [
  sliceSession(
    '2026-11-03',
    [
      ['Costas', PUXADA, 50, 30],
      ['Costas', CURVADA, 50, 24],
      ['Costas', BAIXA, 45, 20],
      ['Bíceps', ROSCA_W, 25, 18],
      ['Bíceps', MARTELO, 12, 15],
    ],
    { minutes: 34 },
  ),
  sliceSession(
    '2026-11-10',
    [
      ['Costas', PUXADA, 60, 27],
      ['Costas', CURVADA, 55, 22],
      ['Costas', BAIXA, 55, 28],
      ['Bíceps', ROSCA_W, 25, 30],
      ['Bíceps', MARTELO, 13, 24],
    ],
    {
      minutes: 64,
      // Out of the work: a warm-up, a pending set and a set by time.
      sets: [
        sliceSet(['Costas', PUXADA, 30, 10], { kind: 'warmup' }),
        sliceSet(['Costas', PUXADA, 60, 10], { completedAt: null }),
        sliceSet(['Abdômen', 'Prancha', 0, 0], { measure: 'time', reps: null }),
      ],
    },
  ),
  sliceSession(
    '2026-11-18',
    [
      ['Costas', PUXADA, 60, 29],
      ['Costas', CURVADA, 55, 21],
      ['Costas', BAIXA, 55, 29],
      ['Bíceps', ROSCA_W, 27.5, 30],
      ['Bíceps', MARTELO, 13, 28],
    ],
    { minutes: 64 },
  ),
  sliceSession(
    '2026-11-24',
    [
      ['Costas', PUXADA, 62.5, 30],
      ['Costas', CURVADA, 57.5, 15],
      ['Costas', BAIXA, 57.5, 29],
      ['Bíceps', ROSCA_W, 27.5, 27],
      ['Bíceps', MARTELO, 13, 28],
    ],
    { minutes: 49 },
  ),
];

/** One more Ficha B, older, at another place: the row of places shows. */
export const FICHA_B_AT_CENTRO = sliceSession(
  '2026-10-27',
  [
    ['Costas', PUXADA, 55, 30],
    ['Bíceps', MARTELO, 12, 30],
  ],
  { placeId: 'p-centro', placeName: 'Academia Centro', minutes: 40 },
);
