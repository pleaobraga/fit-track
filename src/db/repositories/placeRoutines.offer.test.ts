import { eq } from 'drizzle-orm';

import { changeRows, changesSentence } from '@/domain/routines/placeRoutine';
import type { RoutineExerciseDraft, SetDraft } from '@/domain/routines/types';
import { exerciseDraft, exerciseId, saveTestRoutine, seededDb } from '@/testing/routineFixtures';

import { routines } from '../schema';
import type { Db } from '../types';
import {
  getRoutineDraftAt,
  placeRoutineOffer,
  savePlaceVariation,
  saveWorkoutListAtPlace,
} from './placeRoutines';
import { createPlace } from './places';
import { getRoutineDraft, saveRoutine } from './routines';
import { finishWorkout } from './workoutLifecycle';
import { separateGroupToday } from './workoutParts';
import {
  addCompletedSet,
  completeSet,
  getWorkout,
  setExerciseSkipped,
  startWorkout,
} from './workouts';

let day = 1;

function setup() {
  const db = seededDb();
  const routineId = saveTestRoutine(db);
  const placeB = createPlace(db, 'Bluefit Savassi').id;
  return { db, routineId, placeB };
}

type Entry = { name: string; original?: string; sets?: SetDraft[] };

/** Starts a workout of variation 0 with the list as the review left it, does its first set and gives its id. */
function start(
  db: Db,
  routineId: string,
  placeId: string | null,
  entries: Entry[],
  variationIndex = 0,
): string {
  day += 1;
  const now = new Date(2026, 10, day, 18, 0).getTime();
  const { id } = startWorkout(
    db,
    {
      routineId,
      variationIndex,
      placeId,
      exercises: entries.map((entry) => ({
        exerciseId: exerciseId(db, entry.name),
        originalExerciseId: entry.original === undefined ? null : exerciseId(db, entry.original),
        sets: entry.sets ?? exerciseDraft(db, entry.name).sets,
      })),
    },
    now,
  );
  const first = getWorkout(db, id)?.exercises[0]?.sets[0];
  if (!first) throw new Error('set');
  completeSet(db, first.id, { kind: first.kind, loadGrams: 20_000, reps: 12 }, now + 60_000);
  return id;
}

function finished(db: Db, routineId: string, placeId: string | null, entries: Entry[]): string {
  const id = start(db, routineId, placeId, entries);
  finishWorkout(db, id);
  return id;
}

const A1: Entry[] = [
  { name: 'Leg press 45°' },
  { name: 'Remada curvada com barra' },
  { name: 'Puxada alta pela frente' },
  { name: 'Rosca direta com barra' },
];

const swappedAndRemoved: Entry[] = [
  { name: 'Agachamento livre', original: 'Leg press 45°' },
  { name: 'Remada curvada com barra' },
  { name: 'Puxada alta pela frente' },
];

describe('placeRoutineOffer', () => {
  it('offers nothing for a workout without place, one in progress, or one done as its list', () => {
    const { db, routineId, placeB } = setup();
    expect(placeRoutineOffer(db, finished(db, routineId, null, swappedAndRemoved))).toBeNull();
    expect(placeRoutineOffer(db, finished(db, routineId, placeB, A1))).toBeNull();
    expect(placeRoutineOffer(db, start(db, routineId, placeB, swappedAndRemoved))).toBeNull();
  });

  it('offers the swap and the removal of a workout at a place, by name', () => {
    const { db, routineId, placeB } = setup();
    expect(placeRoutineOffer(db, finished(db, routineId, placeB, swappedAndRemoved))).toEqual({
      placeName: 'Bluefit Savassi',
      changes: {
        swapped: [{ from: 'Leg press 45°', to: 'Agachamento livre' }],
        removed: ['Rosca direta com barra'],
        added: [],
        reordered: false,
        setsChanged: 0,
      },
    });
  });

  it('offers a removal and an addition, not a swap, when the workout swapped nothing (point 1)', () => {
    const { db, routineId, placeB } = setup();
    const id = finished(db, routineId, placeB, [
      { name: 'Agachamento livre' },
      { name: 'Remada curvada com barra' },
      { name: 'Puxada alta pela frente' },
      { name: 'Rosca direta com barra' },
    ]);
    expect(placeRoutineOffer(db, id)?.changes).toEqual({
      swapped: [],
      removed: ['Leg press 45°'],
      added: ['Agachamento livre'],
      reordered: false,
      setsChanged: 0,
    });
  });

  it('offers an added exercise and a new order', () => {
    const { db, routineId, placeB } = setup();
    const id = finished(db, routineId, placeB, [
      { name: 'Remada curvada com barra' },
      { name: 'Leg press 45°' },
      { name: 'Puxada alta pela frente' },
      { name: 'Rosca direta com barra' },
      { name: 'Agachamento livre' },
    ]);
    expect(placeRoutineOffer(db, id)?.changes).toEqual({
      swapped: [],
      removed: [],
      added: ['Agachamento livre'],
      reordered: true,
      setsChanged: 0,
    });
  });

  it('counts a skipped exercise as still in the list, and ignores extra sets and other loads', () => {
    const { db, routineId, placeB } = setup();
    const id = start(db, routineId, placeB, [
      A1[0] ?? { name: '' },
      { name: 'Remada curvada com barra', sets: [{ kind: 'work', loadGrams: 99_000, reps: 3 }] },
      { name: 'Puxada alta pela frente' },
      { name: 'Rosca direta com barra' },
    ]);
    const exercises = getWorkout(db, id)?.exercises ?? [];
    const skipped = exercises[3];
    const extra = exercises[2];
    if (!skipped || !extra) throw new Error('exercises');
    setExerciseSkipped(db, skipped.id, true);
    addCompletedSet(db, extra.id, {
      kind: 'work',
      loadGrams: 5_000,
      reps: 30,
      index: extra.sets.length,
    });
    finishWorkout(db, id);
    expect(placeRoutineOffer(db, id)).toBeNull();
  });

  it("compares with the place's own list when it has one", () => {
    const { db, routineId, placeB } = setup();
    savePlaceVariation(db, {
      routineId,
      placeId: placeB,
      variationIndex: 0,
      exercises: swappedAndRemoved.map((entry) => exerciseDraft(db, entry.name)),
    });
    expect(placeRoutineOffer(db, finished(db, routineId, placeB, swappedAndRemoved))).toBeNull();
  });

  it('offers nothing when the variation of the workout is gone', () => {
    const { db, routineId, placeB } = setup();
    day += 1;
    const id = start(db, routineId, placeB, [{ name: 'Leg press 45°' }], 1);
    finishWorkout(db, id);
    const draft = getRoutineDraft(db, routineId)?.draft;
    if (!draft) throw new Error('routine');
    saveRoutine(db, {
      id: routineId,
      draft: { ...draft, variations: draft.variations.slice(0, 1) },
    });
    expect(placeRoutineOffer(db, id)).toBeNull();
  });
});

describe('saveWorkoutListAtPlace', () => {
  function plannedOf(db: Db, routineId: string, name: string): RoutineExerciseDraft | undefined {
    return getRoutineDraft(db, routineId)?.draft.variations[0]?.exercises.find(
      (exercise) => exercise.exerciseName === name,
    );
  }

  it('saves the list of the workout for the place, keeping the planned sets of the exercises already there', () => {
    const { db, routineId, placeB } = setup();
    const id = finished(db, routineId, placeB, swappedAndRemoved);
    saveWorkoutListAtPlace(db, id);
    const list = getRoutineDraftAt(db, routineId, placeB)?.draft.variations[0]?.exercises ?? [];
    expect(list.map((exercise) => exercise.exerciseName)).toEqual([
      'Agachamento livre',
      'Remada curvada com barra',
      'Puxada alta pela frente',
    ]);
    expect(list[1]?.sets).toEqual(plannedOf(db, routineId, 'Remada curvada com barra')?.sets);
    expect(list[0]?.sets).toEqual([{ kind: 'warmup', loadGrams: 20_000, reps: 12, seconds: null }]);
    expect(placeRoutineOffer(db, id)).toBeNull();
  });

  it('leaves the routine and the other places as they were after saving', () => {
    const { db, routineId, placeB } = setup();
    const placeA = createPlace(db, 'Smart Fit Centro').id;
    const routine = getRoutineDraft(db, routineId)?.draft;
    const version = db
      .select()
      .from(routines)
      .where(eq(routines.id, routineId))
      .get()?.currentVersion;
    saveWorkoutListAtPlace(db, finished(db, routineId, placeB, swappedAndRemoved));
    expect(getRoutineDraft(db, routineId)?.draft).toEqual(routine);
    expect(db.select().from(routines).where(eq(routines.id, routineId)).get()?.currentVersion).toBe(
      version,
    );
    expect(getRoutineDraftAt(db, routineId, placeA)?.own).toEqual([false, false]);
  });

  it('throws when saving a workout with nothing to offer', () => {
    const { db, routineId, placeB } = setup();
    expect(() => saveWorkoutListAtPlace(db, finished(db, routineId, placeB, A1))).toThrow();
  });
});

describe('the offer and groups changed today (mockup 238 · Tela 5)', () => {
  const bi = { key: 1, kind: 'bi_set' as const };

  /** Starts A1 at the place with these exercises (by index) in one group, as Conferir sends it. */
  function startGrouped(db: Db, routineId: string, placeId: string, grouped: number[]): string {
    day += 1;
    const now = new Date(2026, 10, day, 18, 0).getTime();
    const { id } = startWorkout(
      db,
      {
        routineId,
        variationIndex: 0,
        placeId,
        exercises: A1.map((entry, index) => ({
          exerciseId: exerciseId(db, entry.name),
          originalExerciseId: null,
          sets: exerciseDraft(db, entry.name).sets,
          group: grouped.includes(index) ? bi : null,
        })),
      },
      now,
    );
    const first = getWorkout(db, id)!.exercises[0]!.sets[0]!;
    completeSet(db, first.id, { kind: first.kind, loadGrams: 20_000, reps: 12 }, now + 60_000);
    return id;
  }

  it('gives a group joined in Conferir one line, and saves it to the place', () => {
    const { db, routineId, placeB } = setup();
    const id = startGrouped(db, routineId, placeB, [1, 2]);
    finishWorkout(db, id);
    const offer = placeRoutineOffer(db, id);
    expect(offer?.changes.joined).toEqual([
      { kind: 'bi_set', names: ['Remada curvada com barra', 'Puxada alta pela frente'] },
    ]);
    expect(changesSentence(offer!.changes)).toBe('Neste treino você juntou 2 exercícios.');
    expect(changeRows(offer!.changes)).toEqual([
      { kind: 'joined', group: offer!.changes.joined![0] },
    ]);
    saveWorkoutListAtPlace(db, id);
    const list = getRoutineDraftAt(db, routineId, placeB)!.draft.variations[0]!.exercises;
    expect(list.map((entry) => entry.group ?? null)).toEqual([null, bi, bi, null]);
    // The routine itself is untouched.
    const routine = getRoutineDraft(db, routineId)!.draft.variations[0]!.exercises;
    expect(routine.every((entry) => (entry.group ?? null) === null)).toBe(true);
  });

  it('gives a group separated only today the other line', () => {
    const { db, routineId, placeB } = setup();
    // The place's list has the bi-set.
    const stored = getRoutineDraftAt(db, routineId, placeB)!.draft.variations[0]!.exercises;
    savePlaceVariation(db, {
      routineId,
      placeId: placeB,
      variationIndex: 0,
      exercises: stored.map((entry, index) =>
        index === 1 || index === 2 ? { ...entry, group: bi } : entry,
      ),
    });
    const id = startGrouped(db, routineId, placeB, [1, 2]);
    separateGroupToday(db, id, 1);
    finishWorkout(db, id);
    const offer = placeRoutineOffer(db, id);
    expect(offer?.changes.separated).toEqual([
      { kind: 'bi_set', names: ['Remada curvada com barra', 'Puxada alta pela frente'] },
    ]);
    expect(offer?.changes.joined).toBeUndefined();
    expect(changesSentence(offer!.changes)).toBe('Neste treino você separou 2 exercícios.');
  });

  it('offers nothing when the groups stayed as they were', () => {
    const { db, routineId, placeB } = setup();
    const stored = getRoutineDraftAt(db, routineId, placeB)!.draft.variations[0]!.exercises;
    savePlaceVariation(db, {
      routineId,
      placeId: placeB,
      variationIndex: 0,
      exercises: stored.map((entry, index) =>
        index === 1 || index === 2 ? { ...entry, group: bi } : entry,
      ),
    });
    const id = startGrouped(db, routineId, placeB, [1, 2]);
    finishWorkout(db, id);
    expect(placeRoutineOffer(db, id)).toBeNull();
  });
});
