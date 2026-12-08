import { count } from 'drizzle-orm';

import type { RoutineExerciseDraft } from '@/domain/routines/types';
import {
  exerciseDraft,
  exerciseId,
  routineDraft,
  saveTestRoutine,
  seededDb,
} from '@/testing/routineFixtures';

import { machineSettings, placeRoutines } from '../schema';
import type { Db } from '../types';
import { getMachineSettings, saveMachineSettings } from './machineSettings';
import { getRoutineDraftAt, savePlaceVariation } from './placeRoutines';
import { createPlace, deletePlace, getPlace, listPlaces } from './places';
import {
  archiveRoutine,
  deleteRoutine,
  duplicateRoutine,
  getRoutineDraft,
  saveRoutine,
  unarchiveRoutine,
} from './routines';

function setup() {
  const db = seededDb();
  const routineId = saveTestRoutine(db);
  const placeA = createPlace(db, 'Smart Fit Centro').id;
  const placeB = createPlace(db, 'Bluefit Savassi').id;
  return { db, routineId, placeA, placeB };
}

function list(db: Db, ...names: string[]): RoutineExerciseDraft[] {
  return names.map((name) => exerciseDraft(db, name));
}

function namesAt(db: Db, routineId: string, placeId: string | null, index: number): string[] {
  return (getRoutineDraftAt(db, routineId, placeId)?.draft.variations[index]?.exercises ?? []).map(
    (exercise) => exercise.exerciseName,
  );
}

function ownAt(db: Db, routineId: string, placeId: string): boolean[] {
  return getRoutineDraftAt(db, routineId, placeId)?.own ?? [];
}

/** "Ficha A" with three variations, one exercise each. */
function threeVariations(db: Db): string {
  return saveRoutine(db, {
    draft: routineDraft(db, {
      variations: [
        { exercises: list(db, 'Leg press 45°') },
        { exercises: list(db, 'Agachamento livre') },
        { exercises: list(db, 'Remada curvada com barra') },
      ],
    }),
  }).id;
}

function placeListCount(db: Db): number {
  return db.select({ total: count() }).from(placeRoutines).get()?.total ?? 0;
}

describe('the places lists follow the routine', () => {
  it('lets the places that follow the routine see a change of it, and keeps the lists of the others', () => {
    const { db, routineId, placeA, placeB } = setup();
    savePlaceVariation(db, {
      routineId,
      placeId: placeA,
      variationIndex: 0,
      exercises: list(db, 'Puxada alta pela frente'),
    });
    const draft = getRoutineDraft(db, routineId)?.draft;
    if (!draft) throw new Error('routine');
    saveRoutine(db, {
      id: routineId,
      draft: {
        ...draft,
        variations: [
          { exercises: list(db, 'Rosca direta com barra') },
          draft.variations[1] ?? { exercises: [] },
        ],
      },
    });
    expect(namesAt(db, routineId, placeB, 0)).toEqual(['Rosca direta com barra']);
    expect(namesAt(db, routineId, placeA, 0)).toEqual(['Puxada alta pela frente']);
  });

  it("keeps a place's own list even when the routine becomes equal to it", () => {
    const { db, routineId, placeA } = setup();
    const own = list(db, 'Puxada alta pela frente');
    savePlaceVariation(db, { routineId, placeId: placeA, variationIndex: 0, exercises: own });
    const draft = getRoutineDraft(db, routineId)?.draft;
    if (!draft) throw new Error('routine');
    saveRoutine(db, {
      id: routineId,
      draft: {
        ...draft,
        variations: [{ exercises: own }, draft.variations[1] ?? { exercises: [] }],
      },
    });
    expect(ownAt(db, routineId, placeA)[0]).toBe(true);
  });

  it('drops the lists of a removed variation and moves the lists of the later ones', () => {
    const { db, placeA } = setup();
    const routineId = threeVariations(db);
    savePlaceVariation(db, {
      routineId,
      placeId: placeA,
      variationIndex: 0,
      exercises: list(db, 'Rosca direta com barra'),
    });
    savePlaceVariation(db, {
      routineId,
      placeId: placeA,
      variationIndex: 2,
      exercises: list(db, 'Puxada alta pela frente'),
    });
    const draft = getRoutineDraft(db, routineId)?.draft;
    if (!draft) throw new Error('routine');
    saveRoutine(db, {
      id: routineId,
      draft: { ...draft, variations: draft.variations.slice(1) },
      variationOrigins: [1, 2],
    });
    expect(ownAt(db, routineId, placeA)).toEqual([false, true]);
    expect(namesAt(db, routineId, placeA, 1)).toEqual(['Puxada alta pela frente']);
    expect(placeListCount(db)).toBe(1);
  });

  it('moves the lists after a duplicated variation and gives the copy none', () => {
    const { db, routineId, placeA } = setup();
    savePlaceVariation(db, {
      routineId,
      placeId: placeA,
      variationIndex: 1,
      exercises: list(db, 'Rosca direta com barra'),
    });
    const draft = getRoutineDraft(db, routineId)?.draft;
    if (!draft) throw new Error('routine');
    const [first, second] = draft.variations;
    if (!first || !second) throw new Error('variations');
    saveRoutine(db, {
      id: routineId,
      draft: { ...draft, variations: [first, { ...first }, second] },
      variationOrigins: [0, null, 1],
    });
    expect(ownAt(db, routineId, placeA)).toEqual([false, false, true]);
    expect(namesAt(db, routineId, placeA, 2)).toEqual(['Rosca direta com barra']);
  });

  it('reads absent variationOrigins as each variation staying where it is', () => {
    const { db, placeA } = setup();
    const routineId = threeVariations(db);
    savePlaceVariation(db, {
      routineId,
      placeId: placeA,
      variationIndex: 0,
      exercises: list(db, 'Rosca direta com barra'),
    });
    savePlaceVariation(db, {
      routineId,
      placeId: placeA,
      variationIndex: 2,
      exercises: list(db, 'Puxada alta pela frente'),
    });
    const draft = getRoutineDraft(db, routineId)?.draft;
    if (!draft) throw new Error('routine');
    saveRoutine(db, {
      id: routineId,
      draft: { ...draft, variations: draft.variations.slice(0, 2) },
    });
    expect(ownAt(db, routineId, placeA)).toEqual([true, false]);
    expect(placeListCount(db)).toBe(1);
  });

  it('throws for variationOrigins of another length, writing nothing', () => {
    const { db, placeA } = setup();
    const routineId = threeVariations(db);
    savePlaceVariation(db, {
      routineId,
      placeId: placeA,
      variationIndex: 0,
      exercises: list(db, 'Rosca direta com barra'),
    });
    const draft = getRoutineDraft(db, routineId)?.draft;
    if (!draft) throw new Error('routine');
    expect(() =>
      saveRoutine(db, {
        id: routineId,
        draft: { ...draft, variations: draft.variations.slice(1) },
        variationOrigins: [1],
      }),
    ).toThrow();
    expect(getRoutineDraft(db, routineId)?.draft.variations).toHaveLength(3);
    expect(ownAt(db, routineId, placeA)).toEqual([true, false, false]);
  });

  it('deletes the lists of the places with a never-used routine', () => {
    const { db, routineId, placeA, placeB } = setup();
    savePlaceVariation(db, {
      routineId,
      placeId: placeA,
      variationIndex: 0,
      exercises: list(db, 'Rosca direta com barra'),
    });
    savePlaceVariation(db, {
      routineId,
      placeId: placeB,
      variationIndex: 1,
      exercises: list(db, 'Rosca direta com barra'),
    });
    deleteRoutine(db, routineId);
    expect(placeListCount(db)).toBe(0);
  });

  it('copies no list when a routine is duplicated, and keeps them through archive and unarchive', () => {
    const { db, routineId, placeA } = setup();
    savePlaceVariation(db, {
      routineId,
      placeId: placeA,
      variationIndex: 0,
      exercises: list(db, 'Rosca direta com barra'),
    });
    const copy = duplicateRoutine(db, routineId);
    expect(ownAt(db, copy.id, placeA)).toEqual([false, false]);
    archiveRoutine(db, routineId);
    unarchiveRoutine(db, routineId);
    expect(ownAt(db, routineId, placeA)).toEqual([true, false]);
    expect(placeListCount(db)).toBe(1);
  });
});

describe('the places lists follow the place', () => {
  it('deletes the lists of a deleted place, and only them', () => {
    const { db, routineId, placeA, placeB } = setup();
    savePlaceVariation(db, {
      routineId,
      placeId: placeA,
      variationIndex: 0,
      exercises: list(db, 'Rosca direta com barra'),
    });
    savePlaceVariation(db, {
      routineId,
      placeId: placeB,
      variationIndex: 0,
      exercises: list(db, 'Puxada alta pela frente'),
    });
    const press = exerciseId(db, 'Leg press 45°');
    const row = exerciseId(db, 'Remada curvada com barra');
    saveMachineSettings(db, {
      exerciseId: press,
      placeId: null,
      settings: [{ name: 'Banco', value: '4' }],
    });
    saveMachineSettings(db, {
      exerciseId: press,
      placeId: placeA,
      settings: [{ name: 'Banco', value: '6' }],
    });
    saveMachineSettings(db, { exerciseId: row, placeId: placeA, settings: [] });
    saveMachineSettings(db, {
      exerciseId: press,
      placeId: placeB,
      settings: [{ name: 'Banco', value: '2' }],
    });
    const routine = getRoutineDraft(db, routineId);

    deletePlace(db, placeA);

    expect(placeListCount(db)).toBe(1);
    expect(namesAt(db, routineId, placeB, 0)).toEqual(['Puxada alta pela frente']);
    expect(getRoutineDraft(db, routineId)).toEqual(routine);
    expect(
      db
        .select()
        .from(machineSettings)
        .all()
        .map((r) => r.placeId)
        .sort(),
    ).toEqual([null, placeB].sort());
    expect(getMachineSettings(db, press, placeB).settings).toEqual([{ name: 'Banco', value: '2' }]);
    expect(getMachineSettings(db, press, null).settings).toEqual([{ name: 'Banco', value: '4' }]);
  });

  it('gives a place with its counts, and null for an unknown id', () => {
    const { db, placeA } = setup();
    expect(getPlace(db, placeA)).toEqual(listPlaces(db).find((place) => place.id === placeA));
    expect(getPlace(db, placeA)).toMatchObject({
      name: 'Smart Fit Centro',
      workoutCount: 0,
      lastWorkoutDate: null,
    });
    expect(getPlace(db, 'missing')).toBeNull();
  });
});
