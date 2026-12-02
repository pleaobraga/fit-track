import { eq } from 'drizzle-orm';

import {
  exercises,
  muscleGroups,
  plannedSets,
  routines,
  routineVersions,
  workoutExercises,
  workouts,
  workoutSets,
} from '../schema';
import { seedDatabase } from '../seed';
import { createTestDb } from '../testing/createTestDb';
import { ValidationError, type Db } from '../types';
import {
  archiveExercise,
  getExercise,
  listExercises,
  saveExercise,
  setExerciseLoadType,
  unarchiveExercise,
} from './exercises';
import { listMuscleGroups } from './muscleGroups';
import { archiveRoutine } from './routines';
import { finishWorkout } from './workoutLifecycle';
import { completeSet, getWorkout } from './workouts';
import {
  exerciseId as seededExerciseId,
  saveTestRoutine,
  seededDb,
} from '@/testing/routineFixtures';
import { startTestWorkout } from '@/testing/workoutFixtures';

function setup(): Db {
  const db = createTestDb();
  seedDatabase(db);
  return db;
}

function groupId(db: Db, name: string): string {
  const group = listMuscleGroups(db).find((g) => g.name === name);
  if (!group) throw new Error(`Group not found: ${name}`);
  return group.id;
}

function exerciseId(db: Db, name: string): string {
  const row = listExercises(db, { archived: true })
    .concat(listExercises(db))
    .find((e) => e.name === name);
  if (!row) throw new Error(`Exercise not found: ${name}`);
  return row.id;
}

function thrownBy(fn: () => unknown): unknown {
  try {
    fn();
  } catch (error) {
    return error;
  }
  return undefined;
}

describe('exercise repository', () => {
  it('lists exercises alphabetically ignoring accents', () => {
    const db = setup();
    const names = listExercises(db).map((e) => e.name);
    expect(names).toHaveLength(90);
    expect(names.indexOf('Abdominal infra')).toBeGreaterThanOrEqual(0);
    expect(names.indexOf('Abdominal infra')).toBeLessThan(names.indexOf('Afundo'));

    db.insert(exercises)
      .values({
        id: 'zz',
        name: 'Ágil',
        nameNormalized: 'agil',
        muscleGroupId: groupId(db, 'Peito'),
        createdAt: 1,
        updatedAt: 1,
      })
      .run();
    const after = listExercises(db).map((e) => e.name);
    expect(after.indexOf('Afundo')).toBeLessThan(after.indexOf('Agachamento livre'));
    expect(after.indexOf('Agachamento livre')).toBeLessThan(after.indexOf('Ágil'));
  });

  it('creates an exercise in an existing group', () => {
    const db = setup();
    const peito = groupId(db, 'Peito');
    const { id } = saveExercise(db, { name: 'Supino declinado', group: { id: peito } });

    const item = listExercises(db).find((e) => e.id === id);
    expect(item).toEqual({
      id,
      name: 'Supino declinado',
      group: { id: peito, name: 'Peito', isBuiltin: true },
      measure: 'reps',
      loadType: 'total',
      lastDoneOn: null,
      archivedAt: null,
    });
  });

  it('creates an exercise by repetitions unless told otherwise, and saves a timed one', () => {
    const db = setup();
    const core = groupId(db, 'Abdômen');
    const byReps = saveExercise(db, { name: 'Abdominal bicicleta', group: { id: core } });
    const timed = saveExercise(db, {
      name: 'Prancha frontal',
      group: { id: core },
      measure: 'time',
    });

    expect(getExercise(db, byReps.id)?.measure).toBe('reps');
    expect(getExercise(db, timed.id)?.measure).toBe('time');
    expect(listExercises(db).find((e) => e.id === timed.id)?.measure).toBe('time');
    // the exercises that came with the app are all by repetitions
    expect(listExercises(db).filter((e) => e.measure === 'time')).toHaveLength(1);
  });

  it('keeps the measure when an edit does not say it, and changes it when it does', () => {
    const db = setup();
    const core = groupId(db, 'Abdômen');
    const { id } = saveExercise(db, { name: 'Prancha', group: { id: core }, measure: 'time' });

    saveExercise(db, { id, name: 'Prancha frontal', group: { id: core } });
    expect(getExercise(db, id)).toMatchObject({ name: 'Prancha frontal', measure: 'time' });

    saveExercise(db, { id, name: 'Prancha frontal', group: { id: core }, measure: 'reps' });
    expect(getExercise(db, id)?.measure).toBe('reps');
  });

  it('changes the measure of a used exercise without touching its done sets', () => {
    const db = seededDb();
    const legPress = seededExerciseId(db, 'Leg press 45°');
    const workoutId = startTestWorkout(db, { now: new Date(2026, 10, 10, 18, 0).getTime() });
    const [first] = getWorkout(db, workoutId)?.exercises[0]?.sets ?? [];
    if (!first) throw new Error('fixture');
    completeSet(db, first.id, { kind: first.kind, loadGrams: 50_000, reps: 10 });
    const before = getWorkout(db, workoutId)?.exercises[0]?.sets[0];

    const current = getExercise(db, legPress);
    if (!current) throw new Error('fixture');
    saveExercise(db, {
      id: legPress,
      name: current.name,
      group: { id: current.group.id },
      measure: 'time',
    });

    expect(getExercise(db, legPress)?.measure).toBe('time');
    expect(getWorkout(db, workoutId)?.exercises[0]?.sets[0]).toEqual(before);
    expect(before).toMatchObject({ reps: 10, measure: 'reps' });
  });

  it('creates an exercise with a total load unless told otherwise, and saves a per-side one', () => {
    const db = setup();
    const chest = groupId(db, 'Peito');
    const total = saveExercise(db, { name: 'Supino inclinado', group: { id: chest } });
    const perSide = saveExercise(db, {
      name: 'Supino com halteres',
      group: { id: chest },
      loadType: 'per_side',
    });

    expect(getExercise(db, total.id)?.loadType).toBe('total');
    expect(getExercise(db, perSide.id)?.loadType).toBe('per_side');
    expect(listExercises(db).find((e) => e.id === perSide.id)?.loadType).toBe('per_side');
    // the exercises that came with the app are all a total load
    expect(listExercises(db).filter((e) => e.loadType === 'per_side')).toHaveLength(1);
  });

  it('keeps the load type when an edit does not say it', () => {
    const db = setup();
    const chest = groupId(db, 'Peito');
    const { id } = saveExercise(db, {
      name: 'Supino com halteres',
      group: { id: chest },
      loadType: 'per_side',
    });

    saveExercise(db, { id, name: 'Supino com halteres planos', group: { id: chest } });
    expect(getExercise(db, id)).toMatchObject({
      name: 'Supino com halteres planos',
      loadType: 'per_side',
    });

    saveExercise(db, {
      id,
      name: 'Supino com halteres planos',
      group: { id: chest },
      loadType: 'total',
    });
    expect(getExercise(db, id)?.loadType).toBe('total');
  });

  it('leaves the planned loads of every routine as they are when its load type changes, archived routines too', () => {
    const db = seededDb();
    const rowing = seededExerciseId(db, 'Remada curvada com barra');
    saveTestRoutine(db);
    const archivedId = saveTestRoutine(db, { name: 'Ficha B' });
    archiveRoutine(db, archivedId);
    const before = {
      planned: db.select().from(plannedSets).all(),
      routines: db.select().from(routines).all(),
      versions: db.select().from(routineVersions).all(),
    };
    expect(before.planned.filter((set) => set.loadGrams === 20_000)).not.toHaveLength(0);

    const current = getExercise(db, rowing);
    if (!current) throw new Error('fixture');
    saveExercise(db, {
      id: rowing,
      name: current.name,
      group: { id: current.group.id },
      loadType: 'per_side',
    });

    expect(getExercise(db, rowing)?.loadType).toBe('per_side');
    // every planned load, its timestamp, the routines and their versions: exactly as they were
    expect(db.select().from(plannedSets).all()).toEqual(before.planned);
    expect(db.select().from(routines).all()).toEqual(before.routines);
    expect(db.select().from(routineVersions).all()).toEqual(before.versions);
  });

  it('changes the load type of a used exercise without touching its done sets', () => {
    const db = seededDb();
    const legPress = seededExerciseId(db, 'Leg press 45°');
    const workoutId = startTestWorkout(db, { now: new Date(2026, 10, 10, 18, 0).getTime() });
    const [first] = getWorkout(db, workoutId)?.exercises[0]?.sets ?? [];
    if (!first) throw new Error('fixture');
    completeSet(db, first.id, { kind: first.kind, loadGrams: 50_000, reps: 10 });
    const before = getWorkout(db, workoutId)?.exercises[0]?.sets[0];

    const current = getExercise(db, legPress);
    if (!current) throw new Error('fixture');
    saveExercise(db, {
      id: legPress,
      name: current.name,
      group: { id: current.group.id },
      loadType: 'per_side',
    });

    expect(getExercise(db, legPress)?.loadType).toBe('per_side');
    expect(getWorkout(db, workoutId)?.exercises[0]?.sets[0]).toEqual(before);
    expect(before).toMatchObject({ loadGrams: 50_000, loadType: 'total' });
  });

  describe('setExerciseLoadType', () => {
    it('only stores the type: nothing else is written, and the same type changes nothing', () => {
      const db = seededDb();
      const legPress = seededExerciseId(db, 'Leg press 45°');
      const workoutId = startTestWorkout(db, { now: new Date(2026, 10, 10, 18, 0).getTime() });
      const [first] = getWorkout(db, workoutId)?.exercises[0]?.sets ?? [];
      if (!first) throw new Error('fixture');
      completeSet(db, first.id, { kind: first.kind, loadGrams: 50_000, reps: 10 });
      const snapshot = () => ({
        planned: db.select().from(plannedSets).all(),
        versions: db.select().from(routineVersions).all(),
        routines: db.select().from(routines).all(),
        workouts: db.select().from(workouts).all(),
        workoutExercises: db.select().from(workoutExercises).all(),
        workoutSets: db.select().from(workoutSets).all(),
      });
      const before = snapshot();

      setExerciseLoadType(db, legPress, 'per_side');

      expect(getExercise(db, legPress)?.loadType).toBe('per_side');
      // the pending rows keep their planned load and the load type of the day they were born
      expect(snapshot()).toEqual(before);

      const updatedAt = db.select().from(exercises).where(eq(exercises.id, legPress)).get();
      setExerciseLoadType(db, legPress, 'per_side');
      expect(db.select().from(exercises).where(eq(exercises.id, legPress)).get()).toEqual(
        updatedAt,
      );
      expect(snapshot()).toEqual(before);

      setExerciseLoadType(db, legPress, 'total');
      expect(getExercise(db, legPress)?.loadType).toBe('total');
      expect(snapshot()).toEqual(before);
    });

    it('throws for an unknown exercise', () => {
      const db = setup();
      expect(() => setExerciseLoadType(db, 'missing', 'per_side')).toThrow(
        'Exercise not found: missing',
      );
    });
  });

  it('rejects an empty name', () => {
    const db = setup();
    const id = groupId(db, 'Peito');
    const error = thrownBy(() => saveExercise(db, { name: '  ', group: { id } }));
    expect(error).toBeInstanceOf(ValidationError);
    expect(error).toEqual(new ValidationError('name', 'Informe o nome do exercício.'));
    expect((error as ValidationError).field).toBe('name');
    expect(listExercises(db)).toHaveLength(90);
  });

  it('rejects a duplicate name ignoring case and accents', () => {
    const db = setup();
    const id = groupId(db, 'Costas');
    expect(() => saveExercise(db, { name: 'remada CURVADA com barra', group: { id } })).toThrow(
      new ValidationError('name', 'Já existe um exercício com esse nome.'),
    );
    expect(() => saveExercise(db, { name: 'FLEXAO de braço', group: { id } })).toThrow(
      new ValidationError('name', 'Já existe um exercício com esse nome.'),
    );
    expect(listExercises(db)).toHaveLength(90);
  });

  it('rejects a duplicate of an archived exercise', () => {
    const db = setup();
    archiveExercise(db, exerciseId(db, 'Voador'));
    expect(() => saveExercise(db, { name: 'voador', group: { id: groupId(db, 'Peito') } })).toThrow(
      new ValidationError('name', 'Já existe um exercício com esse nome.'),
    );
  });

  it('allows keeping its own name when editing', () => {
    const db = setup();
    const id = exerciseId(db, 'Remada curvada com barra');
    const costas = groupId(db, 'Costas');

    expect(
      saveExercise(db, { id, name: 'Remada curvada com barra', group: { id: costas } }),
    ).toEqual({ id });
    expect(
      saveExercise(db, { id, name: 'remada curvada COM barra', group: { id: costas } }),
    ).toEqual({ id });
    expect(listExercises(db)).toHaveLength(90);
    expect(getExercise(db, id)?.name).toBe('remada curvada COM barra');
  });

  it('rejects renaming onto another exercise name', () => {
    const db = setup();
    const id = exerciseId(db, 'Voador');
    expect(() =>
      saveExercise(db, { id, name: 'Barra fixa', group: { id: groupId(db, 'Peito') } }),
    ).toThrow(new ValidationError('name', 'Já existe um exercício com esse nome.'));
  });

  it('stores the name trimmed with inner spaces collapsed', () => {
    const db = setup();
    const { id } = saveExercise(db, {
      name: '  Supino   pegada fechada  ',
      group: { id: groupId(db, 'Peito') },
    });
    const row = db.select().from(exercises).where(eq(exercises.id, id)).get();
    expect(row?.name).toBe('Supino pegada fechada');
    expect(row?.nameNormalized).toBe('supino pegada fechada');
    expect(row?.archivedAt).toBeNull();
    expect(row?.seedKey).toBeNull();
  });

  it('updates the group and keeps the timestamps consistent', () => {
    const db = setup();
    const id = exerciseId(db, 'Voador');
    const before = db.select().from(exercises).where(eq(exercises.id, id)).get();
    saveExercise(db, { id, name: 'Voador', group: { id: groupId(db, 'Costas') } });
    const after = db.select().from(exercises).where(eq(exercises.id, id)).get();
    expect(after?.muscleGroupId).toBe(groupId(db, 'Costas'));
    expect(after?.createdAt).toBe(before?.createdAt);
    expect(after?.updatedAt).toBeGreaterThanOrEqual(before?.updatedAt ?? 0);
  });

  it('throws a plain error when editing an id that does not exist', () => {
    const db = setup();
    const error = thrownBy(() =>
      saveExercise(db, { id: 'missing', name: 'Qualquer', group: { id: groupId(db, 'Peito') } }),
    );
    expect(error).toBeInstanceOf(Error);
    expect(error).not.toBeInstanceOf(ValidationError);
  });

  it('rejects a group id that does not exist', () => {
    const db = setup();
    expect(() => saveExercise(db, { name: 'Novo exercício', group: { id: 'missing' } })).toThrow(
      new ValidationError('group', 'Escolha um grupo muscular.'),
    );
    expect(listExercises(db)).toHaveLength(90);
  });

  it('creates a new group from "Outro"', () => {
    const db = setup();
    const { id } = saveExercise(db, { name: 'Adução na máquina', group: { newName: 'Adutores' } });

    const groups = listMuscleGroups(db);
    expect(groups).toHaveLength(14);
    const created = groups.find((g) => g.name === 'Adutores');
    expect(created).toEqual({ id: expect.any(String), name: 'Adutores', isBuiltin: false });
    expect(getExercise(db, id)?.group).toEqual(created);
  });

  it('stores a new group name trimmed with inner spaces collapsed', () => {
    const db = setup();
    saveExercise(db, { name: 'Exercício A', group: { newName: '  Parte   interna ' } });
    expect(listMuscleGroups(db).at(-1)?.name).toBe('Parte interna');
  });

  it('reuses an existing group when the new name matches one', () => {
    const db = setup();
    const { id } = saveExercise(db, { name: 'Rosca nova', group: { newName: ' bíceps ' } });

    const groups = listMuscleGroups(db);
    expect(groups).toHaveLength(13);
    expect(getExercise(db, id)?.group.name).toBe('Bíceps');
    expect(getExercise(db, id)?.group.isBuiltin).toBe(true);
  });

  it('reuses an existing user group when the new name matches it', () => {
    const db = setup();
    saveExercise(db, { name: 'Exercício A', group: { newName: 'Adutores' } });
    const { id } = saveExercise(db, { name: 'Exercício B', group: { newName: 'ADUTORES' } });

    expect(listMuscleGroups(db)).toHaveLength(14);
    expect(getExercise(db, id)?.group.name).toBe('Adutores');
  });

  it('rejects an empty new group name', () => {
    const db = setup();
    expect(() => saveExercise(db, { name: 'Novo', group: { newName: '   ' } })).toThrow(
      new ValidationError('group', 'Informe o nome do grupo.'),
    );
    expect(listMuscleGroups(db)).toHaveLength(13);
    expect(listExercises(db)).toHaveLength(90);
  });

  it('leaves no half-created group when the exercise name is a duplicate', () => {
    const db = setup();
    expect(() => saveExercise(db, { name: 'Voador', group: { newName: 'Adutores' } })).toThrow(
      ValidationError,
    );
    expect(listMuscleGroups(db)).toHaveLength(13);
  });

  it('removes a user group that no exercise uses anymore', () => {
    const db = setup();
    const { id } = saveExercise(db, { name: 'Adução na máquina', group: { newName: 'Adutores' } });
    expect(listMuscleGroups(db).map((g) => g.name)).toContain('Adutores');

    saveExercise(db, {
      id,
      name: 'Adução na máquina',
      group: { id: groupId(db, 'Glúteos') },
    });

    expect(listMuscleGroups(db).map((g) => g.name)).not.toContain('Adutores');
    expect(listMuscleGroups(db)).toHaveLength(13);
    expect(getExercise(db, id)?.group.name).toBe('Glúteos');
  });

  it('keeps a user group while another exercise still uses it', () => {
    const db = setup();
    const first = saveExercise(db, { name: 'Exercício A', group: { newName: 'Adutores' } });
    saveExercise(db, { name: 'Exercício B', group: { newName: 'Adutores' } });

    saveExercise(db, {
      id: first.id,
      name: 'Exercício A',
      group: { id: groupId(db, 'Glúteos') },
    });
    expect(listMuscleGroups(db).map((g) => g.name)).toContain('Adutores');
  });

  it('keeps a user group while an archived exercise still uses it', () => {
    const db = setup();
    const { id } = saveExercise(db, { name: 'Adução na máquina', group: { newName: 'Adutores' } });
    archiveExercise(db, id);
    expect(listMuscleGroups(db).map((g) => g.name)).toContain('Adutores');
    expect(getExercise(db, id)?.group.name).toBe('Adutores');
  });

  it('never removes a built-in group', () => {
    const db = setup();
    const lombar = groupId(db, 'Lombar');
    for (const item of listExercises(db).filter((e) => e.group.id === lombar)) {
      archiveExercise(db, item.id);
    }
    expect(listExercises(db).filter((e) => e.group.id === lombar)).toHaveLength(0);
    expect(listMuscleGroups(db).map((g) => g.name)).toContain('Lombar');

    // Moving the last active exercise out of a built-in group does not remove it either.
    const peito = groupId(db, 'Peito');
    for (const item of listExercises(db).filter((e) => e.group.id === peito)) {
      saveExercise(db, { id: item.id, name: item.name, group: { id: groupId(db, 'Costas') } });
    }
    expect(listMuscleGroups(db).map((g) => g.name)).toContain('Peito');
    expect(db.select().from(muscleGroups).all()).toHaveLength(13);
  });

  it('lists built-in groups in spec order followed by user groups alphabetically', () => {
    const db = setup();
    saveExercise(db, { name: 'Exercício Z', group: { newName: 'Zigomático' } });
    saveExercise(db, { name: 'Exercício A', group: { newName: 'Adutores' } });
    saveExercise(db, { name: 'Exercício E', group: { newName: 'Élitro' } });

    const groups = listMuscleGroups(db);
    expect(groups).toHaveLength(16);
    expect(groups.slice(0, 13).every((g) => g.isBuiltin)).toBe(true);
    expect(groups[0]?.name).toBe('Peito');
    expect(groups[1]?.name).toBe('Costas');
    expect(groups.slice(13).map((g) => g.name)).toEqual(['Adutores', 'Élitro', 'Zigomático']);
    expect(groups.slice(13).every((g) => !g.isBuiltin)).toBe(true);
  });

  it('hides archived exercises from the default list and shows them when asked', () => {
    const db = setup();
    const id = exerciseId(db, 'Voador');
    archiveExercise(db, id);

    expect(listExercises(db).map((e) => e.id)).not.toContain(id);
    expect(listExercises(db)).toHaveLength(89);
    expect(listExercises(db, { archived: false })).toHaveLength(89);

    const archived = listExercises(db, { archived: true });
    expect(archived).toHaveLength(1);
    expect(archived[0]?.id).toBe(id);
    expect(archived[0]?.archivedAt).toEqual(expect.any(Number));
    expect(getExercise(db, id)?.archivedAt).toEqual(archived[0]?.archivedAt);
  });

  it('unarchives an exercise, even when its name now collides', () => {
    const db = setup();
    const id = exerciseId(db, 'Voador');
    archiveExercise(db, id);
    expect(() => saveExercise(db, { name: 'Voador', group: { id: groupId(db, 'Peito') } })).toThrow(
      ValidationError,
    );

    unarchiveExercise(db, id);
    expect(listExercises(db).map((e) => e.id)).toContain(id);
    expect(getExercise(db, id)?.archivedAt).toBeNull();
    expect(listExercises(db, { archived: true })).toHaveLength(0);
  });

  it('returns the exercise detail with an empty usedIn, or null when missing', () => {
    const db = setup();
    const id = exerciseId(db, 'Voador');
    expect(getExercise(db, id)).toEqual({
      id,
      name: 'Voador',
      group: { id: groupId(db, 'Peito'), name: 'Peito', isBuiltin: true },
      measure: 'reps',
      loadType: 'total',
      lastDoneOn: null,
      archivedAt: null,
      workoutCount: 0,
      usedIn: [],
    });
    expect(getExercise(db, 'missing')).toBeNull();
  });

  it('throws a plain error when archiving or unarchiving an unknown id', () => {
    const db = setup();
    expect(() => archiveExercise(db, 'missing')).toThrow('Exercise not found: missing');
    expect(() => unarchiveExercise(db, 'missing')).toThrow('Exercise not found: missing');
  });

  it('reports the day an exercise was last done and in how many workouts', () => {
    const db = seededDb();
    const legPress = seededExerciseId(db, 'Leg press 45°');
    const rowing = seededExerciseId(db, 'Remada curvada com barra');
    expect(getExercise(db, legPress)).toMatchObject({ lastDoneOn: null, workoutCount: 0 });

    function workoutDone(startedAt: number, setsDone: number): void {
      const id = startTestWorkout(db, { now: startedAt });
      const sets = (getWorkout(db, id)?.exercises[0]?.sets ?? []).slice(0, setsDone);
      sets.forEach((set, index) => {
        const at = startedAt + (index + 1) * 60_000;
        completeSet(db, set.id, { kind: set.kind, loadGrams: 50_000, reps: 10 }, at);
      });
      finishWorkout(db, id);
    }
    // two workouts with the leg press done (several sets each), one where it was not
    workoutDone(new Date(2026, 10, 10, 18, 0).getTime(), 3);
    workoutDone(new Date(2026, 10, 12, 23, 50).getTime(), 1);
    const untouched = startTestWorkout(db, { now: new Date(2026, 10, 14, 18, 0).getTime() });
    finishWorkout(db, untouched);

    expect(getExercise(db, legPress)).toMatchObject({ lastDoneOn: '2026-11-12', workoutCount: 2 });
    expect(listExercises(db).find((e) => e.id === legPress)?.lastDoneOn).toBe('2026-11-12');
    expect(listExercises(db).find((e) => e.id === rowing)?.lastDoneOn).toBeNull();
    expect(getExercise(db, rowing)).toMatchObject({ lastDoneOn: null, workoutCount: 0 });
  });
});
