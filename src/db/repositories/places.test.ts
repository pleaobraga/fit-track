import { count, eq } from 'drizzle-orm';

import { PLACE_NAME_EMPTY, PLACE_NAME_TAKEN } from '@/domain/places';
import { exerciseId, saveTestRoutine, seededDb } from '@/testing/routineFixtures';
import { startTestWorkout, withSecondWorkoutOn } from '@/testing/workoutFixtures';

import { machineSettings, places, workoutSets, workouts } from '../schema';
import { ValidationError, type Db } from '../types';
import { createPastWorkout } from './pastWorkouts';
import {
  assertPlaceExists,
  createPlace,
  deletePlace,
  lastUsedPlace,
  listPlaces,
  placeNames,
  renamePlace,
  setWorkoutPlace,
} from './places';
import { getRoutineDraft } from './routines';
import { getWorkout } from './workouts';

const NOT_AVAILABLE = 'Este local não está disponível.';

function day(dayOfMonth: number, hour = 18, month = 10): number {
  return new Date(2026, month, dayOfMonth, hour).getTime();
}

function thrownBy(action: () => void): unknown {
  try {
    action();
  } catch (error) {
    return error;
  }
  return undefined;
}

function expectRefusal(action: () => void, field: string, message: string): void {
  const error = thrownBy(action);
  expect(error).toBeInstanceOf(ValidationError);
  expect((error as ValidationError).field).toBe(field);
  expect((error as ValidationError).message).toBe(message);
}

type Status = 'in_progress' | 'completed' | 'incomplete';

/** Starts a workout of "Ficha A" at `now` at the place, then leaves it in `status`. */
function workoutAt(
  db: Db,
  routineId: string,
  now: number,
  placeId: string | null,
  status: Status = 'completed',
): string {
  const id = startTestWorkout(db, { routineId, now, placeId });
  if (status !== 'in_progress') {
    db.update(workouts)
      .set({ status, endedAt: now + 60_000 })
      .where(eq(workouts.id, id))
      .run();
  }
  return id;
}

function placeCount(db: Db): number {
  return db.select({ total: count() }).from(places).get()?.total ?? 0;
}

function setup() {
  const db = seededDb();
  const routineId = saveTestRoutine(db);
  return { db, routineId };
}

describe('createPlace', () => {
  it('creates a place with only its name, cleaned', () => {
    const db = seededDb();

    const place = createPlace(db, '  Smart Fit   Centro ');

    expect(place.name).toBe('Smart Fit Centro');
    expect(place.id).toEqual(expect.any(String));
    expect(listPlaces(db)).toEqual([
      { id: place.id, name: 'Smart Fit Centro', workoutCount: 0, lastWorkoutDate: null },
    ]);
  });

  it('refuses a blank name and one taken by another place in any case or accent', () => {
    const db = seededDb();
    createPlace(db, 'Smart Fit Centro');

    expectRefusal(() => createPlace(db, '  '), 'name', PLACE_NAME_EMPTY);
    expectRefusal(() => createPlace(db, 'smart fit centro'), 'name', PLACE_NAME_TAKEN);
    expectRefusal(() => createPlace(db, 'SMÁRT Fit  Céntro'), 'name', PLACE_NAME_TAKEN);
    expect(placeCount(db)).toBe(1);
  });
});

describe('renamePlace', () => {
  it("renames a place, allowing its own name in another case, refusing another place's", () => {
    const db = seededDb();
    const smart = createPlace(db, 'Smart Fit Centro');
    createPlace(db, 'Bluefit Savassi');

    expect(renamePlace(db, smart.id, ' Smart Fit  Norte ')).toEqual({
      id: smart.id,
      name: 'Smart Fit Norte',
    });
    expect(renamePlace(db, smart.id, 'SMART FIT NORTE')).toEqual({
      id: smart.id,
      name: 'SMART FIT NORTE',
    });
    expectRefusal(() => renamePlace(db, smart.id, 'bluefit savassi'), 'name', PLACE_NAME_TAKEN);
    expectRefusal(() => renamePlace(db, smart.id, ' '), 'name', PLACE_NAME_EMPTY);
    expect(
      listPlaces(db)
        .map((place) => place.name)
        .sort(),
    ).toEqual(['Bluefit Savassi', 'SMART FIT NORTE']);
  });

  it('throws when renaming an unknown place', () => {
    const db = seededDb();

    expect(() => renamePlace(db, 'nowhere', 'Box')).toThrow('Place not found: nowhere');
  });
});

describe('the length of a place name', () => {
  it('refuses a name of 41 characters on create and on rename, and takes 40 after trimming', () => {
    const db = seededDb();
    const forty = 'L'.repeat(40);

    expectRefusal(() => createPlace(db, 'L'.repeat(41)), 'name', 'Use até 40 caracteres.');
    expect(createPlace(db, `  ${forty}  `).name).toBe(forty);

    const box = createPlace(db, 'Box');
    expectRefusal(() => renamePlace(db, box.id, 'M'.repeat(41)), 'name', 'Use até 40 caracteres.');
    expect(renamePlace(db, box.id, 'M'.repeat(40)).name).toBe('M'.repeat(40));
  });
});

describe('listPlaces', () => {
  it('lists the places by their latest ended workout, then the never trained by name, with counts and dates', () => {
    const { db, routineId } = setup();
    const bluefit = createPlace(db, 'Bluefit Savassi');
    const smart = createPlace(db, 'Smart Fit Centro');
    const nova = createPlace(db, 'Academia Nova');
    const box = createPlace(db, 'Box');
    workoutAt(db, routineId, day(24), bluefit.id, 'incomplete');
    workoutAt(db, routineId, day(26), smart.id);
    workoutAt(db, routineId, day(30), smart.id, 'incomplete');
    workoutAt(db, routineId, day(1, 18, 11), box.id, 'in_progress');

    const list = listPlaces(db);

    expect(list.map((place) => place.name)).toEqual([
      'Smart Fit Centro',
      'Bluefit Savassi',
      'Academia Nova',
      'Box',
    ]);
    expect(list.map((place) => place.workoutCount)).toEqual([2, 1, 0, 0]);
    expect(list.map((place) => place.lastWorkoutDate)).toEqual([
      '2026-11-30',
      '2026-11-24',
      null,
      null,
    ]);
    expect(list.map((place) => place.id)).toEqual([smart.id, bluefit.id, nova.id, box.id]);
  });

  it('is empty when there is no place', () => {
    expect(listPlaces(seededDb())).toEqual([]);
  });
});

describe('lastUsedPlace', () => {
  it('gives the place of the most recent workout, and none when that one was without place', () => {
    const { db, routineId } = setup();
    const smart = createPlace(db, 'Smart Fit Centro');
    const bluefit = createPlace(db, 'Bluefit Savassi');
    expect(lastUsedPlace(db)).toBeNull();

    workoutAt(db, routineId, day(20), smart.id);
    expect(lastUsedPlace(db)).toEqual(smart);

    workoutAt(db, routineId, day(22), null);
    expect(lastUsedPlace(db)).toBeNull();

    workoutAt(db, routineId, day(23), bluefit.id, 'incomplete');
    expect(lastUsedPlace(db)).toEqual(bluefit);
  });

  it('breaks a tie of the day by the later start', () => {
    const { db, routineId } = setup();
    const smart = createPlace(db, 'Smart Fit Centro');
    const bluefit = createPlace(db, 'Bluefit Savassi');
    workoutAt(db, routineId, day(20, 9), smart.id);

    withSecondWorkoutOn(db, '2026-11-20', () => workoutAt(db, routineId, day(20, 19), bluefit.id));

    expect(lastUsedPlace(db)).toEqual(bluefit);
  });

  it('looks at a workout in progress and at one launched for a past day by their date', () => {
    const { db, routineId } = setup();
    const smart = createPlace(db, 'Smart Fit Centro');
    const bluefit = createPlace(db, 'Bluefit Savassi');
    workoutAt(db, routineId, day(29), smart.id);
    workoutAt(db, routineId, day(30), bluefit.id, 'in_progress');
    expect(lastUsedPlace(db)).toEqual(bluefit);

    // launched after both, but dated before them
    const draft = getRoutineDraft(db, routineId)?.draft.variations[0];
    if (!draft) throw new Error('Variation not found');
    createPastWorkout(
      db,
      {
        routineId,
        variationIndex: 0,
        date: '2026-11-25',
        placeId: smart.id,
        exercises: draft.exercises.map((exercise) => ({
          exerciseId: exercise.exerciseId,
          originalExerciseId: null,
          sets: exercise.sets,
        })),
      },
      '2026-12-01',
    );

    expect(lastUsedPlace(db)).toEqual(bluefit);
  });
});

describe('setWorkoutPlace', () => {
  it('moves a workout to a place and back to none, in progress or ended, touching nothing else', () => {
    const { db, routineId } = setup();
    const smart = createPlace(db, 'Smart Fit Centro');
    const ended = workoutAt(db, routineId, day(20), null, 'incomplete');
    const active = workoutAt(db, routineId, day(21), null, 'in_progress');

    for (const id of [ended, active]) {
      const before = getWorkout(db, id);
      const setsBefore = db.select().from(workoutSets).all();

      setWorkoutPlace(db, id, smart.id);
      expect(getWorkout(db, id)).toEqual({ ...before, placeId: smart.id, placeName: smart.name });
      expect(db.select().from(workoutSets).all()).toEqual(setsBefore);

      setWorkoutPlace(db, id, null);
      expect(getWorkout(db, id)).toEqual(before);
    }
    expect(getWorkout(db, ended)?.status).toBe('incomplete');
    expect(getWorkout(db, active)?.status).toBe('in_progress');
  });

  it('changes updatedAt and place_id of the row, nothing else', () => {
    const { db, routineId } = setup();
    const smart = createPlace(db, 'Smart Fit Centro');
    const id = workoutAt(db, routineId, day(20), null);
    const before = db.select().from(workouts).where(eq(workouts.id, id)).get();

    setWorkoutPlace(db, id, smart.id);

    const after = db.select().from(workouts).where(eq(workouts.id, id)).get();
    expect(after).toEqual({ ...before, placeId: smart.id, updatedAt: expect.any(Number) });
    expect(after?.updatedAt).toBeGreaterThanOrEqual(before?.updatedAt ?? 0);
  });

  it('refuses an unknown place for a workout, and throws for an unknown workout', () => {
    const { db, routineId } = setup();
    const smart = createPlace(db, 'Smart Fit Centro');
    const id = workoutAt(db, routineId, day(20), smart.id);

    expectRefusal(() => setWorkoutPlace(db, id, 'nowhere'), 'place', NOT_AVAILABLE);
    expect(getWorkout(db, id)?.placeId).toBe(smart.id);
    expect(() => setWorkoutPlace(db, 'nothing', smart.id)).toThrow('Workout not found: nothing');
  });
});

describe('deletePlace', () => {
  it('deletes a place leaving its workouts without place and taking its settings only', () => {
    const { db, routineId } = setup();
    const smart = createPlace(db, 'Smart Fit Centro');
    const bluefit = createPlace(db, 'Bluefit Savassi');
    const first = workoutAt(db, routineId, day(20), smart.id);
    const second = workoutAt(db, routineId, day(21), smart.id, 'incomplete');
    const other = workoutAt(db, routineId, day(22), bluefit.id);
    const leg = exerciseId(db, 'Leg press 45°');
    const rows = [
      { placeId: null, settings: '[{"name":"Altura do banco","value":"4"}]' },
      { placeId: smart.id, settings: '[{"name":"Altura do banco","value":"6"}]' },
      { placeId: bluefit.id, settings: '[]' },
    ];
    for (const row of rows) {
      db.insert(machineSettings)
        .values({ id: `row-${row.placeId}`, createdAt: 1, updatedAt: 1, exerciseId: leg, ...row })
        .run();
    }

    deletePlace(db, smart.id);

    expect(getWorkout(db, first)).toMatchObject({ placeId: null, placeName: null });
    expect(getWorkout(db, second)).toMatchObject({ placeId: null, placeName: null });
    expect(getWorkout(db, other)).toMatchObject({ placeId: bluefit.id, placeName: bluefit.name });
    expect(
      db
        .select({ placeId: machineSettings.placeId })
        .from(machineSettings)
        .all()
        .map((row) => row.placeId)
        .sort(),
    ).toEqual([null, bluefit.id].sort());
    expect(
      db
        .select()
        .from(places)
        .all()
        .map((row) => row.id),
    ).toEqual([bluefit.id]);
    expect(db.select({ total: count() }).from(workouts).get()?.total).toBe(3);
  });

  it('throws when deleting an unknown place, leaving everything as it was', () => {
    const { db, routineId } = setup();
    const smart = createPlace(db, 'Smart Fit Centro');
    const id = workoutAt(db, routineId, day(20), smart.id);

    expect(() => deletePlace(db, 'nowhere')).toThrow('Place not found: nowhere');
    expect(getWorkout(db, id)?.placeId).toBe(smart.id);
    expect(placeCount(db)).toBe(1);
  });
});

describe('placeNames', () => {
  it('reads the names of the places of a list of ids in one query, ignoring nulls and repeated ids', () => {
    const db = seededDb();
    const smart = createPlace(db, 'Smart Fit Centro');
    const bluefit = createPlace(db, 'Bluefit Savassi');
    createPlace(db, 'Box');
    const client = (db as unknown as { $client: { prepare: (sql: string) => unknown } }).$client;
    const prepare = jest.spyOn(client, 'prepare');

    const names = placeNames(db, [smart.id, null, bluefit.id, smart.id, null, smart.id]);
    const calls = prepare.mock.calls.map(([text]) => String(text));
    prepare.mockRestore();

    expect(names).toEqual(
      new Map([
        [smart.id, 'Smart Fit Centro'],
        [bluefit.id, 'Bluefit Savassi'],
      ]),
    );
    expect(calls).toHaveLength(1);
    // one parameter per place, never per workout
    expect(calls[0]?.split('?').length).toBe(3);
  });

  it('makes no query for a list with no place id', () => {
    const db = seededDb();
    createPlace(db, 'Smart Fit Centro');
    const client = (db as unknown as { $client: { prepare: (sql: string) => unknown } }).$client;
    const prepare = jest.spyOn(client, 'prepare');

    const none = placeNames(db, []);
    const onlyNulls = placeNames(db, [null, null]);
    const used = prepare.mock.calls.length;
    prepare.mockRestore();

    expect(none.size).toBe(0);
    expect(onlyNulls.size).toBe(0);
    expect(used).toBe(0);
  });
});

describe('assertPlaceExists', () => {
  it('says "Este local não está disponível." for an unknown place, and nothing for none', () => {
    const db = seededDb();
    const smart = createPlace(db, 'Smart Fit Centro');

    expectRefusal(() => assertPlaceExists(db, 'nowhere'), 'place', NOT_AVAILABLE);
    expect(() => assertPlaceExists(db, null)).not.toThrow();
    expect(() => assertPlaceExists(db, smart.id)).not.toThrow();
  });
});
