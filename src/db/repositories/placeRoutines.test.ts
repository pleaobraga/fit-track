import { count, eq } from 'drizzle-orm';

import type { RoutineExerciseDraft } from '@/domain/routines/types';
import { exerciseDraft, exerciseId, saveTestRoutine, seededDb } from '@/testing/routineFixtures';
import { startTestWorkout } from '@/testing/workoutFixtures';

import { exercises, placePlannedSets, routines, routineVersions } from '../schema';
import { ValidationError, type Db } from '../types';
import { saveExercise, setExerciseLoadType } from './exercises';
import {
  getRoutineDraftAt,
  hasPlaceVariation,
  listPlaceRoutines,
  resetPlaceVariation,
  savePlaceVariation,
} from './placeRoutines';
import { createPlace } from './places';
import { archiveRoutine, getRoutineDraft, listRoutines } from './routines';
import { finishWorkout } from './workoutLifecycle';
import { completeSet, getWorkout } from './workouts';

function setup() {
  const db = seededDb();
  const routineId = saveTestRoutine(db);
  const placeA = createPlace(db, 'Smart Fit Centro').id;
  const placeB = createPlace(db, 'Bluefit Savassi').id;
  return { db, routineId, placeA, placeB };
}

/** A1 with 'Leg press 45°' swapped for 'Agachamento livre' and 'Rosca direta com barra' removed. */
function changedA1(db: Db): RoutineExerciseDraft[] {
  return ['Agachamento livre', 'Remada curvada com barra', 'Puxada alta pela frente'].map((name) =>
    exerciseDraft(db, name),
  );
}

function names(list: readonly RoutineExerciseDraft[] | undefined): string[] {
  return (list ?? []).map((exercise) => exercise.exerciseName);
}

function routineState(db: Db, routineId: string) {
  return {
    draft: getRoutineDraft(db, routineId)?.draft,
    version: db.select().from(routines).where(eq(routines.id, routineId)).get()?.currentVersion,
    versions: db.select({ total: count() }).from(routineVersions).get()?.total,
  };
}

describe('getRoutineDraftAt', () => {
  it('reads a routine at a place without a list of its own as the routine itself', () => {
    const { db, routineId, placeA } = setup();
    const routine = getRoutineDraft(db, routineId)?.draft;
    expect(getRoutineDraftAt(db, routineId, placeA)).toEqual({
      draft: routine,
      own: [false, false],
    });
    expect(getRoutineDraftAt(db, routineId, null)).toEqual({ draft: routine, own: [false, false] });
  });

  it("reads the place's own list in its variation, leaving the other variation as the routine's", () => {
    const { db, routineId, placeA, placeB } = setup();
    expect(
      savePlaceVariation(db, {
        routineId,
        placeId: placeA,
        variationIndex: 0,
        exercises: changedA1(db),
      }),
    ).toEqual({ own: true });
    const atA = getRoutineDraftAt(db, routineId, placeA);
    expect(names(atA?.draft.variations[0]?.exercises)).toEqual([
      'Agachamento livre',
      'Remada curvada com barra',
      'Puxada alta pela frente',
    ]);
    expect(atA?.draft.variations[0]?.exercises[0]).toMatchObject({
      groupName: 'Quadríceps',
      measure: 'reps',
      loadType: 'total',
    });
    expect(atA?.own).toEqual([true, false]);
    const routine = getRoutineDraft(db, routineId)?.draft;
    expect(atA?.draft.variations[1]).toEqual(routine?.variations[1]);
    expect(getRoutineDraftAt(db, routineId, placeB)?.draft).toEqual(routine);
    expect(getRoutineDraftAt(db, routineId, null)?.draft).toEqual(routine);
  });

  it('returns null for an unknown routine and throws for an unknown place', () => {
    const { db, routineId } = setup();
    expect(getRoutineDraftAt(db, 'missing', null)).toBeNull();
    expect(() => getRoutineDraftAt(db, routineId, 'missing')).toThrow();
  });

  it("reads the measure and the load type of each exercise of a place's list as they are now", () => {
    const { db, routineId, placeA } = setup();
    savePlaceVariation(db, {
      routineId,
      placeId: placeA,
      variationIndex: 0,
      exercises: changedA1(db),
    });
    const squat = db
      .select()
      .from(exercises)
      .where(eq(exercises.id, exerciseId(db, 'Agachamento livre')))
      .get();
    if (!squat) throw new Error('seeded exercise');
    saveExercise(db, {
      id: squat.id,
      name: squat.name,
      group: { id: squat.muscleGroupId },
      measure: 'time',
    });
    setExerciseLoadType(db, exerciseId(db, 'Remada curvada com barra'), 'per_side');
    const list = getRoutineDraftAt(db, routineId, placeA)?.draft.variations[0]?.exercises;
    expect(list?.[0]?.measure).toBe('time');
    expect(list?.[0]?.sets.every((set) => set.reps === null)).toBe(true);
    expect(list?.[1]?.loadType).toBe('per_side');
  });

  it("leaves the planned loads of a place's list as they are when the load type changes", () => {
    const { db, routineId, placeA } = setup();
    savePlaceVariation(db, {
      routineId,
      placeId: placeA,
      variationIndex: 0,
      exercises: changedA1(db),
    });
    const stamps = db
      .select({ id: placePlannedSets.id, updatedAt: placePlannedSets.updatedAt })
      .from(placePlannedSets)
      .all();
    setExerciseLoadType(db, exerciseId(db, 'Remada curvada com barra'), 'per_side');
    const row = getRoutineDraftAt(db, routineId, placeA)?.draft.variations[0]?.exercises[1];
    expect(row?.loadType).toBe('per_side');
    expect(row?.sets.map((set) => set.loadGrams)).toEqual([20_000, 80_000, 80_000]);
    const own = getRoutineDraft(db, routineId)?.draft.variations[0]?.exercises[1];
    expect(own?.sets.map((set) => set.loadGrams)).toEqual([20_000, 80_000, 80_000]);
    expect(
      db
        .select({ id: placePlannedSets.id, updatedAt: placePlannedSets.updatedAt })
        .from(placePlannedSets)
        .all(),
    ).toEqual(stamps);
  });
});

describe('savePlaceVariation', () => {
  it('saves a whole copy of the list, never touching the routine, its version or its history', () => {
    const { db, routineId, placeA } = setup();
    const before = routineState(db, routineId);
    savePlaceVariation(db, {
      routineId,
      placeId: placeA,
      variationIndex: 0,
      exercises: changedA1(db),
    });
    expect(routineState(db, routineId)).toEqual(before);
    const list = getRoutineDraftAt(db, routineId, placeA)?.draft.variations[0]?.exercises;
    expect(list?.map((exercise) => exercise.sets.length)).toEqual([3, 3, 3]);
  });

  it('keeps the list of one place away from another place', () => {
    const { db, routineId, placeA, placeB } = setup();
    savePlaceVariation(db, {
      routineId,
      placeId: placeA,
      variationIndex: 0,
      exercises: changedA1(db),
    });
    const atB = [exerciseDraft(db, 'Leg press 45°')];
    savePlaceVariation(db, { routineId, placeId: placeB, variationIndex: 0, exercises: atB });
    expect(names(getRoutineDraftAt(db, routineId, placeA)?.draft.variations[0]?.exercises)).toEqual(
      names(changedA1(db)),
    );
    expect(names(getRoutineDraftAt(db, routineId, placeB)?.draft.variations[0]?.exercises)).toEqual(
      ['Leg press 45°'],
    );
  });

  it("saves a list equal to the routine's as no list of its own", () => {
    const { db, routineId, placeA } = setup();
    const routineList = getRoutineDraft(db, routineId)?.draft.variations[0]?.exercises ?? [];
    expect(
      savePlaceVariation(db, {
        routineId,
        placeId: placeA,
        variationIndex: 0,
        exercises: routineList,
      }),
    ).toEqual({ own: false });
    expect(hasPlaceVariation(db, { routineId, variationIndex: 0, placeId: placeA })).toBe(false);
    savePlaceVariation(db, {
      routineId,
      placeId: placeA,
      variationIndex: 0,
      exercises: changedA1(db),
    });
    expect(hasPlaceVariation(db, { routineId, variationIndex: 0, placeId: placeA })).toBe(true);
    expect(
      savePlaceVariation(db, {
        routineId,
        placeId: placeA,
        variationIndex: 0,
        exercises: routineList,
      }),
    ).toEqual({ own: false });
    expect(getRoutineDraftAt(db, routineId, placeA)?.own).toEqual([false, false]);
  });

  it('refuses a list without exercises or with an exercise without sets, writing nothing', () => {
    const { db, routineId, placeA } = setup();
    expect(() =>
      savePlaceVariation(db, { routineId, placeId: placeA, variationIndex: 0, exercises: [] }),
    ).toThrow(new ValidationError('variations', 'A variação A1 está sem exercícios.'));
    expect(() =>
      savePlaceVariation(db, {
        routineId,
        placeId: placeA,
        variationIndex: 0,
        exercises: [exerciseDraft(db, 'Leg press 45°', [])],
      }),
    ).toThrow('Leg press 45°, na variação A1, está sem séries.');
    expect(getRoutineDraftAt(db, routineId, placeA)?.own).toEqual([false, false]);
  });

  it('throws for an unknown routine, variation or place, writing nothing', () => {
    const { db, routineId, placeA } = setup();
    const list = changedA1(db);
    expect(() =>
      savePlaceVariation(db, {
        routineId: 'missing',
        placeId: placeA,
        variationIndex: 0,
        exercises: list,
      }),
    ).toThrow();
    expect(() =>
      savePlaceVariation(db, { routineId, placeId: placeA, variationIndex: 2, exercises: list }),
    ).toThrow();
    expect(() =>
      savePlaceVariation(db, { routineId, placeId: 'missing', variationIndex: 0, exercises: list }),
    ).toThrow();
    expect(getRoutineDraftAt(db, routineId, placeA)?.own).toEqual([false, false]);
  });
});

describe('resetPlaceVariation and hasPlaceVariation', () => {
  it('goes back to the routine with resetPlaceVariation, and changes nothing when there was no list', () => {
    const { db, routineId, placeA, placeB } = setup();
    savePlaceVariation(db, {
      routineId,
      placeId: placeA,
      variationIndex: 0,
      exercises: changedA1(db),
    });
    resetPlaceVariation(db, { routineId, placeId: placeA, variationIndex: 0 });
    expect(getRoutineDraftAt(db, routineId, placeA)).toEqual({
      draft: getRoutineDraft(db, routineId)?.draft,
      own: [false, false],
    });
    expect(() =>
      resetPlaceVariation(db, { routineId, placeId: placeB, variationIndex: 1 }),
    ).not.toThrow();
  });

  it('tells whether a place has a list of its own for a variation', () => {
    const { db, routineId, placeA, placeB } = setup();
    savePlaceVariation(db, {
      routineId,
      placeId: placeA,
      variationIndex: 0,
      exercises: changedA1(db),
    });
    expect(hasPlaceVariation(db, { routineId, variationIndex: 0, placeId: placeA })).toBe(true);
    expect(hasPlaceVariation(db, { routineId, variationIndex: 0, placeId: placeB })).toBe(false);
    expect(hasPlaceVariation(db, { routineId, variationIndex: 1, placeId: placeA })).toBe(false);
    expect(hasPlaceVariation(db, { routineId, variationIndex: 0, placeId: null })).toBe(false);
  });
});

function endedWorkout(db: Db, routineId: string, placeId: string, day: Date): void {
  const id = startTestWorkout(db, { routineId, placeId, now: day.getTime() });
  const first = getWorkout(db, id)?.exercises[0]?.sets[0];
  if (!first) throw new Error('The workout should have a set');
  completeSet(
    db,
    first.id,
    { kind: first.kind, loadGrams: 20_000, reps: 12 },
    day.getTime() + 60_000,
  );
  finishWorkout(db, id);
}

describe('listPlaceRoutines', () => {
  it('lists every active routine in the order of the routines tab, with its workouts at the place', () => {
    const { db, routineId: fichaA, placeA, placeB } = setup();
    const fichaB = saveTestRoutine(db, { name: 'Ficha B' });
    const fichaC = saveTestRoutine(db, { name: 'Ficha C' });
    const archived = saveTestRoutine(db, { name: 'Ficha D' });
    endedWorkout(db, fichaA, placeA, new Date(2026, 10, 20, 18, 0));
    endedWorkout(db, fichaA, placeA, new Date(2026, 10, 25, 18, 0));
    endedWorkout(db, fichaA, placeB, new Date(2026, 10, 26, 18, 0));
    endedWorkout(db, fichaB, placeA, new Date(2026, 10, 30, 18, 0));
    endedWorkout(db, archived, placeA, new Date(2026, 11, 1, 18, 0));
    archiveRoutine(db, archived);
    savePlaceVariation(db, {
      routineId: fichaC,
      placeId: placeA,
      variationIndex: 0,
      exercises: changedA1(db),
    });
    startTestWorkout(db, {
      routineId: fichaC,
      placeId: placeA,
      now: new Date(2026, 11, 2, 18, 0).getTime(),
    });

    const atA = listPlaceRoutines(db, placeA);
    expect(atA.map((item) => item.routineName)).toEqual(['Ficha A', 'Ficha B', 'Ficha C']);
    expect(atA.map((item) => item.routineName)).toEqual(listRoutines(db).map((item) => item.name));
    expect(atA.map((item) => item.routineId)).toEqual([fichaA, fichaB, fichaC]);
    expect(atA.map((item) => item.workoutCount)).toEqual([2, 1, 0]);
    expect(atA.map((item) => item.lastWorkoutDate)).toEqual(['2026-11-25', '2026-11-30', null]);
    const atB = listPlaceRoutines(db, placeB);
    expect(atB.map((item) => item.routineName)).toEqual(['Ficha A', 'Ficha B', 'Ficha C']);
    expect(atB.map((item) => item.workoutCount)).toEqual([1, 0, 0]);
  });

  it('lists the active routines at a place never trained, all without workouts', () => {
    const { db, routineId, placeA } = setup();
    saveTestRoutine(db, { name: 'Ficha B' });
    const fresh = createPlace(db, 'Academia do prédio').id;
    endedWorkout(db, routineId, placeA, new Date(2026, 10, 20, 18, 0));
    const items = listPlaceRoutines(db, fresh);
    expect(items.map((item) => item.workoutCount)).toEqual([0, 0]);
    expect(items.map((item) => item.lastWorkoutDate)).toEqual([null, null]);
    const empty = seededDb();
    expect(listPlaceRoutines(empty, createPlace(empty, 'Smart Fit Centro').id)).toEqual([]);
  });

  it('throws for an unknown place', () => {
    const { db } = setup();
    expect(() => listPlaceRoutines(db, 'missing')).toThrow();
  });
});

describe('startTestWorkout at a place', () => {
  it("starts a test workout from the place's own list", () => {
    const { db, routineId, placeA } = setup();
    savePlaceVariation(db, {
      routineId,
      placeId: placeA,
      variationIndex: 0,
      exercises: changedA1(db),
    });
    const id = startTestWorkout(db, { routineId, placeId: placeA });
    expect(getWorkout(db, id)?.exercises.map((exercise) => exercise.exerciseName)).toEqual(
      names(changedA1(db)),
    );
  });
});
