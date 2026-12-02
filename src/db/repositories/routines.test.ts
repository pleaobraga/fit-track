import { count, eq } from 'drizzle-orm';

import type { RoutineDraft, RoutineExerciseDraft, SetDraft } from '@/domain/routines/types';
import { draftVariationLabels } from '@/domain/routines/recurrence';
import { startTestWorkout } from '@/testing/workoutFixtures';

import {
  absences,
  plannedSets,
  routineExercises,
  routines,
  routineVariations,
  routineVersions,
  workouts,
} from '../schema';
import { seedDatabase } from '../seed';
import { createTestDb } from '../testing/createTestDb';
import { ValidationError, type Db } from '../types';
import { getExercise, listExercises, saveExercise, setExerciseLoadType } from './exercises';
import {
  archiveRoutine,
  deleteRoutine,
  duplicateRoutine,
  getRoutineDraft,
  getRoutineVersion,
  isRoutineUsed,
  listRoutines,
  listRoutineVersions,
  saveRoutine,
  unarchiveRoutine,
} from './routines';

const warmup: SetDraft = { kind: 'warmup', loadGrams: 20000, reps: 12 };
const work: SetDraft = { kind: 'work', loadGrams: 80000, reps: 10 };

function setup(): Db {
  const db = createTestDb();
  seedDatabase(db);
  return db;
}

function exerciseDraft(
  db: Db,
  name: string,
  sets: SetDraft[] = [work, work, work],
): RoutineExerciseDraft {
  const found = listExercises(db).find((e) => e.name === name);
  if (!found) throw new Error(`Exercise not found: ${name}`);
  return { exerciseId: found.id, exerciseName: found.name, groupName: found.group.name, sets };
}

/** "Ficha A": A1 = Leg press + Remada; A2 = Remada + Rosca + Agachamento (4 distinct exercises). */
function fichaA(db: Db, overrides: Partial<RoutineDraft> = {}): RoutineDraft {
  return {
    name: 'Ficha A',
    restSeconds: 60,
    recurrence: { type: 'rest_days', restDays: 3 },
    startDate: '2026-11-30',
    variations: [
      {
        name: null,
        exercises: [
          exerciseDraft(db, 'Leg press 45°', [warmup, work, work, work]),
          exerciseDraft(db, 'Remada curvada com barra'),
        ],
      },
      {
        name: null,
        exercises: [
          exerciseDraft(db, 'Remada curvada com barra'),
          exerciseDraft(db, 'Rosca direta com barra'),
          exerciseDraft(db, 'Agachamento livre'),
        ],
      },
    ],
    ...overrides,
  };
}

/** The draft as the repository gives it back: every exercise with its measure and load type, every set with seconds. */
function asStored(draft: RoutineDraft): RoutineDraft {
  return {
    ...draft,
    variations: draft.variations.map((variation) => ({
      ...variation,
      exercises: variation.exercises.map((exercise) => ({
        ...exercise,
        measure: 'reps',
        loadType: 'total',
        sets: exercise.sets.map((set) => ({ ...set, seconds: null })),
      })),
    })),
  };
}

function rowCount(
  db: Db,
  table:
    | typeof routines
    | typeof routineVariations
    | typeof routineExercises
    | typeof plannedSets
    | typeof routineVersions,
): number {
  const row = db.select({ total: count() }).from(table).get();
  return row?.total ?? 0;
}

function thrownBy(fn: () => unknown): unknown {
  try {
    fn();
  } catch (error) {
    return error;
  }
  return undefined;
}

describe('routine repository', () => {
  it('saves a new routine as version 1 with a creation summary', () => {
    const db = setup();
    const result = saveRoutine(db, { draft: fichaA(db) });
    expect(result).toEqual({ id: expect.any(String), version: 1, changed: true });

    const versions = listRoutineVersions(db, result.id);
    expect(versions).toHaveLength(1);
    expect(versions[0]).toMatchObject({
      version: 1,
      summary: ['Ficha criada com 4 exercícios.'],
      isCurrent: true,
    });
    expect(getRoutineDraft(db, result.id)).toEqual({
      draft: asStored(fichaA(db)),
      version: 1,
      used: false,
    });
  });

  it('rejects an invalid draft with the first validation message', () => {
    const db = setup();
    const error = thrownBy(() => saveRoutine(db, { draft: fichaA(db, { name: '   ' }) }));
    expect(error).toBeInstanceOf(ValidationError);
    expect(error).toMatchObject({ field: 'name', message: 'Informe o nome da ficha.' });
    expect(rowCount(db, routines)).toBe(0);
  });

  it('throws a plain error when editing an unknown routine', () => {
    const db = setup();
    const error = thrownBy(() => saveRoutine(db, { id: 'nope', draft: fichaA(db) }));
    expect(error).toBeInstanceOf(Error);
    expect(error).not.toBeInstanceOf(ValidationError);
  });

  it('creates a new version only when something changed', () => {
    const db = setup();
    const { id } = saveRoutine(db, { draft: fichaA(db) });

    expect(saveRoutine(db, { id, draft: fichaA(db) })).toEqual({ id, version: 1, changed: false });
    expect(listRoutineVersions(db, id)).toHaveLength(1);

    expect(saveRoutine(db, { id, draft: fichaA(db, { restSeconds: 90 }) })).toEqual({
      id,
      version: 2,
      changed: true,
    });
    const versions = listRoutineVersions(db, id);
    expect(versions.map((v) => [v.version, v.isCurrent])).toEqual([
      [2, true],
      [1, false],
    ]);
    expect(versions[0]?.summary).toEqual([
      'Descanso entre séries passou de 1 min para 1 min 30 s.',
    ]);
    expect(getRoutineDraft(db, id)).toMatchObject({ version: 2, draft: { restSeconds: 90 } });
  });

  it('keeps the routine id, order and created rows consistent after an edit', () => {
    const db = setup();
    const { id } = saveRoutine(db, { draft: fichaA(db) });
    const edited = fichaA(db, { name: 'Ficha B' });
    edited.variations = [edited.variations[0] ?? { exercises: [] }];
    expect(saveRoutine(db, { id, draft: edited })).toEqual({ id, version: 2, changed: true });

    expect(getRoutineDraft(db, id)?.draft).toEqual(asStored(edited));
    expect(rowCount(db, routines)).toBe(1);
    expect(rowCount(db, routineVariations)).toBe(1);
    expect(rowCount(db, routineExercises)).toBe(2);
    expect(rowCount(db, plannedSets)).toBe(7);
  });

  it('does not create a version for a different exercise name, group name or weekday order', () => {
    const db = setup();
    const weekdays = fichaA(db, { recurrence: { type: 'weekdays', weekdays: [1, 3, 5] } });
    const { id } = saveRoutine(db, { draft: weekdays });

    const sameContent = fichaA(db, { recurrence: { type: 'weekdays', weekdays: [5, 1, 3] } });
    for (const variation of sameContent.variations) {
      for (const exercise of variation.exercises) {
        exercise.exerciseName = 'Outro nome';
        exercise.groupName = 'Outro grupo';
      }
    }
    expect(saveRoutine(db, { id, draft: sameContent })).toEqual({ id, version: 1, changed: false });
    expect(listRoutineVersions(db, id)).toHaveLength(1);
  });

  it('cleans the name once on save: rows, labels, snapshot and later comparisons', () => {
    const db = setup();
    const { id } = saveRoutine(db, { draft: fichaA(db, { name: '  Ficha   A ' }) }, 1000);

    expect(db.select().from(routines).get()?.name).toBe('Ficha A');
    expect(listRoutines(db)[0]).toMatchObject({ name: 'Ficha A', variationLabels: ['A1', 'A2'] });
    expect(getRoutineDraft(db, id)?.draft.name).toBe('Ficha A');
    expect(getRoutineVersion(db, id, 1)?.name).toBe('Ficha A');

    expect(saveRoutine(db, { id, draft: fichaA(db) }, 2000)).toEqual({
      id,
      version: 1,
      changed: false,
    });
    expect(listRoutineVersions(db, id)).toHaveLength(1);
  });

  it('labels the variations in the change summary from the cleaned name', () => {
    const db = setup();
    const { id } = saveRoutine(db, { draft: fichaA(db) }, 1000);
    saveRoutine(db, { id, draft: fichaA(db, { name: 'Ficha A ', restSeconds: 90 }) }, 2000);
    const edited = fichaA(db, { name: 'Ficha A ', restSeconds: 90 });
    edited.variations[1]?.exercises.pop();
    saveRoutine(db, { id, draft: edited }, 3000);

    expect(listRoutineVersions(db, id).map((version) => version.summary)).toEqual([
      ['A2: saiu Agachamento livre.'],
      ['Descanso entre séries passou de 1 min para 1 min 30 s.'],
      ['Ficha criada com 4 exercícios.'],
    ]);
  });

  it('stores the weekdays sorted and without repeats, in the row and in the snapshot', () => {
    const db = setup();
    const draft = fichaA(db, { recurrence: { type: 'weekdays', weekdays: [5, 1, 3, 1, 5] } });
    const { id } = saveRoutine(db, { draft });

    expect(db.select().from(routines).get()?.weekdays).toBe('[1,3,5]');
    expect(getRoutineVersion(db, id, 1)?.recurrence).toEqual({
      type: 'weekdays',
      weekdays: [1, 3, 5],
    });
  });

  it('updates only the start date, without a new version', () => {
    const db = setup();
    const { id } = saveRoutine(db, { draft: fichaA(db) }, 1000);
    const result = saveRoutine(db, { id, draft: fichaA(db, { startDate: '2026-12-15' }) }, 2000);
    expect(result).toEqual({ id, version: 1, changed: false });
    expect(getRoutineDraft(db, id)).toMatchObject({
      version: 1,
      draft: { startDate: '2026-12-15' },
    });
    expect(listRoutineVersions(db, id)).toHaveLength(1);
    expect(db.select().from(routines).get()).toMatchObject({ createdAt: 1000, updatedAt: 2000 });
  });

  it('creates a version when only the order of the sets changes', () => {
    const db = setup();
    const { id } = saveRoutine(db, { draft: fichaA(db) });
    const reordered = fichaA(db);
    const first = reordered.variations[0]?.exercises[0];
    if (!first) throw new Error('fixture');
    first.sets = [work, warmup, work, work];

    expect(saveRoutine(db, { id, draft: reordered })).toEqual({ id, version: 2, changed: true });
    expect(listRoutineVersions(db, id)[0]?.summary).toEqual([
      'A1: previsão de Leg press 45° alterada.',
    ]);
  });

  it('uses a generic summary when the content changed but no sentence describes it', () => {
    const db = setup();
    const { id } = saveRoutine(db, {
      draft: fichaA(db, { recurrence: { type: 'rest_days', restDays: 0 } }),
    });
    const everyDay = fichaA(db, {
      recurrence: { type: 'weekdays', weekdays: [1, 2, 3, 4, 5, 6, 7] },
    });
    expect(saveRoutine(db, { id, draft: everyDay })).toEqual({ id, version: 2, changed: true });
    expect(listRoutineVersions(db, id)[0]?.summary).toEqual(['Ficha alterada.']);
  });

  it('keeps old versions readable after edits', () => {
    const db = setup();
    const original = fichaA(db);
    const { id } = saveRoutine(db, { draft: original });
    saveRoutine(db, { id, draft: fichaA(db, { restSeconds: 90 }) });
    saveRoutine(db, { id, draft: fichaA(db, { restSeconds: 120, name: 'Ficha C' }) });

    expect(getRoutineVersion(db, id, 1)).toEqual(asStored(original));
    expect(getRoutineVersion(db, id, 2)).toEqual(asStored(fichaA(db, { restSeconds: 90 })));
    expect(getRoutineVersion(db, id, 3)?.name).toBe('Ficha C');
    expect(getRoutineVersion(db, id, 4)).toBeNull();
    expect(getRoutineVersion(db, 'nope', 1)).toBeNull();
    expect(listRoutineVersions(db, id).map((v) => v.version)).toEqual([3, 2, 1]);
  });

  describe('measure and planned seconds', () => {
    const plank: SetDraft = { kind: 'work', loadGrams: null, reps: null, seconds: 45 };

    function plankDraft(db: Db, sets: SetDraft[] = [plank, plank]): RoutineDraft {
      const found = listExercises(db).find((e) => e.name === 'Abdominal infra');
      if (!found) throw new Error('fixture');
      saveExercise(db, {
        id: found.id,
        name: found.name,
        group: { id: found.group.id },
        measure: 'time',
      });
      const base = fichaA(db);
      return {
        ...base,
        variations: [
          {
            name: null,
            exercises: [
              exerciseDraft(db, 'Leg press 45°'),
              {
                exerciseId: found.id,
                exerciseName: found.name,
                groupName: found.group.name,
                measure: 'time',
                sets,
              },
            ],
          },
        ],
      };
    }

    it('reads the measure of each routine exercise from the exercise, as it is now', () => {
      const db = setup();
      const { id } = saveRoutine(db, { draft: plankDraft(db) });
      const exercises = getRoutineDraft(db, id)?.draft.variations[0]?.exercises;
      expect(exercises?.map((e) => e.measure)).toEqual(['reps', 'time']);

      const legPress = exercises?.[0];
      if (!legPress) throw new Error('fixture');
      saveExercise(db, {
        id: legPress.exerciseId,
        name: legPress.exerciseName,
        group: { id: listExercises(db).find((e) => e.id === legPress.exerciseId)?.group.id ?? '' },
        measure: 'time',
      });
      expect(getRoutineDraft(db, id)?.draft.variations[0]?.exercises[0]?.measure).toBe('time');
    });

    it('saves and reads planned seconds, clearing the planned reps of a timed exercise', () => {
      const db = setup();
      const messy: SetDraft[] = [
        { kind: 'work', loadGrams: 5000, reps: 12, seconds: 45 },
        { kind: 'work', loadGrams: null, reps: null, seconds: 60 },
      ];
      const { id } = saveRoutine(db, { draft: plankDraft(db, messy) });

      const read = getRoutineDraft(db, id)?.draft.variations[0]?.exercises;
      expect(read?.[1]?.sets).toEqual([
        { kind: 'work', loadGrams: 5000, reps: null, seconds: 45 },
        { kind: 'work', loadGrams: null, reps: null, seconds: 60 },
      ]);
      // a repetitions exercise never keeps seconds
      expect(read?.[0]?.sets.every((set) => set.seconds === null)).toBe(true);
      expect(getRoutineVersion(db, id, 1)?.variations[0]?.exercises[1]).toMatchObject({
        measure: 'time',
        sets: [{ seconds: 45, reps: null }, { seconds: 60 }],
      });
    });

    it('clears planned seconds of a repetitions exercise when saving', () => {
      const db = setup();
      const draft = fichaA(db);
      const first = draft.variations[0]?.exercises[0];
      if (!first) throw new Error('fixture');
      first.sets = [{ kind: 'work', loadGrams: 80000, reps: 10, seconds: 30 }];
      const { id } = saveRoutine(db, { draft });

      expect(getRoutineDraft(db, id)?.draft.variations[0]?.exercises[0]?.sets).toEqual([
        { kind: 'work', loadGrams: 80000, reps: 10, seconds: null },
      ]);
    });

    it('saves when a planned time out of range was left on an exercise replaced by a repetitions one', () => {
      const db = setup();
      const draft = fichaA(db);
      const first = draft.variations[0]?.exercises[0];
      if (!first) throw new Error('fixture');
      // A time typed on a timed exercise, then the exercise replaced: the sets keep the number.
      first.sets = [
        { kind: 'work', loadGrams: 80000, reps: 10, seconds: 0 },
        { kind: 'work', loadGrams: 80000, reps: 10, seconds: 6000 },
      ];

      const { id } = saveRoutine(db, { draft });

      expect(getRoutineDraft(db, id)?.draft.variations[0]?.exercises[0]?.sets).toEqual([
        { kind: 'work', loadGrams: 80000, reps: 10, seconds: null },
        { kind: 'work', loadGrams: 80000, reps: 10, seconds: null },
      ]);
    });

    it('creates a version when only the planned seconds change', () => {
      const db = setup();
      const { id } = saveRoutine(db, { draft: plankDraft(db) });

      const same = saveRoutine(db, { id, draft: plankDraft(db) });
      expect(same).toEqual({ id, version: 1, changed: false });

      const longer = saveRoutine(db, {
        id,
        draft: plankDraft(db, [plank, { ...plank, seconds: 60 }]),
      });
      expect(longer).toEqual({ id, version: 2, changed: true });
    });

    it('does not create a version when saving a routine unchanged after the fields appeared', () => {
      const db = setup();
      const { id } = saveRoutine(db, { draft: fichaA(db) });
      // what an editor holding an old version snapshot sends: no measure, no seconds
      const stored = getRoutineDraft(db, id)?.draft;
      if (!stored) throw new Error('fixture');
      const old: RoutineDraft = {
        ...stored,
        variations: stored.variations.map((variation) => ({
          ...variation,
          exercises: variation.exercises.map(({ measure: _measure, ...exercise }) => ({
            ...exercise,
            sets: exercise.sets.map(({ seconds: _seconds, ...set }) => set),
          })),
        })),
      };

      expect(saveRoutine(db, { id, draft: old })).toEqual({ id, version: 1, changed: false });
    });

    it('does not create a version when the exercise measure changes and comes back', () => {
      const db = setup();
      const { id } = saveRoutine(db, { draft: fichaA(db) });
      const legPress = listExercises(db).find((e) => e.name === 'Leg press 45°');
      if (!legPress) throw new Error('fixture');
      const edit = (measure: 'reps' | 'time') =>
        saveExercise(db, {
          id: legPress.id,
          name: legPress.name,
          group: { id: legPress.group.id },
          measure,
        });

      edit('time');
      edit('reps');

      expect(saveRoutine(db, { id, draft: fichaA(db) }).changed).toBe(false);
      expect(getRoutineDraft(db, id)?.draft.variations[0]?.exercises[0]?.sets[1]?.reps).toBe(10);
    });

    it('keeps the planned reps stored until the routine is saved again after a measure change', () => {
      const db = setup();
      const { id } = saveRoutine(db, { draft: fichaA(db) });
      const legPress = listExercises(db).find((e) => e.name === 'Leg press 45°');
      if (!legPress) throw new Error('fixture');
      saveExercise(db, {
        id: legPress.id,
        name: legPress.name,
        group: { id: legPress.group.id },
        measure: 'time',
      });

      const sets = getRoutineDraft(db, id)?.draft.variations[0]?.exercises[0]?.sets;
      expect(sets?.map((set) => [set.reps, set.seconds])).toEqual([
        [12, null],
        [10, null],
        [10, null],
        [10, null],
      ]);
    });

    it('opens an old version snapshot without measure or seconds as repetitions', () => {
      const db = setup();
      const { id } = saveRoutine(db, { draft: fichaA(db) });
      const row = db.select().from(routineVersions).get();
      if (!row) throw new Error('fixture');
      const raw = JSON.parse(row.snapshot) as RoutineDraft;
      for (const variation of raw.variations) {
        for (const exercise of variation.exercises) {
          delete exercise.measure;
          for (const set of exercise.sets) delete set.seconds;
        }
      }
      db.update(routineVersions)
        .set({ snapshot: JSON.stringify(raw) })
        .where(eq(routineVersions.id, row.id))
        .run();

      const old = getRoutineVersion(db, id, 1);
      const first = old?.variations[0]?.exercises[0];
      expect(first?.measure ?? 'reps').toBe('reps');
      expect(first?.sets.map((set) => set.seconds ?? null)).toEqual([null, null, null, null]);
      expect(saveRoutine(db, { id, draft: old ?? fichaA(db) }).changed).toBe(false);
      expect(listRoutineVersions(db, id)).toHaveLength(1);
    });
  });

  describe('load type', () => {
    it('reads the load type of each routine exercise from the exercise, as it is now', () => {
      const db = setup();
      const { id } = saveRoutine(db, { draft: fichaA(db) });
      const typesOf = () =>
        getRoutineDraft(db, id)?.draft.variations.map((v) =>
          v.exercises.map((e) => [e.exerciseName, e.loadType]),
        );
      expect(
        typesOf()
          ?.flat()
          .every(([, type]) => type === 'total'),
      ).toBe(true);

      const legPress = listExercises(db).find((e) => e.name === 'Leg press 45°');
      if (!legPress) throw new Error('fixture');
      setExerciseLoadType(db, legPress.id, 'per_side');

      expect(typesOf()).toEqual([
        [
          ['Leg press 45°', 'per_side'],
          ['Remada curvada com barra', 'total'],
        ],
        [
          ['Remada curvada com barra', 'total'],
          ['Rosca direta com barra', 'total'],
          ['Agachamento livre', 'total'],
        ],
      ]);
    });

    it('creates no routine version when only the load type of an exercise changed', () => {
      const db = setup();
      const { id } = saveRoutine(db, { draft: fichaA(db) });
      const legPress = listExercises(db).find((e) => e.name === 'Leg press 45°');
      if (!legPress) throw new Error('fixture');
      setExerciseLoadType(db, legPress.id, 'per_side');

      const stored = getRoutineDraft(db, id);
      if (!stored) throw new Error('fixture');
      expect(saveRoutine(db, { id, draft: stored.draft })).toEqual({
        id,
        version: 1,
        changed: false,
      });
      expect(listRoutineVersions(db, id)).toHaveLength(1);
    });

    it('keeps the load type in the snapshot of a new version', () => {
      const db = setup();
      const { id } = saveRoutine(db, { draft: fichaA(db) });
      const legPress = listExercises(db).find((e) => e.name === 'Leg press 45°');
      if (!legPress) throw new Error('fixture');
      setExerciseLoadType(db, legPress.id, 'per_side');

      expect(saveRoutine(db, { id, draft: fichaA(db, { restSeconds: 90 }) }).version).toBe(2);

      const snapshot = getRoutineVersion(db, id, 2);
      expect(snapshot?.variations[0]?.exercises.map((e) => e.loadType)).toEqual([
        'per_side',
        'total',
      ]);
      // the first version was saved while the exercise was a total load
      expect(getRoutineVersion(db, id, 1)?.variations[0]?.exercises[0]?.loadType).toBe('total');
    });

    it('opens an old version snapshot without load type as a total load', () => {
      const db = setup();
      const { id } = saveRoutine(db, { draft: fichaA(db) });
      const row = db.select().from(routineVersions).get();
      if (!row) throw new Error('fixture');
      const raw = JSON.parse(row.snapshot) as RoutineDraft;
      for (const variation of raw.variations) {
        for (const exercise of variation.exercises) delete exercise.loadType;
      }
      db.update(routineVersions)
        .set({ snapshot: JSON.stringify(raw) })
        .where(eq(routineVersions.id, row.id))
        .run();

      const old = getRoutineVersion(db, id, 1);
      expect(old?.variations.flatMap((v) => v.exercises).map((e) => e.loadType)).toEqual([
        undefined,
        undefined,
        undefined,
        undefined,
        undefined,
      ]);
      expect(saveRoutine(db, { id, draft: old ?? fichaA(db) }).changed).toBe(false);
      expect(listRoutineVersions(db, id)).toHaveLength(1);
      const draft = getRoutineDraft(db, id)?.draft;
      expect(draft?.variations.flatMap((v) => v.exercises).map((e) => e.loadType)).toEqual([
        'total',
        'total',
        'total',
        'total',
        'total',
      ]);
    });
  });

  it('saves nothing when a new routine fails midway', () => {
    const db = setup();
    const broken = fichaA(db);
    const second = broken.variations[1]?.exercises[0];
    if (!second) throw new Error('fixture');
    second.exerciseId = 'does-not-exist';

    expect(() => saveRoutine(db, { draft: broken })).toThrow();
    expect(listRoutines(db)).toEqual([]);
    expect(rowCount(db, routines)).toBe(0);
    expect(rowCount(db, routineVariations)).toBe(0);
    expect(rowCount(db, routineExercises)).toBe(0);
    expect(rowCount(db, plannedSets)).toBe(0);
    expect(rowCount(db, routineVersions)).toBe(0);
  });

  it('keeps the previous version intact when an edit fails midway', () => {
    const db = setup();
    const { id } = saveRoutine(db, { draft: fichaA(db) });
    const broken = fichaA(db, { restSeconds: 90 });
    const last = broken.variations[1]?.exercises[2];
    if (!last) throw new Error('fixture');
    last.exerciseId = 'does-not-exist';

    expect(() => saveRoutine(db, { id, draft: broken })).toThrow();
    expect(getRoutineDraft(db, id)).toEqual({
      draft: asStored(fichaA(db)),
      version: 1,
      used: false,
    });
    expect(listRoutineVersions(db, id)).toHaveLength(1);
    expect(rowCount(db, routineVariations)).toBe(2);
    expect(rowCount(db, routineExercises)).toBe(5);
    expect(rowCount(db, plannedSets)).toBe(16);
  });

  it('lists groups, labels and recurrence text', () => {
    const db = setup();
    const { id } = saveRoutine(db, { draft: fichaA(db) });
    expect(listRoutines(db)).toEqual([
      {
        id,
        name: 'Ficha A',
        variationLabels: ['A1', 'A2'],
        groups: ['Quadríceps', 'Costas', 'Bíceps'],
        recurrenceText: 'a cada 4 dias',
        recurrenceType: 'rest_days',
        archivedAt: null,
        workoutCount: 0,
      },
    ]);
  });

  it('lists a weekdays routine and orders by creation', () => {
    const db = setup();
    const first = saveRoutine(db, { draft: fichaA(db) }, 1000);
    const second = saveRoutine(
      db,
      {
        draft: fichaA(db, {
          name: 'Ficha B',
          recurrence: { type: 'weekdays', weekdays: [1, 3, 5] },
        }),
      },
      2000,
    );
    const list = listRoutines(db);
    expect(list.map((r) => r.id)).toEqual([first.id, second.id]);
    expect(list[1]).toMatchObject({
      recurrenceType: 'weekdays',
      recurrenceText: 'toda seg, qua e sex',
    });
    expect(
      db
        .select({ sortOrder: routines.sortOrder })
        .from(routines)
        .all()
        .map((r) => r.sortOrder),
    ).toEqual([1, 2]);
  });

  it('archives and restores keeping the recurrence', () => {
    const db = setup();
    const { id } = saveRoutine(db, {
      draft: fichaA(db, { recurrence: { type: 'weekdays', weekdays: [2, 4] } }),
    });

    archiveRoutine(db, id);
    expect(listRoutines(db)).toEqual([]);
    const archived = listRoutines(db, { archived: true });
    expect(archived).toHaveLength(1);
    expect(archived[0]).toMatchObject({
      id,
      recurrenceType: 'weekdays',
      recurrenceText: 'toda ter e qui',
    });
    expect(archived[0]?.archivedAt).toEqual(expect.any(Number));

    unarchiveRoutine(db, id);
    expect(listRoutines(db, { archived: true })).toEqual([]);
    expect(listRoutines(db)[0]).toMatchObject({
      id,
      archivedAt: null,
      recurrenceText: 'toda ter e qui',
    });
    expect(getRoutineDraft(db, id)?.draft.recurrence).toEqual({
      type: 'weekdays',
      weekdays: [2, 4],
    });
    expect(getRoutineDraft(db, id)?.version).toBe(1);
  });

  it('throws a plain error when archiving, unarchiving, duplicating or deleting an unknown routine', () => {
    const db = setup();
    expect(() => archiveRoutine(db, 'nope')).toThrow('Routine not found: nope');
    expect(() => unarchiveRoutine(db, 'nope')).toThrow('Routine not found: nope');
    expect(() => duplicateRoutine(db, 'nope')).toThrow('Routine not found: nope');
    expect(() => deleteRoutine(db, 'nope')).toThrow('Routine not found: nope');
    expect(getRoutineDraft(db, 'nope')).toBeNull();
  });

  it('deletes a routine that was never used, with all its rows', () => {
    const db = setup();
    const { id } = saveRoutine(db, { draft: fichaA(db) });
    saveRoutine(db, { id, draft: fichaA(db, { restSeconds: 90 }) });
    const other = saveRoutine(db, { draft: fichaA(db, { name: 'Ficha B' }) });

    expect(isRoutineUsed(db, id)).toBe(false);
    deleteRoutine(db, id);

    expect(getRoutineDraft(db, id)).toBeNull();
    expect(listRoutines(db).map((r) => r.id)).toEqual([other.id]);
    expect(rowCount(db, routines)).toBe(1);
    expect(rowCount(db, routineVariations)).toBe(2);
    expect(rowCount(db, routineExercises)).toBe(5);
    expect(rowCount(db, plannedSets)).toBe(16);
    expect(rowCount(db, routineVersions)).toBe(1);

    deleteRoutine(db, other.id);
    for (const table of [
      routines,
      routineVariations,
      routineExercises,
      plannedSets,
      routineVersions,
    ]) {
      expect(rowCount(db, table)).toBe(0);
    }
  });

  it('gives the name of the copy when duplicating a routine', () => {
    const db = setup();
    const { id } = saveRoutine(db, { draft: fichaA(db) });

    const copy = duplicateRoutine(db, id);

    expect(copy.name).toBe('Ficha A (cópia)');
    expect(getRoutineDraft(db, copy.id)?.draft.name).toBe(copy.name);
    expect(duplicateRoutine(db, copy.id).name).toBe('Ficha A (cópia) (cópia)');
  });

  it('duplicates a routine as a separate one', () => {
    const db = setup();
    const original = fichaA(db, { startDate: '2026-12-01' });
    const { id } = saveRoutine(db, { draft: original });
    saveRoutine(db, { id, draft: { ...original, restSeconds: 90 } });

    const copy = duplicateRoutine(db, id);
    expect(copy.id).not.toBe(id);
    const copyDraft = getRoutineDraft(db, copy.id);
    expect(copyDraft).toEqual({
      draft: asStored({ ...original, restSeconds: 90, name: 'Ficha A (cópia)' }),
      version: 1,
      used: false,
    });
    expect(listRoutineVersions(db, copy.id)).toMatchObject([
      { version: 1, summary: ['Ficha criada com 4 exercícios.'], isCurrent: true },
    ]);

    saveRoutine(db, {
      id: copy.id,
      draft: { ...original, name: 'Ficha A (cópia)', restSeconds: 30 },
    });
    expect(getRoutineDraft(db, id)).toMatchObject({
      version: 2,
      draft: { restSeconds: 90, name: 'Ficha A' },
    });
    expect(listRoutines(db).map((r) => r.name)).toEqual(['Ficha A', 'Ficha A (cópia)']);
  });

  it('builds the draft with the current exercise and group names', () => {
    const db = setup();
    const { id } = saveRoutine(db, { draft: fichaA(db) });
    const remada = listExercises(db).find((e) => e.name === 'Remada curvada com barra');
    if (!remada) throw new Error('fixture');
    saveExercise(db, { id: remada.id, name: 'Remada com barra', group: { id: remada.group.id } });

    const names = getRoutineDraft(db, id)?.draft.variations[0]?.exercises.map(
      (e) => e.exerciseName,
    );
    expect(names).toEqual(['Leg press 45°', 'Remada com barra']);
    // The stored snapshot keeps the name it had when the version was saved.
    expect(getRoutineVersion(db, id, 1)?.variations[0]?.exercises[1]?.exerciseName).toBe(
      'Remada curvada com barra',
    );
  });

  describe('variation names', () => {
    function named(db: Db, names: (string | null)[], overrides: Partial<RoutineDraft> = {}) {
      const draft = fichaA(db, overrides);
      draft.variations = draft.variations.map((variation, index) => ({
        ...variation,
        name: names[index] ?? null,
      }));
      return draft;
    }

    it('saves a variation name and reads it back', () => {
      const db = setup();
      const { id } = saveRoutine(db, { draft: named(db, ['  Foco   peito ', null]) });

      const stored = getRoutineDraft(db, id)?.draft;
      expect(stored?.variations.map((variation) => variation.name)).toEqual(['Foco peito', null]);
      expect(getRoutineVersion(db, id, 1)?.variations.map((variation) => variation.name)).toEqual([
        'Foco peito',
        null,
      ]);
    });

    it('stores no name when the automatic label was typed, so the label follows a later routine name', () => {
      const db = setup();
      const { id } = saveRoutine(db, { draft: named(db, ['A1', null]) });
      expect(getRoutineDraft(db, id)?.draft.variations.map((v) => v.name)).toEqual([null, null]);

      saveRoutine(db, { id, draft: named(db, [null, null], { name: 'Ficha B' }) });
      expect(listRoutines(db)[0]?.variationLabels).toEqual(['B1', 'B2']);
    });

    it('creates a version with a history line when only a variation name changes', () => {
      const db = setup();
      const { id } = saveRoutine(db, { draft: fichaA(db) });

      const result = saveRoutine(db, { id, draft: named(db, ['Foco peito', null]) });

      expect(result).toEqual({ id, version: 2, changed: true });
      expect(listRoutineVersions(db, id)[0]?.summary).toEqual([
        'Variação A1 passou a se chamar Foco peito.',
      ]);
      expect(getRoutineDraft(db, id)?.draft.variations[0]?.name).toBe('Foco peito');
    });

    it('does not create a version when the same names are saved again', () => {
      const db = setup();
      const { id } = saveRoutine(db, { draft: named(db, ['Foco peito', null]) });

      expect(saveRoutine(db, { id, draft: named(db, ['Foco peito', null]) })).toEqual({
        id,
        version: 1,
        changed: false,
      });
    });

    it('refuses a duplicate name with the field of that variation', () => {
      const db = setup();
      let error: unknown;
      try {
        saveRoutine(db, { draft: named(db, ['Foco peito', 'foco PEITO']) });
      } catch (caught) {
        error = caught;
      }
      expect(error).toBeInstanceOf(ValidationError);
      expect((error as ValidationError).field).toBe('variationName:1');
      expect(listRoutines(db)).toEqual([]);
    });

    it('keeps the names in the version snapshot, and opens an old snapshot without names', () => {
      const db = setup();
      const { id } = saveRoutine(db, { draft: fichaA(db) });
      const old = db.select().from(routineVersions).get();
      if (!old) throw new Error('fixture');
      const raw = JSON.parse(old.snapshot) as RoutineDraft;
      for (const variation of raw.variations) delete variation.name;
      db.update(routineVersions)
        .set({ snapshot: JSON.stringify(raw) })
        .where(eq(routineVersions.id, old.id))
        .run();
      saveRoutine(db, { id, draft: named(db, ['Foco peito', null]) });

      const first = getRoutineVersion(db, id, 1);
      expect(first && draftVariationLabels(first)).toEqual(['A1', 'A2']);
      const second = getRoutineVersion(db, id, 2);
      expect(second && draftVariationLabels(second)).toEqual(['Foco peito', 'A2']);
    });

    it('lists the routine card labels with the names', () => {
      const db = setup();
      saveRoutine(db, { draft: named(db, ['Foco peito', null]) });

      expect(listRoutines(db)[0]?.variationLabels).toEqual(['Foco peito', 'A2']);
    });

    it('names the variations that use an exercise with their names, and the variation count', () => {
      const db = setup();
      const remada = listExercises(db).find((e) => e.name === 'Remada curvada com barra');
      if (!remada) throw new Error('fixture');
      saveRoutine(db, { draft: named(db, ['Foco peito', null]) });

      expect(getExercise(db, remada.id)?.usedIn).toEqual([
        { routineName: 'Ficha A', variationCount: 2, variationLabels: ['Foco peito', 'A2'] },
      ]);
    });

    it('copies the names when a routine is duplicated', () => {
      const db = setup();
      const { id } = saveRoutine(db, { draft: named(db, ['Foco peito', null]) });

      const copy = duplicateRoutine(db, id);

      expect(getRoutineDraft(db, copy.id)?.draft.variations.map((v) => v.name)).toEqual([
        'Foco peito',
        null,
      ]);
    });

    it('copies the label of the day into a workout started from a named variation', () => {
      const db = setup();
      const { id } = saveRoutine(db, { draft: named(db, ['Foco peito', null]) });

      const workoutId = startTestWorkout(db, {
        routineId: id,
        now: new Date(2026, 11, 1).getTime(),
      });

      const row = db.select().from(workouts).where(eq(workouts.id, workoutId)).get();
      expect(row?.variationLabel).toBe('Foco peito');
    });

    it('keeps the label of an earlier workout after the variation is renamed', () => {
      const db = setup();
      const { id } = saveRoutine(db, { draft: named(db, ['Foco peito', null]) });
      const workoutId = startTestWorkout(db, {
        routineId: id,
        now: new Date(2026, 11, 1).getTime(),
      });

      saveRoutine(db, { id, draft: named(db, ['Peito e ombro', null]) });

      const row = db.select().from(workouts).where(eq(workouts.id, workoutId)).get();
      expect(row?.variationLabel).toBe('Foco peito');
    });
  });

  it('shows which routines use an exercise', () => {
    const db = setup();
    const remada = listExercises(db).find((e) => e.name === 'Remada curvada com barra');
    const rosca = listExercises(db).find((e) => e.name === 'Rosca direta com barra');
    if (!remada || !rosca) throw new Error('fixture');
    saveRoutine(db, { draft: fichaA(db) }, 1000);
    const archived = saveRoutine(db, { draft: fichaA(db, { name: 'Ficha Velha' }) }, 2000);
    archiveRoutine(db, archived.id);
    const single = fichaA(db, { name: 'Treino de costas' });
    single.variations = [{ exercises: [exerciseDraft(db, 'Remada curvada com barra')] }];
    saveRoutine(db, { draft: single }, 3000);

    expect(getExercise(db, remada.id)?.usedIn).toEqual([
      { routineName: 'Ficha A', variationCount: 2, variationLabels: ['A1', 'A2'] },
      { routineName: 'Treino de costas', variationCount: 1, variationLabels: ['1'] },
    ]);
    expect(getExercise(db, rosca.id)?.usedIn).toEqual([
      { routineName: 'Ficha A', variationCount: 2, variationLabels: ['A2'] },
    ]);
    const unused = listExercises(db).find((e) => e.name === 'Voador');
    if (!unused) throw new Error('fixture');
    expect(getExercise(db, unused.id)?.usedIn).toEqual([]);
  });

  it('reports a routine as used once a workout exists, and refuses to delete it', () => {
    const db = setup();
    const { id } = saveRoutine(db, { draft: fichaA(db) });
    expect(isRoutineUsed(db, id)).toBe(false);

    const workoutId = startTestWorkout(db, { routineId: id });
    expect(isRoutineUsed(db, id)).toBe(true);
    expect(getRoutineDraft(db, id)?.used).toBe(true);

    db.update(workouts).set({ status: 'incomplete' }).where(eq(workouts.id, workoutId)).run();
    expect(isRoutineUsed(db, id)).toBe(true);
    expect(() => deleteRoutine(db, id)).toThrow(ValidationError);
    expect(() => deleteRoutine(db, id)).toThrow(
      'Esta ficha já foi usada em treinos e só pode ser arquivada.',
    );
    expect(getRoutineDraft(db, id)).not.toBeNull();
  });

  describe('a routine with absences and no workout', () => {
    function absenceOn(db: Db, routineId: string, date: string): void {
      db.insert(absences)
        .values({
          id: `absence-${date}`,
          createdAt: 1000,
          updatedAt: 1000,
          date,
          routineId,
          automatic: true,
        })
        .run();
    }

    it('is not used: only workouts make a routine used', () => {
      const db = setup();
      const { id } = saveRoutine(db, { draft: fichaA(db) });
      absenceOn(db, id, '2026-11-30');

      expect(isRoutineUsed(db, id)).toBe(false);
      expect(getRoutineDraft(db, id)?.used).toBe(false);
    });

    it('can be deleted, taking its absences along', () => {
      const db = setup();
      const { id } = saveRoutine(db, { draft: fichaA(db) });
      absenceOn(db, id, '2026-11-30');
      absenceOn(db, id, '2026-12-03');
      const other = saveRoutine(db, { draft: fichaA(db, { name: 'Ficha B' }) });
      absenceOn(db, other.id, '2026-12-05');

      deleteRoutine(db, id);

      expect(getRoutineDraft(db, id)).toBeNull();
      expect(
        db
          .select()
          .from(absences)
          .all()
          .map((row) => row.routineId),
      ).toEqual([other.id]);
    });

    it('drops the absences before a start date moved later, keeping the others', () => {
      const db = setup();
      const { id } = saveRoutine(db, { draft: fichaA(db, { startDate: '2026-11-20' }) });
      absenceOn(db, id, '2026-11-22');
      absenceOn(db, id, '2026-11-29');
      absenceOn(db, id, '2026-11-30');
      absenceOn(db, id, '2026-12-03');

      saveRoutine(db, { id, draft: fichaA(db, { startDate: '2026-11-30' }) });

      expect(
        db
          .select()
          .from(absences)
          .all()
          .map((row) => row.date)
          .sort(),
      ).toEqual(['2026-11-30', '2026-12-03']);
    });

    it('drops them as well when the same save changes the content, and not when the date moves earlier', () => {
      const db = setup();
      const { id } = saveRoutine(db, { draft: fichaA(db, { startDate: '2026-11-20' }) });
      absenceOn(db, id, '2026-11-25');

      saveRoutine(db, { id, draft: fichaA(db, { startDate: '2026-11-10', name: 'Ficha A2' }) });
      expect(db.select().from(absences).all()).toHaveLength(1);

      saveRoutine(db, { id, draft: fichaA(db, { startDate: '2026-11-28', name: 'Ficha A3' }) });
      expect(db.select().from(absences).all()).toHaveLength(0);
    });
  });

  it('refuses to delete a routine that has a workout, keeping its absences', () => {
    const db = setup();
    const { id } = saveRoutine(db, { draft: fichaA(db) });
    startTestWorkout(db, { routineId: id, now: new Date(2026, 10, 30, 12).getTime() });
    db.insert(absences)
      .values({
        id: 'absence-1',
        createdAt: 1000,
        updatedAt: 1000,
        date: '2026-11-29',
        routineId: id,
        automatic: true,
      })
      .run();

    expect(isRoutineUsed(db, id)).toBe(true);
    expect(() => deleteRoutine(db, id)).toThrow(ValidationError);
    expect(getRoutineDraft(db, id)).not.toBeNull();
    expect(db.select().from(absences).all()).toHaveLength(1);
  });

  it('keeps the absences of a routine that has a workout when its start date moves later', () => {
    const db = setup();
    const { id } = saveRoutine(db, { draft: fichaA(db, { startDate: '2026-11-20' }) });
    startTestWorkout(db, { routineId: id, now: new Date(2026, 10, 30, 12).getTime() });
    db.insert(absences)
      .values({
        id: 'absence-1',
        createdAt: 1000,
        updatedAt: 1000,
        date: '2026-11-22',
        routineId: id,
        automatic: true,
      })
      .run();

    saveRoutine(db, { id, draft: fichaA(db, { startDate: '2026-11-30' }) });

    expect(db.select().from(absences).all()).toHaveLength(1);
  });

  it('counts finished workouts in the routine list', () => {
    const db = setup();
    const { id } = saveRoutine(db, { draft: fichaA(db) });
    const other = saveRoutine(db, { draft: fichaA(db, { name: 'Ficha B' }) });
    const count = (routineId: string) =>
      listRoutines(db).find((item) => item.id === routineId)?.workoutCount;

    const dayN = (n: number) => new Date(2026, 10, n, 12).getTime();

    const first = startTestWorkout(db, { routineId: id, now: dayN(1) });
    expect(count(id)).toBe(0);

    db.update(workouts).set({ status: 'completed' }).where(eq(workouts.id, first)).run();
    const second = startTestWorkout(db, { routineId: id, now: dayN(2) });
    db.update(workouts).set({ status: 'incomplete' }).where(eq(workouts.id, second)).run();
    startTestWorkout(db, { routineId: id, now: dayN(3) });

    expect(count(id)).toBe(2);
    expect(count(other.id)).toBe(0);
  });
});
