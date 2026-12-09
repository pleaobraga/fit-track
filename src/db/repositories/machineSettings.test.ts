import { and, eq, isNull } from 'drizzle-orm';

import type { MachineSetting } from '@/domain/machineSettings';
import { exerciseId, seededDb } from '@/testing/routineFixtures';

import { newId } from '../ids';
import { machineSettings } from '../schema';
import { ValidationError, type Db } from '../types';
import { getMachineSettings, listExerciseSettings, saveMachineSettings } from './machineSettings';
import { createPlace, deletePlace } from './places';

const seat: MachineSetting = { name: 'Altura do banco', value: '4' };
const back: MachineSetting = { name: 'Encosto', value: '2' };
const seatHigher: MachineSetting = { name: 'Altura do banco', value: '6' };
const backHigher: MachineSetting = { name: 'Encosto', value: '3' };
const first = [seat, back];
const second = [seatHigher, backHigher];

type Setup = { db: Db; row: string; fly: string; smartFit: string; bluefit: string };

function setup(): Setup {
  const db = seededDb();
  return {
    db,
    row: exerciseId(db, 'Remada curvada com barra'),
    fly: exerciseId(db, 'Voador'),
    smartFit: createPlace(db, 'Smart Fit Centro').id,
    bluefit: createPlace(db, 'Bluefit Savassi').id,
  };
}

function storedRows(db: Db, exercise: string): { placeId: string | null; settings: string }[] {
  return db
    .select({ placeId: machineSettings.placeId, settings: machineSettings.settings })
    .from(machineSettings)
    .where(eq(machineSettings.exerciseId, exercise))
    .all();
}

function defaultRows(db: Db, exercise: string): number {
  return db
    .select({ id: machineSettings.id })
    .from(machineSettings)
    .where(and(eq(machineSettings.exerciseId, exercise), isNull(machineSettings.placeId)))
    .all().length;
}

function save(
  { db, row }: Setup,
  placeId: string | null,
  settings: readonly MachineSetting[],
  exercise = row,
): void {
  saveMachineSettings(db, { exerciseId: exercise, placeId, settings });
}

function show({ db, row }: Setup, placeId: string | null, exercise = row) {
  return getMachineSettings(db, exercise, placeId);
}

function thrownBy(action: () => void): unknown {
  try {
    action();
  } catch (error) {
    return error;
  }
  return undefined;
}

function insertRaw(db: Db, exercise: string, placeId: string | null, settings: string): void {
  db.insert(machineSettings)
    .values({
      id: newId(),
      createdAt: 1,
      updatedAt: 1,
      exerciseId: exercise,
      placeId,
      settings,
    })
    .run();
}

describe('getMachineSettings and saveMachineSettings', () => {
  it('shows nothing for an exercise with no settings, with or without place', () => {
    const s = setup();
    const nothing = { settings: [], fromDefault: false, leftEmpty: false };
    expect(show(s, null)).toEqual(nothing);
    expect(show(s, s.smartFit)).toEqual(nothing);
  });

  it("makes the first settings of an exercise, noted at a place, its default and that place's list", () => {
    const s = setup();
    save(s, s.smartFit, first);
    expect(show(s, s.smartFit)).toEqual({ settings: first, fromDefault: false, leftEmpty: false });
    expect(show(s, null)).toEqual({ settings: first, fromDefault: false, leftEmpty: false });
    expect(show(s, s.bluefit)).toEqual({ settings: first, fromDefault: true, leftEmpty: false });
    expect(defaultRows(s.db, s.row)).toBe(1);
  });

  it('keeps later settings of a place for that place only, the whole list', () => {
    const s = setup();
    save(s, s.smartFit, first);
    save(s, s.bluefit, second);
    expect(show(s, s.bluefit)).toEqual({ settings: second, fromDefault: false, leftEmpty: false });
    expect(show(s, null).settings).toEqual(first);
    expect(show(s, s.smartFit).settings).toEqual(first);
    expect(storedRows(s.db, s.row)).toHaveLength(3);
  });

  it('changes the default from a workout without place, leaving the places that have their own', () => {
    const s = setup();
    save(s, s.smartFit, first);
    const third = createPlace(s.db, 'Academia do Bairro').id;
    save(s, null, second);
    expect(show(s, null)).toEqual({ settings: second, fromDefault: false, leftEmpty: false });
    expect(show(s, third)).toEqual({ settings: second, fromDefault: true, leftEmpty: false });
    expect(show(s, s.smartFit)).toEqual({ settings: first, fromDefault: false, leftEmpty: false });
  });

  it('keeps the order given and drops the rows without name or value', () => {
    const s = setup();
    save(s, null, [
      { name: 'Encosto', value: '2' },
      { name: '  ', value: '9' },
      { name: 'Pegada', value: '' },
      { name: '  Altura do banco ', value: ' 4 ' },
    ]);
    expect(show(s, null).settings).toEqual([back, seat]);
  });

  it('leaves a place empty when every setting it showed is removed, even with a default', () => {
    const s = setup();
    save(s, s.smartFit, first);
    save(s, s.smartFit, []);
    expect(show(s, s.smartFit)).toEqual({ settings: [], fromDefault: false, leftEmpty: true });
    expect(show(s, null).settings).toEqual(first);
    // Bluefit still shows the default, and saving nothing there leaves it empty too.
    save(s, s.bluefit, []);
    expect(show(s, s.bluefit)).toEqual({ settings: [], fromDefault: false, leftEmpty: true });
    const third = createPlace(s.db, 'Academia do Bairro').id;
    expect(show(s, third)).toEqual({ settings: first, fromDefault: true, leftEmpty: false });
  });

  it('fills a place left empty again with what is saved there, without touching the default', () => {
    const s = setup();
    save(s, s.smartFit, first);
    save(s, s.smartFit, []);
    save(s, s.smartFit, second);
    expect(show(s, s.smartFit)).toEqual({ settings: second, fromDefault: false, leftEmpty: false });
    expect(show(s, null).settings).toEqual(first);
  });

  it('writes nothing when a place that showed nothing saves nothing', () => {
    const s = setup();
    save(s, s.smartFit, []);
    expect(storedRows(s.db, s.row)).toEqual([]);
    save(s, null, first);
    expect(show(s, s.smartFit)).toEqual({ settings: first, fromDefault: true, leftEmpty: false });
  });

  it("clears the default when every setting is removed without place, keeping the places' own lists, empty or not", () => {
    const s = setup();
    save(s, s.smartFit, first);
    save(s, s.bluefit, []);
    save(s, null, []);
    expect(defaultRows(s.db, s.row)).toBe(0);
    expect(show(s, null)).toEqual({ settings: [], fromDefault: false, leftEmpty: false });
    expect(show(s, s.smartFit).settings).toEqual(first);
    expect(show(s, s.bluefit)).toEqual({ settings: [], fromDefault: false, leftEmpty: true });
  });

  it('keeps a single default row when the default is saved twice, and none when it is cleared', () => {
    const s = setup();
    save(s, null, first);
    save(s, null, second);
    expect(defaultRows(s.db, s.row)).toBe(1);
    expect(show(s, null).settings).toEqual(second);
    save(s, null, []);
    expect(defaultRows(s.db, s.row)).toBe(0);
    expect(storedRows(s.db, s.row)).toEqual([]);
  });

  it('refuses a stored list that is not a list of settings', () => {
    const s = setup();
    insertRaw(s.db, s.row, s.smartFit, 'x');
    expect(() => show(s, s.smartFit)).toThrow(Error);
    for (const bad of [
      '{"name":"a","value":"1"}',
      '[{"name":"a","value":1}]',
      '[{"name":"a"}]',
      '[1]',
      'null',
    ]) {
      const other = createPlace(s.db, `Local ${bad.length}${bad.charCodeAt(2)}`).id;
      insertRaw(s.db, s.row, other, bad);
      expect(() => show(s, other)).toThrow(Error);
    }
    insertRaw(s.db, s.fly, null, '[{"name":"a","value":"1"},5]');
    expect(() => show(s, null, s.fly)).toThrow(Error);
  });

  it('reads the default only when it is shown: a spoiled default does not hide the own list of a place', () => {
    const s = setup();
    insertRaw(s.db, s.row, null, 'x');
    save(s, s.smartFit, first);
    expect(show(s, s.smartFit).settings).toEqual(first);
    expect(() => show(s, s.bluefit)).toThrow(Error);
    expect(() => show(s, null)).toThrow(Error);
  });

  it("keeps the settings of one exercise apart from another's", () => {
    const s = setup();
    save(s, s.smartFit, first);
    save(s, s.smartFit, second, s.fly);
    expect(show(s, s.smartFit).settings).toEqual(first);
    expect(show(s, s.smartFit, s.fly).settings).toEqual(second);
    save(s, null, [], s.fly);
    expect(show(s, null).settings).toEqual(first);
    expect(show(s, null, s.fly).settings).toEqual([]);
  });

  it('takes only the settings of a deleted place', () => {
    const s = setup();
    save(s, s.smartFit, first);
    save(s, s.bluefit, second);
    deletePlace(s.db, s.smartFit);
    expect(show(s, null).settings).toEqual(first);
    expect(show(s, s.bluefit)).toEqual({ settings: second, fromDefault: false, leftEmpty: false });
  });

  it('throws for an unknown exercise or place, writing nothing', () => {
    const s = setup();
    expect(thrownBy(() => save(s, s.smartFit, first, 'missing'))).toBeInstanceOf(Error);
    expect(thrownBy(() => save(s, 'missing', first))).toBeInstanceOf(Error);
    expect(thrownBy(() => save(s, 'missing', []))).toBeInstanceOf(Error);
    expect(storedRows(s.db, s.row)).toEqual([]);
    expect(storedRows(s.db, 'missing')).toEqual([]);
  });
});

describe('listExerciseSettings', () => {
  const grip: MachineSetting = { name: 'Pegada', value: 'neutra' };

  it('lists the default and each place with a list of its own, by name, a place left empty too', () => {
    const s = setup();
    const academia = createPlace(s.db, 'Academia Nova').id;
    createPlace(s.db, 'Box');
    saveMachineSettings(s.db, {
      exerciseId: s.row,
      placeId: s.smartFit,
      settings: [seat, back, grip],
    });
    saveMachineSettings(s.db, { exerciseId: s.row, placeId: s.bluefit, settings: second });
    saveMachineSettings(s.db, { exerciseId: s.row, placeId: academia, settings: [] });
    saveMachineSettings(s.db, { exerciseId: s.fly, placeId: s.smartFit, settings: [seatHigher] });

    expect(listExerciseSettings(s.db, s.row)).toEqual({
      defaults: [seat, back, grip],
      places: [
        { placeId: academia, placeName: 'Academia Nova', settings: [] },
        { placeId: s.bluefit, placeName: 'Bluefit Savassi', settings: second },
        { placeId: s.smartFit, placeName: 'Smart Fit Centro', settings: [seat, back, grip] },
      ],
    });
  });

  it('lists no place for an exercise with only a default, and nothing for one with none', () => {
    const s = setup();
    saveMachineSettings(s.db, { exerciseId: s.row, placeId: null, settings: first });
    expect(listExerciseSettings(s.db, s.row)).toEqual({ defaults: first, places: [] });
    expect(listExerciseSettings(s.db, s.fly)).toEqual({ defaults: [], places: [] });
  });

  it('refuses a stored list that is not a list of settings when listing', () => {
    const s = setup();
    insertRaw(s.db, s.row, s.smartFit, 'x');
    expect(() => listExerciseSettings(s.db, s.row)).toThrow(Error);
  });
});

describe('the length of a machine setting', () => {
  function refusal(action: () => void): ValidationError | undefined {
    try {
      action();
    } catch (error) {
      if (error instanceof ValidationError) return error;
      throw error;
    }
    return undefined;
  }

  it('refuses a name of 31 characters and a value of 21, and takes 30 and 20 after trimming', () => {
    const { db, row, smartFit } = setup();
    const save = (settings: MachineSetting[]) =>
      saveMachineSettings(db, { exerciseId: row, placeId: smartFit, settings });

    expect(refusal(() => save([{ name: 'N'.repeat(31), value: '4' }]))).toMatchObject({
      field: 'name',
      message: 'Use até 30 caracteres.',
    });
    expect(refusal(() => save([{ name: 'Banco', value: 'V'.repeat(21) }]))).toMatchObject({
      field: 'value',
      message: 'Use até 20 caracteres.',
    });
    expect(getMachineSettings(db, row, smartFit).settings).toEqual([]);

    save([{ name: ` ${'N'.repeat(30)} `, value: ` ${'V'.repeat(20)} ` }]);
    expect(getMachineSettings(db, row, smartFit).settings).toEqual([
      { name: 'N'.repeat(30), value: 'V'.repeat(20) },
    ]);
  });
});
