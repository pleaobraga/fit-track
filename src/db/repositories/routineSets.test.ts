import type { SetDraft } from '@/domain/routines/types';
import { applyParts } from '@/domain/techniques/ops';
import { exerciseDraft, exerciseId, saveTestRoutine, seededDb } from '@/testing/routineFixtures';

import type { Db } from '../types';
import { getRoutineDraftAt, savePlaceVariation } from './placeRoutines';
import { createPlace } from './places';
import { saveWorkoutSets, workoutSetsOffers } from './routineSets';
import { getRoutineDraft } from './routines';
import { addCompletedSet, completeSet, getWorkout, startWorkout } from './workouts';
import { finishWorkout } from './workoutLifecycle';
import { completePart, setSetTechnique } from './workoutParts';

const LEG_PRESS = 'Leg press 45°';
const ROW = 'Remada curvada com barra';
const PULLDOWN = 'Puxada alta pela frente';
const CURL = 'Rosca direta com barra';
const SQUAT = 'Agachamento livre';

// The fixture plans every exercise as 1 warm-up (20 kg × 12) and 2 work sets (80 kg × 10).
const PLANNED: SetDraft[] = [
  { kind: 'warmup', loadGrams: 20_000, reps: 12, seconds: null },
  { kind: 'work', loadGrams: 80_000, reps: 10, seconds: null },
  { kind: 'work', loadGrams: 80_000, reps: 10, seconds: null },
];

let day = 1;

function setup() {
  const db = seededDb();
  const routineId = saveTestRoutine(db);
  const placeId = createPlace(db, 'Bluefit Savassi').id;
  return { db, routineId, placeId };
}

type Entry = { name: string; original?: string };

/** Starts a workout of variation 0 with these exercises, each with the routine's planned sets. */
function start(db: Db, routineId: string, placeId: string | null, entries: Entry[]): string {
  day += 1;
  const now = new Date(2026, 10, day, 18, 0).getTime();
  return startWorkout(
    db,
    {
      routineId,
      variationIndex: 0,
      placeId,
      exercises: entries.map((entry) => ({
        exerciseId: exerciseId(db, entry.name),
        originalExerciseId: entry.original === undefined ? null : exerciseId(db, entry.original),
        sets: exerciseDraft(db, entry.name).sets,
      })),
    },
    now,
  ).id;
}

const A1: Entry[] = [{ name: LEG_PRESS }, { name: ROW }, { name: PULLDOWN }, { name: CURL }];

/** Does every set of the exercise at `position` with these work load and reps (warm-ups as planned). */
function doAll(
  db: Db,
  workoutId: string,
  position: number,
  work: { loadGrams: number; reps: number },
) {
  const exercise = getWorkout(db, workoutId)?.exercises[position];
  if (!exercise) throw new Error('exercise');
  for (const set of exercise.sets) {
    const values =
      set.kind === 'warmup'
        ? { loadGrams: 20_000, reps: 12 }
        : { loadGrams: work.loadGrams, reps: work.reps };
    completeSet(db, set.id, { kind: set.kind, ...values });
  }
  return exercise.id;
}

function plannedSets(db: Db, routineId: string, placeId: string | null, position: number) {
  return getRoutineDraftAt(db, routineId, placeId)?.draft.variations[0]?.exercises[position]?.sets;
}

describe('workoutSetsOffers', () => {
  it('offers nothing for exercises done as planned, or with only other reps', () => {
    const { db, routineId } = setup();
    const id = start(db, routineId, null, A1);
    doAll(db, id, 0, { loadGrams: 80_000, reps: 10 });
    doAll(db, id, 1, { loadGrams: 80_000, reps: 7 });
    expect(workoutSetsOffers(db, id).items).toEqual([]);
  });

  it('offers the sets of an exercise with one more work set, and the loads of one done heavier', () => {
    const { db, routineId } = setup();
    const id = start(db, routineId, null, A1);
    const legPress = doAll(db, id, 0, { loadGrams: 80_000, reps: 10 });
    addCompletedSet(db, legPress, { index: 3, kind: 'work', loadGrams: 85_000, reps: 8 });
    const row = doAll(db, id, 1, { loadGrams: 85_000, reps: 9 });

    const offers = workoutSetsOffers(db, id);
    expect(offers.placeName).toBeNull();
    expect(offers.items.map((item) => [item.workoutExerciseId, item.offer.kind])).toEqual([
      [legPress, 'sets'],
      [row, 'loads'],
    ]);
    expect(offers.items.every((item) => !item.canChoosePlace)).toBe(true);
  });

  it('offers nothing for an exercise swapped in during the workout', () => {
    const { db, routineId } = setup();
    const id = start(db, routineId, null, [
      { name: SQUAT, original: LEG_PRESS },
      { name: ROW },
      { name: PULLDOWN },
      { name: CURL },
    ]);
    doAll(db, id, 0, { loadGrams: 100_000, reps: 5 });
    expect(workoutSetsOffers(db, id).items).toEqual([]);
  });

  it("lets a workout at a place choose where to save, but not for an exercise only in the place's list", () => {
    const { db, routineId, placeId } = setup();
    const atPlace = getRoutineDraftAt(db, routineId, placeId)?.draft.variations[0]?.exercises ?? [];
    savePlaceVariation(db, {
      routineId,
      placeId,
      variationIndex: 0,
      exercises: [...atPlace, exerciseDraft(db, SQUAT)],
    });
    const id = start(db, routineId, placeId, [...A1, { name: SQUAT }]);
    doAll(db, id, 0, { loadGrams: 90_000, reps: 10 });
    doAll(db, id, 4, { loadGrams: 90_000, reps: 10 });

    const offers = workoutSetsOffers(db, id);
    expect(offers.placeName).toBe('Bluefit Savassi');
    expect(offers.items.map((item) => [item.exerciseName, item.canChoosePlace])).toEqual([
      [LEG_PRESS, true],
      [SQUAT, false],
    ]);
  });
});

describe('saveWorkoutSets', () => {
  it("saves today's sets into the routine as a new version, and the offer is gone", () => {
    const { db, routineId } = setup();
    const id = start(db, routineId, null, A1);
    const legPress = doAll(db, id, 0, { loadGrams: 80_000, reps: 10 });
    addCompletedSet(db, legPress, { index: 3, kind: 'work', loadGrams: 85_000, reps: 8 });

    saveWorkoutSets(db, { workoutId: id, workoutExerciseId: legPress, target: 'routine' });

    expect(getRoutineDraft(db, routineId)?.version).toBe(2);
    expect(plannedSets(db, routineId, null, 0)).toEqual([
      ...PLANNED,
      { kind: 'work', loadGrams: 85_000, reps: 8, seconds: null },
    ]);
    expect(workoutSetsOffers(db, id).items).toEqual([]);
  });

  it('saves only the loads when the sets are the same, keeping the planned reps', () => {
    const { db, routineId } = setup();
    const id = start(db, routineId, null, A1);
    const row = doAll(db, id, 1, { loadGrams: 85_000, reps: 7 });

    saveWorkoutSets(db, { workoutId: id, workoutExerciseId: row, target: 'routine' });

    expect(plannedSets(db, routineId, null, 1)).toEqual([
      PLANNED[0],
      { kind: 'work', loadGrams: 85_000, reps: 10, seconds: null },
      { kind: 'work', loadGrams: 85_000, reps: 10, seconds: null },
    ]);
  });

  it('saves only at the place, which gets its own list, when the place is chosen', () => {
    const { db, routineId, placeId } = setup();
    const id = start(db, routineId, placeId, A1);
    const legPress = doAll(db, id, 0, { loadGrams: 90_000, reps: 10 });

    saveWorkoutSets(db, { workoutId: id, workoutExerciseId: legPress, target: 'place' });

    expect(getRoutineDraft(db, routineId)?.version).toBe(1);
    expect(plannedSets(db, routineId, null, 0)).toEqual(PLANNED);
    expect(getRoutineDraftAt(db, routineId, placeId)?.own[0]).toBe(true);
    expect(plannedSets(db, routineId, placeId, 0)?.[1]?.loadGrams).toBe(90_000);
  });

  it('saves into the routine and into the place\'s own list when the place has one (user: "o mais importante é a ficha do local")', () => {
    const { db, routineId, placeId } = setup();
    const atPlace = getRoutineDraftAt(db, routineId, placeId)?.draft.variations[0]?.exercises ?? [];
    // The place's own list leaves out the last exercise.
    savePlaceVariation(db, {
      routineId,
      placeId,
      variationIndex: 0,
      exercises: atPlace.slice(0, 3),
    });
    const id = start(db, routineId, placeId, A1.slice(0, 3));
    const row = doAll(db, id, 1, { loadGrams: 90_000, reps: 10 });

    saveWorkoutSets(db, { workoutId: id, workoutExerciseId: row, target: 'routine' });

    expect(plannedSets(db, routineId, null, 1)?.[1]?.loadGrams).toBe(90_000);
    expect(getRoutineDraftAt(db, routineId, placeId)?.own[0]).toBe(true);
    expect(getRoutineDraftAt(db, routineId, placeId)?.draft.variations[0]?.exercises).toHaveLength(
      3,
    );
    expect(plannedSets(db, routineId, placeId, 1)?.[1]?.loadGrams).toBe(90_000);
  });

  it("refuses an exercise with nothing to save, and the routine for one only in the place's list", () => {
    const { db, routineId, placeId } = setup();
    const atPlace = getRoutineDraftAt(db, routineId, placeId)?.draft.variations[0]?.exercises ?? [];
    savePlaceVariation(db, {
      routineId,
      placeId,
      variationIndex: 0,
      exercises: [...atPlace, exerciseDraft(db, SQUAT)],
    });
    const id = start(db, routineId, placeId, [...A1, { name: SQUAT }]);
    const legPress = doAll(db, id, 0, { loadGrams: 80_000, reps: 10 });
    const squat = doAll(db, id, 4, { loadGrams: 90_000, reps: 10 });

    expect(() =>
      saveWorkoutSets(db, { workoutId: id, workoutExerciseId: legPress, target: 'routine' }),
    ).toThrow();
    expect(() =>
      saveWorkoutSets(db, { workoutId: id, workoutExerciseId: squat, target: 'routine' }),
    ).toThrow();
    saveWorkoutSets(db, { workoutId: id, workoutExerciseId: squat, target: 'place' });
    expect(plannedSets(db, routineId, placeId, 4)?.[1]?.loadGrams).toBe(90_000);
  });
});

describe('saving a technique into the routine (mockup 238)', () => {
  it("brings the next workout today's parts, pending, with today's loads", () => {
    const { db, routineId } = setup();
    const first = start(db, routineId, null, A1);
    const legPress = getWorkout(db, first)!.exercises[0]!;
    const [warmup, work1, work2] = legPress.sets;
    completeSet(db, warmup!.id, { kind: 'warmup', loadGrams: 20_000, reps: 12 });
    completeSet(db, work1!.id, { kind: 'work', loadGrams: 80_000, reps: 10 });
    setSetTechnique(
      db,
      work2!.id,
      applyParts(null, 'drop_set', {
        plannedLoadGrams: 80_000,
        plannedReps: 10,
        loadGrams: null,
        reps: null,
      }),
    );
    completePart(db, work2!.id, 0, { loadGrams: 80_000, reps: 8 });
    completePart(db, work2!.id, 1, { loadGrams: 60_000, reps: 6 });
    completePart(db, work2!.id, 2, { loadGrams: 40_000, reps: 5 });

    const offer = workoutSetsOffers(db, first).items.find(
      (item) => item.workoutExerciseId === legPress.id,
    );
    expect(offer?.offer.detail).toBe('Trab. 2 com drop set');
    saveWorkoutSets(db, { workoutId: first, workoutExerciseId: legPress.id, target: 'routine' });
    finishWorkout(db, first);

    // The next workout starts from the routine as saved.
    const saved = getRoutineDraft(db, routineId)!.draft.variations[0]!.exercises;
    const next = startWorkout(db, {
      routineId,
      variationIndex: 0,
      placeId: null,
      exercises: saved.map((entry) => ({
        exerciseId: entry.exerciseId,
        originalExerciseId: null,
        sets: entry.sets,
      })),
    }).id;
    const set = getWorkout(db, next)!.exercises[0]!.sets[2]!;
    expect(set.completedAt).toBeNull();
    expect(
      set.technique?.parts?.items.map((part) => [
        part.plannedLoadGrams,
        part.plannedReps,
        part.completedAt,
      ]),
    ).toEqual([
      [80_000, 8, null],
      [60_000, 6, null],
      [40_000, 5, null],
    ]);
  });
});
