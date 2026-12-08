import { act, renderHook } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import { DbProvider } from '@/db/DbProvider';
import { listExercises, saveExercise, setExerciseLoadType } from '@/db/repositories/exercises';
import { createPlace } from '@/db/repositories/places';
import { getRoutineDraftAt, savePlaceVariation } from '@/db/repositories/placeRoutines';
import { getRoutineDraft, saveRoutine } from '@/db/repositories/routines';
import { ValidationError, type Db } from '@/db/types';
import { todayIsoDate } from '@/domain/dates';
import {
  A1_EXERCISES,
  exerciseDraft,
  exerciseId,
  routineDraft,
  saveTestRoutine,
  seededDb,
  warmupSet as warmup,
  workSet as work,
} from '@/testing/routineFixtures';

import { useRoutineEditor } from './useRoutineEditor';

function dbWrapper(db: Db) {
  return function Wrapper({ children }: { children: ReactNode }) {
    return <DbProvider db={db}>{children}</DbProvider>;
  };
}

async function renderEditor(db: Db, id?: string) {
  return renderHook(() => useRoutineEditor(id), { wrapper: dbWrapper(db) });
}

/** Sets the seeded exercise to be measured by time and gives its id. */
function makeTimed(db: Db, name: string): string {
  const found = listExercises(db).find((item) => item.name === name);
  if (!found) throw new Error('fixture');
  saveExercise(db, { id: found.id, name, group: { id: found.group.id }, measure: 'time' });
  return found.id;
}

describe('useRoutineEditor', () => {
  it('starts a new routine with one empty variation and rest_days 3', async () => {
    const { result } = await renderEditor(seededDb());

    expect(result.current.draft).toEqual({
      name: '',
      restSeconds: null,
      recurrence: { type: 'rest_days', restDays: 3 },
      startDate: todayIsoDate(),
      variations: [{ exercises: [] }],
    });
    expect(result.current.isNew).toBe(true);
    expect(result.current.routineId).toBeNull();
    expect(result.current.selectedVariation).toBe(0);
    expect(result.current.dirty).toBe(false);
    expect(result.current.notFound).toBe(false);
  });

  it('starts a new routine for the id "new" too', async () => {
    const { result } = await renderEditor(seededDb(), 'new');
    expect(result.current.isNew).toBe(true);
    expect(result.current.notFound).toBe(false);
  });

  it('loads an existing routine', async () => {
    const db = seededDb();
    const id = saveTestRoutine(db);
    const { result } = await renderEditor(db, id);

    expect(result.current.isNew).toBe(false);
    expect(result.current.routineId).toBe(id);
    expect(result.current.version).toBe(1);
    expect(result.current.used).toBe(false);
    expect(result.current.draft).toEqual(getRoutineDraft(db, id)?.draft);
    expect(result.current.dirty).toBe(false);
  });

  it('flags an id that does not exist', async () => {
    const { result } = await renderEditor(seededDb(), 'missing-id');
    expect(result.current.notFound).toBe(true);
    expect(result.current.dirty).toBe(false);
  });

  it('duplicates the current variation as the next one', async () => {
    const db = seededDb();
    const id = saveTestRoutine(db, {
      variations: [{ exercises: A1_EXERCISES.map((name) => exerciseDraft(db, name)) }],
    });
    const { result } = await renderEditor(db, id);

    await act(async () => result.current.duplicateVariation());

    const { variations } = result.current.draft;
    expect(variations).toHaveLength(2);
    expect(variations[0]?.exercises).toHaveLength(4);
    expect(variations[1]).toEqual(variations[0]);
    expect(result.current.selectedVariation).toBe(1);
    expect(result.current.dirty).toBe(true);
  });

  it('inserts the copy right after the selected variation, not at the end', async () => {
    const db = seededDb();
    const id = saveTestRoutine(db);
    const { result } = await renderEditor(db, id);
    const second = result.current.draft.variations[1];

    await act(async () => result.current.duplicateVariation());

    const { variations } = result.current.draft;
    expect(variations).toHaveLength(3);
    expect(variations[1]).toEqual(variations[0]);
    expect(variations[2]).toEqual(second);
    expect(result.current.selectedVariation).toBe(1);
  });

  it('copies a variation without sharing its exercises with the original', async () => {
    const db = seededDb();
    const { result } = await renderEditor(db, saveTestRoutine(db));

    await act(async () => result.current.duplicateVariation());
    await act(async () => result.current.addSet(0, 'work'));

    const [original, copy] = result.current.draft.variations;
    expect(original?.exercises[0]?.sets).toHaveLength(3);
    expect(copy?.exercises[0]?.sets).toHaveLength(4);
  });

  it('starts a duplicated variation without a name', async () => {
    const db = seededDb();
    const { result } = await renderEditor(db, saveTestRoutine(db));
    await act(async () => result.current.setVariationName(0, 'Foco peito'));

    await act(async () => result.current.duplicateVariation());

    const { variations } = result.current.draft;
    expect(variations[0]?.name).toBe('Foco peito');
    expect(variations[1]?.name ?? null).toBeNull();
    expect(variations[1]?.exercises).toEqual(variations[0]?.exercises);
  });

  it('renames only the selected variation and leaves the others alone', async () => {
    const db = seededDb();
    const { result } = await renderEditor(db, saveTestRoutine(db));
    await act(async () => result.current.selectVariation(1));

    await act(async () => result.current.setVariationName(1, 'Pernas'));

    const [first, second] = result.current.draft.variations;
    expect(first?.name).toBeNull();
    expect(second?.name).toBe('Pernas');
    expect(result.current.dirty).toBe(true);
  });

  it('does not count typing the automatic label back as a change', async () => {
    const db = seededDb();
    const { result } = await renderEditor(db, saveTestRoutine(db));

    await act(async () => result.current.setVariationName(0, 'Foco'));
    expect(result.current.dirty).toBe(true);
    await act(async () => result.current.setVariationName(0, 'A1'));

    expect(result.current.dirty).toBe(false);
  });

  it('keeps the name of a variation while its exercises change', async () => {
    const db = seededDb();
    const { result } = await renderEditor(db, saveTestRoutine(db));
    await act(async () => result.current.setVariationName(0, 'Foco peito'));

    await act(async () => result.current.addExercises([exerciseId(db, 'Voador')]));
    await act(async () => result.current.moveExercise(0, 1));
    await act(async () => result.current.removeExercise(0));

    expect(result.current.draft.variations[0]?.name).toBe('Foco peito');
  });

  it('counts emptying the name as a change', async () => {
    const db = seededDb();
    const { result } = await renderEditor(db, saveTestRoutine(db));

    await act(async () => result.current.setVariationName(0, ''));

    expect(result.current.dirty).toBe(true);
  });

  it('selects a variation', async () => {
    const db = seededDb();
    const { result } = await renderEditor(db, saveTestRoutine(db));

    await act(async () => result.current.selectVariation(1));

    expect(result.current.selectedVariation).toBe(1);
    expect(result.current.dirty).toBe(false);
  });

  it('removes a variation and keeps the selection valid', async () => {
    const db = seededDb();
    const { result } = await renderEditor(db, saveTestRoutine(db));

    await act(async () => result.current.selectVariation(1));
    await act(async () => result.current.removeVariation(1));

    expect(result.current.draft.variations).toHaveLength(1);
    expect(result.current.selectedVariation).toBe(0);
  });

  it('keeps the same variation selected when an earlier one is removed', async () => {
    const db = seededDb();
    const { result } = await renderEditor(db, saveTestRoutine(db));
    await act(async () => result.current.duplicateVariation());
    await act(async () => result.current.selectVariation(2));
    const selected = result.current.draft.variations[2];

    await act(async () => result.current.removeVariation(0));

    expect(result.current.selectedVariation).toBe(1);
    expect(result.current.draft.variations[1]).toEqual(selected);
  });

  it('does nothing when removing the only variation', async () => {
    const { result } = await renderEditor(seededDb());

    await act(async () => result.current.removeVariation(0));

    expect(result.current.draft.variations).toHaveLength(1);
    expect(result.current.dirty).toBe(false);
  });

  it('adds a warm-up after the last warm-up and a work set at the end', async () => {
    const db = seededDb();
    const id = saveTestRoutine(db, {
      variations: [{ exercises: [exerciseDraft(db, 'Leg press 45°', [warmup, work, work])] }],
    });
    const { result } = await renderEditor(db, id);
    const kinds = () =>
      result.current.draft.variations[0]?.exercises[0]?.sets.map((set) => set.kind);

    await act(async () => result.current.addSet(0, 'warmup'));
    expect(kinds()).toEqual(['warmup', 'warmup', 'work', 'work']);

    await act(async () => result.current.addSet(0, 'work'));
    expect(kinds()).toEqual(['warmup', 'warmup', 'work', 'work', 'work']);
  });

  it('puts the first warm-up at the start and gives new sets no forecast', async () => {
    const db = seededDb();
    const id = saveTestRoutine(db, {
      variations: [{ exercises: [exerciseDraft(db, 'Leg press 45°', [work, work])] }],
    });
    const { result } = await renderEditor(db, id);

    await act(async () => result.current.addSet(0, 'warmup'));

    const sets = result.current.draft.variations[0]?.exercises[0]?.sets;
    expect(sets?.[0]).toEqual({ kind: 'warmup', loadGrams: null, reps: null });
    expect(sets?.map((set) => set.kind)).toEqual(['warmup', 'work', 'work']);
  });

  it('updates and removes a set of the selected variation', async () => {
    const db = seededDb();
    const { result } = await renderEditor(db, saveTestRoutine(db));
    await act(async () => result.current.selectVariation(0));

    await act(async () => result.current.updateSet(1, 1, { loadGrams: 62500 }));
    expect(result.current.draft.variations[0]?.exercises[1]?.sets[1]).toEqual({
      kind: 'work',
      loadGrams: 62500,
      reps: 10,
      seconds: null,
    });

    await act(async () => result.current.updateSet(1, 1, { reps: null }));
    expect(result.current.draft.variations[0]?.exercises[1]?.sets[1]).toEqual({
      kind: 'work',
      loadGrams: 62500,
      reps: null,
      seconds: null,
    });

    await act(async () => result.current.removeSet(1, 0));
    expect(result.current.draft.variations[0]?.exercises[1]?.sets).toHaveLength(2);
  });

  it('adds exercises at the end with two work sets and no forecast', async () => {
    const db = seededDb();
    const { result } = await renderEditor(db);
    const ids = [exerciseId(db, 'Voador'), exerciseId(db, 'Barra fixa')];

    await act(async () => result.current.addExercises(ids));

    const [voador, barra] = result.current.draft.variations[0]?.exercises ?? [];
    expect(voador).toEqual({
      exerciseId: ids[0],
      exerciseName: 'Voador',
      groupName: 'Peito',
      measure: 'reps',
      loadType: 'total',
      sets: [
        { kind: 'work', loadGrams: null, reps: null },
        { kind: 'work', loadGrams: null, reps: null },
      ],
    });
    expect(barra?.exerciseName).toBe('Barra fixa');
    expect(result.current.dirty).toBe(true);
  });

  it('adds exercises to the selected variation only', async () => {
    const db = seededDb();
    const { result } = await renderEditor(db, saveTestRoutine(db));
    await act(async () => result.current.selectVariation(1));

    await act(async () => result.current.addExercises([exerciseId(db, 'Voador')]));

    expect(result.current.draft.variations[0]?.exercises).toHaveLength(4);
    expect(result.current.draft.variations[1]?.exercises).toHaveLength(2);
  });

  it('refuses an exercise that does not exist and changes nothing', async () => {
    const db = seededDb();
    const { result } = await renderEditor(db);

    expect(() => result.current.addExercises([exerciseId(db, 'Voador'), 'missing'])).toThrow(
      'Exercise not found: missing',
    );
    expect(result.current.draft.variations[0]?.exercises).toHaveLength(0);
  });

  it('adds an exercise to the routine with the load type of its registration', async () => {
    const db = seededDb();
    setExerciseLoadType(db, exerciseId(db, 'Voador'), 'per_side');
    const { result } = await renderEditor(db);

    await act(async () =>
      result.current.addExercises([exerciseId(db, 'Voador'), exerciseId(db, 'Barra fixa')]),
    );

    const [voador, barra] = result.current.draft.variations[0]?.exercises ?? [];
    expect(voador?.loadType).toBe('per_side');
    expect(barra?.loadType).toBe('total');
  });

  describe('setLoadType', () => {
    it('gives the type to the exercise in every variation, keeping the planned loads and the other exercises', async () => {
      const db = seededDb();
      const id = saveTestRoutine(db, {
        variations: [
          { exercises: [exerciseDraft(db, 'Voador'), exerciseDraft(db, 'Barra fixa')] },
          { exercises: [exerciseDraft(db, 'Barra fixa'), exerciseDraft(db, 'Voador')] },
        ],
      });
      const { result } = await renderEditor(db, id);
      const loads = result.current.draft.variations.map((variation) =>
        variation.exercises.map((exercise) => exercise.sets.map((set) => set.loadGrams)),
      );

      await act(async () => result.current.setLoadType(exerciseId(db, 'Voador'), 'per_side'));

      const draft = result.current.draft;
      expect(draft.variations.map((v) => v.exercises.map((e) => e.loadType))).toEqual([
        ['per_side', 'total'],
        ['total', 'per_side'],
      ]);
      expect(
        draft.variations.map((v) => v.exercises.map((e) => e.sets.map((set) => set.loadGrams))),
      ).toEqual(loads);
    });

    it('does not make the draft dirty, and a type already in use leaves the draft as it was', async () => {
      const db = seededDb();
      const { result } = await renderEditor(db, saveTestRoutine(db));
      const first = result.current.draft.variations[0]?.exercises[0];
      const before = result.current.draft;

      await act(async () => result.current.setLoadType(first?.exerciseId ?? '', 'total'));
      expect(result.current.draft).toBe(before);

      await act(async () => result.current.setLoadType(first?.exerciseId ?? '', 'per_side'));
      expect(result.current.draft.variations[0]?.exercises[0]?.loadType).toBe('per_side');
      expect(result.current.dirty).toBe(false);
    });

    it('changes nothing for an exercise the draft does not have', async () => {
      const db = seededDb();
      const { result } = await renderEditor(db, saveTestRoutine(db));
      const before = result.current.draft;

      await act(async () => result.current.setLoadType('missing', 'per_side'));

      expect(result.current.draft).toBe(before);
    });
  });

  it('adds an exercise to the routine with the measure of its registration', async () => {
    const db = seededDb();
    const timed = makeTimed(db, 'Abdominal infra');
    const { result } = await renderEditor(db);

    await act(async () => result.current.addExercises([timed, exerciseId(db, 'Voador')]));

    const [plank, voador] = result.current.draft.variations[0]?.exercises ?? [];
    expect(plank).toMatchObject({ exerciseName: 'Abdominal infra', measure: 'time' });
    expect(voador?.measure).toBe('reps');
  });

  it('plans seconds on a set without touching the rest of the exercise', async () => {
    const db = seededDb();
    const timed = makeTimed(db, 'Abdominal infra');
    const { result } = await renderEditor(db);
    await act(async () => result.current.addExercises([timed]));
    const before = result.current.draft.variations[0]?.exercises[0];

    await act(async () => result.current.updateSet(0, 1, { seconds: 45 }));

    const after = result.current.draft.variations[0]?.exercises[0];
    expect(after?.sets[1]).toEqual({ kind: 'work', loadGrams: null, reps: null, seconds: 45 });
    expect(after?.sets[0]).toEqual(before?.sets[0]);
    expect(after).toMatchObject({ exerciseName: 'Abdominal infra', measure: 'time' });
  });

  it('counts a change of the planned seconds as a change of the draft', async () => {
    const db = seededDb();
    const timed = makeTimed(db, 'Abdominal infra');
    const { result } = await renderEditor(db);
    await act(async () => result.current.setName('Ficha P'));
    await act(async () => result.current.addExercises([timed]));
    await act(async () => result.current.updateSet(0, 0, { seconds: 45 }));
    await act(async () => {
      result.current.save();
    });
    expect(result.current.dirty).toBe(false);

    await act(async () => result.current.updateSet(0, 0, { seconds: 60 }));
    expect(result.current.dirty).toBe(true);

    await act(async () => result.current.updateSet(0, 0, { seconds: 45 }));
    expect(result.current.dirty).toBe(false);
  });

  it('removes an exercise', async () => {
    const db = seededDb();
    const { result } = await renderEditor(db, saveTestRoutine(db));

    await act(async () => result.current.removeExercise(1));

    const names = result.current.draft.variations[0]?.exercises.map((e) => e.exerciseName);
    expect(names).toEqual(['Leg press 45°', 'Puxada alta pela frente', 'Rosca direta com barra']);
  });

  it('moves an exercise', async () => {
    const db = seededDb();
    const { result } = await renderEditor(db, saveTestRoutine(db));
    const names = () => result.current.draft.variations[0]?.exercises.map((e) => e.exerciseName);

    await act(async () => result.current.moveExercise(0, 2));

    expect(names()).toEqual([
      'Remada curvada com barra',
      'Puxada alta pela frente',
      'Leg press 45°',
      'Rosca direta com barra',
    ]);

    await act(async () => result.current.moveExercise(3, 0));
    expect(names()?.[0]).toBe('Rosca direta com barra');
  });

  it('ignores a move to or from a position that does not exist', async () => {
    const db = seededDb();
    const { result } = await renderEditor(db, saveTestRoutine(db));

    await act(async () => result.current.moveExercise(0, 9));
    await act(async () => result.current.moveExercise(-1, 0));

    expect(result.current.dirty).toBe(false);
  });

  it('marks the draft dirty only after a real change', async () => {
    const db = seededDb();
    const { result } = await renderEditor(db, saveTestRoutine(db));
    expect(result.current.dirty).toBe(false);

    await act(async () => result.current.setName('Ficha Z'));
    expect(result.current.dirty).toBe(true);
    await act(async () => result.current.setName('Ficha A'));
    expect(result.current.dirty).toBe(false);

    await act(async () => result.current.setRestSeconds(90));
    expect(result.current.dirty).toBe(true);
    await act(async () => result.current.setRestSeconds(60));
    expect(result.current.dirty).toBe(false);

    await act(async () => result.current.setStartDate('2026-12-01'));
    expect(result.current.dirty).toBe(true);
    await act(async () => result.current.setStartDate('2026-11-30'));
    expect(result.current.dirty).toBe(false);

    await act(async () => result.current.addSet(0, 'work'));
    expect(result.current.dirty).toBe(true);
    await act(async () => result.current.removeSet(0, 3));
    expect(result.current.dirty).toBe(false);
  });

  it('does not count a selection or a different weekday order as a change', async () => {
    const db = seededDb();
    const id = saveTestRoutine(db, { recurrence: { type: 'weekdays', weekdays: [1, 3, 5] } });
    const { result } = await renderEditor(db, id);

    await act(async () => result.current.setRecurrence({ type: 'weekdays', weekdays: [5, 1, 3] }));
    expect(result.current.dirty).toBe(false);

    await act(async () => result.current.setRecurrence({ type: 'rest_days', restDays: 2 }));
    expect(result.current.dirty).toBe(true);
  });

  describe('changing the kind of recurrence', () => {
    it('brings back the weekdays that were marked after going to rest days and back', async () => {
      const db = seededDb();
      const id = saveTestRoutine(db, { recurrence: { type: 'weekdays', weekdays: [1, 3, 5] } });
      const { result } = await renderEditor(db, id);

      await act(async () => result.current.changeRecurrenceType('rest_days'));
      expect(result.current.draft.recurrence).toEqual({ type: 'rest_days', restDays: 3 });

      await act(async () => result.current.changeRecurrenceType('weekdays'));
      expect(result.current.draft.recurrence).toEqual({ type: 'weekdays', weekdays: [1, 3, 5] });
      expect(result.current.dirty).toBe(false);
    });

    it('brings back the number of rest days after going to weekdays and back', async () => {
      const db = seededDb();
      const id = saveTestRoutine(db, { recurrence: { type: 'rest_days', restDays: 5 } });
      const { result } = await renderEditor(db, id);

      await act(async () => result.current.changeRecurrenceType('weekdays'));
      expect(result.current.draft.recurrence).toEqual({ type: 'weekdays', weekdays: [] });

      await act(async () => result.current.changeRecurrenceType('rest_days'));
      expect(result.current.draft.recurrence).toEqual({ type: 'rest_days', restDays: 5 });
      expect(result.current.dirty).toBe(false);
    });

    it('keeps what was changed on each side', async () => {
      const db = seededDb();
      const id = saveTestRoutine(db, { recurrence: { type: 'rest_days', restDays: 2 } });
      const { result } = await renderEditor(db, id);

      await act(async () => result.current.changeRecurrenceType('weekdays'));
      await act(async () => result.current.setRecurrence({ type: 'weekdays', weekdays: [2] }));
      await act(async () => result.current.changeRecurrenceType('rest_days'));
      expect(result.current.draft.recurrence).toEqual({ type: 'rest_days', restDays: 2 });

      await act(async () => result.current.changeRecurrenceType('weekdays'));
      expect(result.current.draft.recurrence).toEqual({ type: 'weekdays', weekdays: [2] });
    });

    it('ignores a change to the kind that is already on', async () => {
      const db = seededDb();
      const id = saveTestRoutine(db, { recurrence: { type: 'weekdays', weekdays: [1, 3] } });
      const { result } = await renderEditor(db, id);

      await act(async () => result.current.changeRecurrenceType('weekdays'));

      expect(result.current.draft.recurrence).toEqual({ type: 'weekdays', weekdays: [1, 3] });
      expect(result.current.dirty).toBe(false);
    });

    it('saves only the kind chosen at the end', async () => {
      const db = seededDb();
      const id = saveTestRoutine(db, { recurrence: { type: 'weekdays', weekdays: [1] } });
      const { result } = await renderEditor(db, id);
      await act(async () => result.current.changeRecurrenceType('rest_days'));
      await act(async () => result.current.setRecurrence({ type: 'rest_days', restDays: 4 }));

      await act(async () => {
        result.current.save();
      });

      expect(getRoutineDraft(db, id)?.draft.recurrence).toEqual({ type: 'rest_days', restDays: 4 });
    });

    it('forgets the other kind when it is asked for another routine', async () => {
      const db = seededDb();
      const first = saveTestRoutine(db, { recurrence: { type: 'weekdays', weekdays: [1] } });
      const second = saveTestRoutine(db, {
        name: 'Ficha B',
        recurrence: { type: 'rest_days', restDays: 4 },
      });
      const { result, rerender } = await renderHook(
        ({ id }: { id: string }) => useRoutineEditor(id),
        { wrapper: dbWrapper(db), initialProps: { id: first } },
      );
      await act(async () => result.current.changeRecurrenceType('rest_days'));

      await rerender({ id: second });
      await act(async () => result.current.changeRecurrenceType('weekdays'));

      expect(result.current.draft.recurrence).toEqual({ type: 'weekdays', weekdays: [] });
    });
  });

  it('saves a new routine, remembers its id and clears dirty', async () => {
    const db = seededDb();
    const { result } = await renderEditor(db);
    await act(async () => result.current.setName('Ficha Nova'));
    await act(async () => result.current.addExercises([exerciseId(db, 'Voador')]));
    expect(result.current.dirty).toBe(true);

    let saved: { id: string; version: number; changed: boolean } | undefined;
    await act(async () => {
      saved = result.current.save();
    });

    expect(saved).toEqual({ id: expect.any(String), version: 1, changed: true });
    expect(result.current.routineId).toBe(saved?.id);
    expect(result.current.isNew).toBe(false);
    expect(result.current.version).toBe(1);
    expect(result.current.dirty).toBe(false);
    expect(getRoutineDraft(db, saved?.id ?? '')?.draft.name).toBe('Ficha Nova');

    // Saving again edits the same routine instead of creating another one.
    await act(async () => result.current.setName('Ficha Nova 2'));
    await act(async () => {
      saved = result.current.save();
    });
    expect(saved).toEqual({ id: result.current.routineId, version: 2, changed: true });
  });

  it('reports that nothing changed when saving an untouched routine', async () => {
    const db = seededDb();
    const { result } = await renderEditor(db, saveTestRoutine(db));

    let saved: { changed: boolean; version: number } | undefined;
    await act(async () => {
      saved = result.current.save();
    });

    expect(saved).toMatchObject({ changed: false, version: 1 });
  });

  it('lets a validation error through and stays dirty', async () => {
    const { result } = await renderEditor(seededDb());
    await act(async () => result.current.setRestSeconds(30));

    expect(() => result.current.save()).toThrow(ValidationError);
    expect(result.current.routineId).toBeNull();
    expect(result.current.dirty).toBe(true);
  });

  it('keeps the draft when the id asked for becomes the id just saved', async () => {
    const db = seededDb();
    const wrapper = dbWrapper(db);
    const { result, rerender } = await renderHook(
      ({ id }: { id?: string }) => useRoutineEditor(id),
      { wrapper, initialProps: { id: 'new' } },
    );
    await act(async () => result.current.setName('Ficha Nova'));
    await act(async () => result.current.addExercises([exerciseId(db, 'Voador')]));
    await act(async () => {
      result.current.save();
    });
    await act(async () => result.current.setName('Ficha Nova 2'));

    await rerender({ id: result.current.routineId ?? '' });

    expect(result.current.draft.name).toBe('Ficha Nova 2');
    expect(result.current.dirty).toBe(true);
  });

  it('starts over when it is asked for another routine', async () => {
    const db = seededDb();
    const first = saveTestRoutine(db);
    const second = saveTestRoutine(db, { name: 'Ficha B' });
    const wrapper = dbWrapper(db);
    const { result, rerender } = await renderHook(
      ({ id }: { id: string }) => useRoutineEditor(id),
      { wrapper, initialProps: { id: first } },
    );
    await act(async () => result.current.setName('Ficha editada'));

    await rerender({ id: second });

    expect(result.current.routineId).toBe(second);
    expect(result.current.draft.name).toBe('Ficha B');
    expect(result.current.dirty).toBe(false);
  });

  describe('the variations switch', () => {
    it('opens with the variations hidden for a new routine and for a single unnamed variation', async () => {
      const db = seededDb();
      const fresh = await renderEditor(db);
      expect(fresh.result.current.variationsOn).toBe(false);

      const single = await renderEditor(
        db,
        saveTestRoutine(db, {
          name: 'Ficha C',
          variations: [{ exercises: [exerciseDraft(db, 'Voador')] }],
        }),
      );
      expect(single.result.current.variationsOn).toBe(false);
    });

    it('opens with the variations shown for several variations or a single custom-named one', async () => {
      const db = seededDb();
      const several = await renderEditor(db, saveTestRoutine(db));
      expect(several.result.current.variationsOn).toBe(true);

      const named = await renderEditor(
        db,
        saveTestRoutine(db, {
          name: 'Ficha C',
          variations: [{ name: 'Foco peito', exercises: [exerciseDraft(db, 'Voador')] }],
        }),
      );
      expect(named.result.current.variationsOn).toBe(true);
    });

    it('turns the variations on without touching the draft', async () => {
      const db = seededDb();
      const { result } = await renderEditor(db);
      const before = result.current.draft;

      await act(async () => result.current.turnVariationsOn());

      expect(result.current.variationsOn).toBe(true);
      expect(result.current.draft).toBe(before);
      expect(result.current.dirty).toBe(false);
    });

    it('turns them off dropping the custom name of the only variation', async () => {
      const db = seededDb();
      const id = saveTestRoutine(db, {
        name: 'Ficha C',
        variations: [{ name: 'Foco peito', exercises: [exerciseDraft(db, 'Voador')] }],
      });
      const { result } = await renderEditor(db, id);

      let turned = false;
      await act(async () => {
        turned = result.current.turnVariationsOff();
      });

      expect(turned).toBe(true);
      expect(result.current.variationsOn).toBe(false);
      expect(result.current.draft.variations[0]?.name ?? null).toBeNull();
      expect(result.current.dirty).toBe(true);

      await act(async () => result.current.turnVariationsOn());
      expect(result.current.variationsOn).toBe(true);
      expect(result.current.draft.variations[0]?.name).toBe('Foco peito');
      expect(result.current.dirty).toBe(false);
    });

    it('brings back a name typed before the switch was turned off', async () => {
      const db = seededDb();
      const { result } = await renderEditor(db);
      await act(async () => result.current.turnVariationsOn());
      await act(async () => result.current.setVariationName(0, 'Peito'));

      await act(async () => {
        result.current.turnVariationsOff();
      });
      expect(result.current.draft.variations[0]?.name ?? null).toBeNull();

      await act(async () => result.current.turnVariationsOn());
      expect(result.current.draft.variations[0]?.name).toBe('Peito');
    });

    it('forgets the name once the routine is saved with the switch off', async () => {
      const db = seededDb();
      const id = saveTestRoutine(db, {
        name: 'Ficha C',
        variations: [{ name: 'Foco peito', exercises: [exerciseDraft(db, 'Voador')] }],
      });
      const { result } = await renderEditor(db, id);
      await act(async () => {
        result.current.turnVariationsOff();
      });

      await act(async () => {
        result.current.save();
      });
      await act(async () => result.current.turnVariationsOn());

      expect(result.current.draft.variations[0]?.name ?? null).toBeNull();
      expect(getRoutineDraft(db, id)?.draft.variations[0]?.name ?? null).toBeNull();
    });

    it('keeps the name through a save made with the switch on', async () => {
      const db = seededDb();
      const id = saveTestRoutine(db, {
        name: 'Ficha C',
        variations: [{ name: 'Foco peito', exercises: [exerciseDraft(db, 'Voador')] }],
      });
      const { result } = await renderEditor(db, id);
      await act(async () => {
        result.current.turnVariationsOff();
      });
      await act(async () => result.current.turnVariationsOn());
      await act(async () => result.current.setName('Ficha C2'));

      await act(async () => {
        result.current.save();
      });
      await act(async () => {
        result.current.turnVariationsOff();
      });
      await act(async () => result.current.turnVariationsOn());

      expect(result.current.draft.variations[0]?.name).toBe('Foco peito');
    });

    it('does not carry the name to another routine when it is asked for one', async () => {
      const db = seededDb();
      const first = saveTestRoutine(db, {
        name: 'Ficha C',
        variations: [{ name: 'Foco peito', exercises: [exerciseDraft(db, 'Voador')] }],
      });
      const second = saveTestRoutine(db, {
        name: 'Ficha D',
        variations: [{ exercises: [exerciseDraft(db, 'Voador')] }],
      });
      const { result, rerender } = await renderHook(
        ({ id }: { id: string }) => useRoutineEditor(id),
        { wrapper: dbWrapper(db), initialProps: { id: first } },
      );
      await act(async () => {
        result.current.turnVariationsOff();
      });

      await rerender({ id: second });
      await act(async () => result.current.turnVariationsOn());
      expect(result.current.draft.variations[0]?.name ?? null).toBeNull();

      await rerender({ id: first });
      expect(result.current.draft.variations[0]?.name).toBe('Foco peito');
      await act(async () => {
        result.current.turnVariationsOff();
      });
      await rerender({ id: second });
      await rerender({ id: first });
      await act(async () => result.current.turnVariationsOn());
      expect(result.current.draft.variations[0]?.name).toBe('Foco peito');
    });

    it('turns off a variation without a name leaving the routine clean', async () => {
      const db = seededDb();
      const { result } = await renderEditor(db);
      await act(async () => result.current.turnVariationsOn());

      await act(async () => {
        result.current.turnVariationsOff();
      });

      expect(result.current.variationsOn).toBe(false);
      expect(result.current.dirty).toBe(false);
    });

    it('refuses to turn them off with more than one variation', async () => {
      const db = seededDb();
      const { result } = await renderEditor(db, saveTestRoutine(db));
      const before = result.current.draft;

      let turned = true;
      await act(async () => {
        turned = result.current.turnVariationsOff();
      });

      expect(turned).toBe(false);
      expect(result.current.variationsOn).toBe(true);
      expect(result.current.draft).toBe(before);
    });
  });
});

describe('useRoutineEditor and the places lists', () => {
  function threeVariations(db: Db): string {
    return saveRoutine(db, {
      draft: routineDraft(db, {
        variations: [
          { exercises: [exerciseDraft(db, 'Leg press 45°')] },
          { exercises: [exerciseDraft(db, 'Agachamento livre')] },
          { exercises: [exerciseDraft(db, 'Remada curvada com barra')] },
        ],
      }),
    }).id;
  }

  it('saves the origin of each variation, so a removed one takes its place lists along', async () => {
    const db = seededDb();
    const routineId = threeVariations(db);
    const place = createPlace(db, 'Smart Fit Centro').id;
    savePlaceVariation(db, {
      routineId,
      placeId: place,
      variationIndex: 1,
      exercises: [exerciseDraft(db, 'Rosca direta com barra')],
    });
    const { result } = await renderEditor(db, routineId);
    await act(async () => result.current.removeVariation(0));
    await act(async () => {
      result.current.save();
    });
    expect(getRoutineDraftAt(db, routineId, place)?.own).toEqual([true, false]);
    // Saved, the origins are back to where each variation now is.
    await act(async () => result.current.removeVariation(1));
    await act(async () => {
      result.current.save();
    });
    expect(getRoutineDraftAt(db, routineId, place)?.own).toEqual([true]);
  });

  it('gives a duplicated variation no place list', async () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    const place = createPlace(db, 'Smart Fit Centro').id;
    savePlaceVariation(db, {
      routineId,
      placeId: place,
      variationIndex: 1,
      exercises: [exerciseDraft(db, 'Rosca direta com barra')],
    });
    const { result } = await renderEditor(db, routineId);
    await act(async () => result.current.duplicateVariation());
    await act(async () => {
      result.current.save();
    });
    expect(getRoutineDraftAt(db, routineId, place)?.own).toEqual([false, false, true]);
  });
});
