import type { LoadType } from '@/domain/loadType';
import type { Measure } from '@/domain/measure';
import type { PartsKind, Technique } from '@/domain/techniques/types';
import type { SetKind, Workout, WorkoutExercise, WorkoutSet } from '@/domain/workouts/types';

import { workoutChanges, type ExerciseChange, type WorkoutChanges } from './workoutChanges';

type SetSpec = {
  kind?: SetKind;
  measure?: Measure;
  loadGrams?: number | null;
  reps?: number | null;
  seconds?: number | null;
  done?: boolean;
  loadType?: LoadType;
  technique?: Technique | null;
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
    completedAt: spec.done === false ? null : 1000 + nextId,
    loadType: spec.loadType ?? 'total',
    technique: spec.technique ?? null,
  };
};

const exercise = (name: string, groupName: string, sets: SetSpec[]): WorkoutExercise => ({
  id: `we-${name}-${nextId}`,
  exerciseId: `ex-${name}`,
  exerciseName: name,
  groupName,
  originalExerciseName: null,
  defaultMeasure: 'reps',
  defaultLoadType: 'total',
  skipped: false,
  sets: sets.map(makeSet),
});

const reps = (loadKg: number, ...counts: number[]): SetSpec[] =>
  counts.map((count) => ({ loadGrams: loadKg * 1000, reps: count }));
const timed = (...seconds: number[]): SetSpec[] =>
  seconds.map((value) => ({ measure: 'time', loadGrams: 0, seconds: value }));

const makeWorkout = (date: string, exercises: WorkoutExercise[]): Workout => ({
  id: `w-${date}`,
  routineId: 'r-b',
  routineName: 'Ficha B',
  routineVersion: 1,
  variationIndex: 0,
  variationLabel: 'B',
  variationCount: 1,
  restSeconds: 90,
  estimatedSeconds: 2520,
  status: 'completed',
  date,
  currentPosition: 0,
  timesKnown: true,
  placeId: null,
  placeName: null,
  pastEntry: false,
  startedAt: 0,
  endedAt: 1,
  pausedAt: null,
  segmentStartedAt: 0,
  elapsedMs: 0,
  lastSetAt: null,
  elapsedAtLastSetMs: 0,
  exercises,
});

// The emulator's Ficha B: 18/11 and 24/11 (mockup 195).
const before = makeWorkout('2026-11-18', [
  exercise('Puxada alta pela frente', 'Costas', reps(60, 11, 9, 9)),
  exercise('Remada curvada com barra', 'Costas', reps(55, 7, 8, 6)),
  exercise('Remada baixa na polia', 'Costas', reps(55, 9, 11, 9)),
  exercise('Rosca direta com barra W', 'Bíceps', reps(27.5, 10, 11, 9)),
  exercise('Rosca martelo', 'Bíceps', reps(13, 10, 10, 8)),
  exercise('Prancha', 'Abdômen', timed(50, 50, 50)),
]);
const after = makeWorkout('2026-11-24', [
  exercise('Puxada alta pela frente', 'Costas', reps(62.5, 10, 10, 10)),
  exercise('Remada curvada com barra', 'Costas', reps(57.5, 8, 7)),
  exercise('Remada baixa na polia', 'Costas', reps(57.5, 10, 9, 10)),
  exercise('Rosca direta com barra W', 'Bíceps', reps(27.5, 9, 9, 9)),
  exercise('Rosca martelo', 'Bíceps', reps(13, 9, 10, 9)),
  exercise('Prancha', 'Abdômen', timed(50, 60, 55)),
]);

const find = (changes: WorkoutChanges, name: string): ExerciseChange => {
  const found = changes.groups
    .flatMap((group) => group.exercises)
    .find((item) => item.name === name);
  if (!found) throw new Error(`no ${name}`);
  return found;
};

const reasonOf = (changes: WorkoutChanges, name: string) =>
  find(changes, name).reason.map((part) => [part.text, part.strong]);

describe('workoutChanges', () => {
  it('explains the Ficha B example', () => {
    const changes = workoutChanges(after, before);
    expect(changes.total).toMatchObject({ direction: 'down', text: '167 kg' });
    expect(changes.groups.map((group) => group.groupName)).toEqual(['Costas', 'Bíceps', 'Abdômen']);

    const costas = changes.groups[0];
    expect(costas?.exercises.map((item) => item.name)).toEqual([
      'Remada curvada com barra',
      'Puxada alta pela frente',
      'Remada baixa na polia',
    ]);
    expect(costas?.diff).toMatchObject({ direction: 'down', text: '85 kg' });
    expect(Math.round((costas?.before ?? 0) / 1000)).toBe(4490);
    expect(Math.round((costas?.after ?? 0) / 1000)).toBe(4405);

    expect(reasonOf(changes, 'Remada curvada com barra')).toEqual([
      ['3 → 2 séries', true],
      ['carga 55 → 57,5 kg', false],
    ]);
    expect(find(changes, 'Remada curvada com barra').diff).toMatchObject({
      direction: 'down',
      text: '292 kg',
    });
    expect(reasonOf(changes, 'Puxada alta pela frente')).toEqual([
      ['carga 60 → 62,5 kg', true],
      ['29 → 30 reps', false],
    ]);
    expect(find(changes, 'Puxada alta pela frente').diff).toMatchObject({
      direction: 'up',
      text: '135 kg',
    });
    expect(reasonOf(changes, 'Remada baixa na polia')).toEqual([
      ['carga 55 → 57,5 kg', true],
      ['reps iguais', false],
    ]);
    expect(reasonOf(changes, 'Rosca direta com barra W')).toEqual([
      ['30 → 27 reps', true],
      ['carga igual', false],
    ]);
    expect(reasonOf(changes, 'Rosca martelo')).toEqual([['carga e reps iguais', false]]);
    expect(find(changes, 'Rosca martelo').diff?.direction).toBe('same');

    const abdomen = changes.groups[2];
    expect(abdomen?.timedOnly).toBe(true);
    expect(find(changes, 'Prancha').diff).toBeNull();
    expect(reasonOf(changes, 'Prancha')).toEqual([['tempo 2:30 → 2:45', true]]);
  });

  it('says a timed exercise in a group with work is outside the work', () => {
    const changes = workoutChanges(
      makeWorkout('2026-11-24', [
        exercise('Supino', 'Peito', reps(30, 10)),
        exercise('Flexão isométrica', 'Peito', timed(40)),
      ]),
      makeWorkout('2026-11-18', [
        exercise('Supino', 'Peito', reps(30, 10)),
        exercise('Flexão isométrica', 'Peito', timed(30)),
      ]),
    );
    expect(changes.groups[0]?.timedOnly).toBe(false);
    expect(reasonOf(changes, 'Flexão isométrica')).toEqual([
      ['tempo 0:30 → 0:40', true],
      ['fora do trabalho', false],
    ]);
  });

  it('tells a new exercise from one not done this time', () => {
    const changes = workoutChanges(
      makeWorkout('2026-11-24', [
        exercise('Supino', 'Peito', reps(30, 10)),
        exercise('Crucifixo', 'Peito', reps(10, 12)),
        // Only warmed up: not done.
        exercise('Voador', 'Peito', [{ kind: 'warmup', loadGrams: 10000, reps: 10 }]),
      ]),
      makeWorkout('2026-11-18', [
        exercise('Supino', 'Peito', reps(30, 10)),
        exercise('Voador', 'Peito', reps(20, 10)),
      ]),
    );
    expect(reasonOf(changes, 'Crucifixo')).toEqual([['novo desta vez', true]]);
    expect(find(changes, 'Crucifixo').diff).toMatchObject({ direction: 'up', text: '120 kg' });
    expect(reasonOf(changes, 'Voador')).toEqual([['não feito desta vez', true]]);
    expect(find(changes, 'Voador').diff).toMatchObject({ direction: 'down', text: '200 kg' });
  });

  it('counts a skipped exercise and pending sets as not done', () => {
    const changes = workoutChanges(
      makeWorkout('2026-11-24', [
        exercise('Voador', 'Peito', [{ loadGrams: 20000, reps: 10, done: false }]),
      ]),
      makeWorkout('2026-11-18', [exercise('Voador', 'Peito', reps(20, 10))]),
    );
    expect(reasonOf(changes, 'Voador')).toEqual([['não feito desta vez', true]]);
  });

  it('writes one set or one rep in the singular', () => {
    const changes = workoutChanges(
      makeWorkout('2026-12-07', [
        exercise('Supino', 'Peito', reps(30, 10)),
        exercise('Prancha lateral', 'Peito', reps(10, 1)),
      ]),
      makeWorkout('2026-11-26', [
        exercise('Supino', 'Peito', reps(30, 10, 10, 10)),
        exercise('Prancha lateral', 'Peito', reps(10, 2)),
      ]),
    );
    expect(reasonOf(changes, 'Supino')).toEqual([['3 → 1 série', true]]);
    expect(reasonOf(changes, 'Prancha lateral')).toEqual([
      ['2 → 1 rep', true],
      ['carga igual', false],
    ]);
  });

  it('shows loads as totals', () => {
    const side = (kg: number): SetSpec => ({
      loadGrams: kg * 1000,
      reps: 10,
      loadType: 'per_side',
    });
    const changes = workoutChanges(
      makeWorkout('2026-11-24', [exercise('Supino com halteres', 'Peito', [side(22.5)])]),
      makeWorkout('2026-11-18', [exercise('Supino com halteres', 'Peito', [side(20)])]),
    );
    expect(reasonOf(changes, 'Supino com halteres')).toEqual([
      ['carga 40 → 45 kg', true],
      ['reps iguais', false],
    ]);
    expect(find(changes, 'Supino com halteres').diff).toMatchObject({ text: '50 kg' });
  });

  it('orders by the size of the difference, equal and timed last', () => {
    const changes = workoutChanges(
      makeWorkout('2026-11-24', [
        exercise('Prancha', 'Peito', timed(60)),
        exercise('Igual', 'Peito', reps(10, 10)),
        exercise('Pouco', 'Peito', reps(10, 11)),
        exercise('Muito', 'Peito', reps(50, 5)),
      ]),
      makeWorkout('2026-11-18', [
        exercise('Prancha', 'Peito', timed(50)),
        exercise('Igual', 'Peito', reps(10, 10)),
        exercise('Pouco', 'Peito', reps(10, 10)),
        exercise('Muito', 'Peito', reps(50, 10)),
      ]),
    );
    expect(changes.groups[0]?.exercises.map((item) => item.name)).toEqual([
      'Muito',
      'Pouco',
      'Igual',
      'Prancha',
    ]);
  });

  it('keeps the previous date and says each row for a screen reader', () => {
    const changes = workoutChanges(after, before);
    expect(changes.previousDate).toBe('2026-11-18');
    expect(find(changes, 'Remada curvada com barra').spoken).toBe(
      'Remada curvada com barra, 292 kg a menos, 3 para 2 séries, carga 55 para 57,5 kg',
    );
  });
});

describe('workoutChanges with techniques (mockup 236)', () => {
  /** A done set in parts: its row holds the first load and the summed repetitions. */
  const inParts = (kind: PartsKind, parts: [number, number][]): SetSpec => ({
    loadGrams: parts[0]![0] * 1000,
    reps: parts.reduce((sum, [, count]) => sum + count, 0),
    technique: {
      parts: {
        kind,
        pauseSeconds: null,
        items: parts.map(([kg, count]) => ({
          plannedLoadGrams: null,
          plannedReps: null,
          loadGrams: kg * 1000,
          reps: count,
          completedAt: 1,
          note: null,
        })),
      },
      extras: [],
      ways: [],
    },
  });
  const pair = (beforeSets: SetSpec[], afterSets: SetSpec[]) =>
    workoutChanges(
      makeWorkout('2026-12-09', [exercise('Supino', 'Peito', afterSets)]),
      makeWorkout('2026-12-02', [exercise('Supino', 'Peito', beforeSets)]),
    );

  it('says a technique that came in or went out in place of the weak part', () => {
    const came = pair(reps(60, 10, 9, 8), [
      ...reps(60, 10, 9),
      inParts('rest_pause', [
        [60, 8],
        [60, 4],
        [60, 3],
      ]),
    ]);
    expect(reasonOf(came, 'Supino')).toEqual([
      ['27 → 34 reps', true],
      ['com rest-pause', false],
    ]);
    expect(find(came, 'Supino').reason[1]?.technique).toBe(true);
    const went = pair(
      [
        ...reps(40, 10, 10),
        inParts('drop_set', [
          [40, 8],
          [30, 6],
          [20, 5],
        ]),
      ],
      reps(40, 10, 10, 7),
    );
    expect(reasonOf(went, 'Supino')).toEqual([
      ['39 → 27 reps', true],
      ['sem drop set', false],
    ]);
  });

  it("keeps today's reason when the technique is the same on both sides", () => {
    const changes = pair(
      [
        inParts('drop_set', [
          [40, 8],
          [30, 6],
        ]),
      ],
      [
        inParts('drop_set', [
          [40, 9],
          [30, 6],
        ]),
      ],
    );
    expect(reasonOf(changes, 'Supino')).toEqual([
      ['14 → 15 reps', true],
      ['carga igual', false],
    ]);
  });

  it('puts the sets first and the technique second when both changed', () => {
    const changes = pair(reps(60, 10, 10), [
      ...reps(60, 10, 10),
      inParts('rest_pause', [
        [62, 8],
        [62, 3],
      ]),
    ]);
    expect(reasonOf(changes, 'Supino')).toEqual([
      ['2 → 3 séries', true],
      ['com rest-pause', false],
    ]);
  });

  it('compares the heaviest part as the load', () => {
    const changes = pair(reps(40, 10), [
      inParts('drop_set', [
        [45, 6],
        [35, 4],
      ]),
    ]);
    expect(reasonOf(changes, 'Supino')).toEqual([
      ['carga 40 → 45 kg', true],
      ['com drop set', false],
    ]);
  });
});
