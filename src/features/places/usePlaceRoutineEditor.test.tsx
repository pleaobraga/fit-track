import { act, renderHook } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import { DbProvider } from '@/db/DbProvider';
import { setExerciseLoadType } from '@/db/repositories/exercises';
import { getRoutineDraftAt, savePlaceVariation } from '@/db/repositories/placeRoutines';
import { createPlace } from '@/db/repositories/places';
import { getRoutineDraft } from '@/db/repositories/routines';
import { ValidationError, type Db } from '@/db/types';
import { exerciseDraft, exerciseId, saveTestRoutine, seededDb } from '@/testing/routineFixtures';

import { usePlaceRoutineEditor } from './usePlaceRoutineEditor';

function setup() {
  const db = seededDb();
  const routineId = saveTestRoutine(db);
  const placeId = createPlace(db, 'Bluefit Savassi').id;
  return { db, routineId, placeId };
}

function renderEditor(db: Db, routineId: string, placeId: string, variationIndex = 0) {
  const wrapper = ({ children }: { children: ReactNode }) => (
    <DbProvider db={db}>{children}</DbProvider>
  );
  return renderHook(() => usePlaceRoutineEditor(routineId, placeId, variationIndex), { wrapper });
}

const names = (list: { exerciseName: string }[]) => list.map((exercise) => exercise.exerciseName);

describe('usePlaceRoutineEditor', () => {
  it("opens on the routine's list for a place that follows it, and on the place's own when it has one", async () => {
    const { db, routineId, placeId } = setup();
    const { result } = await renderEditor(db, routineId, placeId);
    expect(result.current.notFound).toBe(false);
    expect(result.current.placeName).toBe('Bluefit Savassi');
    expect(result.current.variationIndex).toBe(0);
    expect(result.current.draft?.name).toBe('Ficha A');
    expect(names(result.current.exercises)).toEqual([
      'Leg press 45°',
      'Remada curvada com barra',
      'Puxada alta pela frente',
      'Rosca direta com barra',
    ]);
    expect(result.current.dirty).toBe(false);

    savePlaceVariation(db, {
      routineId,
      placeId,
      variationIndex: 0,
      exercises: [exerciseDraft(db, 'Agachamento livre')],
    });
    const own = await renderEditor(db, routineId, placeId);
    expect(names(own.result.current.exercises)).toEqual(['Agachamento livre']);
  });

  it('changes the list and the sets without writing, and knows it is dirty', async () => {
    const { db, routineId, placeId } = setup();
    const { result } = await renderEditor(db, routineId, placeId);

    await act(async () => result.current.removeExercise(3));
    await act(async () => result.current.moveExercise(0, 1));
    await act(async () => result.current.addSet(0, 'work'));
    await act(async () => result.current.updateSet(0, 0, { loadGrams: 40_000 }));
    await act(async () => result.current.removeSet(0, 1));

    expect(names(result.current.exercises)).toEqual([
      'Remada curvada com barra',
      'Leg press 45°',
      'Puxada alta pela frente',
    ]);
    expect(result.current.exercises[0]?.sets).toHaveLength(3);
    expect(result.current.exercises[0]?.sets[0]?.loadGrams).toBe(40_000);
    expect(result.current.dirty).toBe(true);
    expect(getRoutineDraftAt(db, routineId, placeId)?.own).toEqual([false, false]);
  });

  it('saves the list for the place only, and is clean after saving', async () => {
    const { db, routineId, placeId } = setup();
    const routine = getRoutineDraft(db, routineId);
    const { result } = await renderEditor(db, routineId, placeId);
    await act(async () => result.current.removeExercise(0));

    let saved: { own: boolean } | undefined;
    await act(async () => {
      saved = result.current.save();
    });

    expect(saved).toEqual({ own: true });
    expect(result.current.dirty).toBe(false);
    const atPlace = getRoutineDraftAt(db, routineId, placeId);
    expect(atPlace?.own).toEqual([true, false]);
    expect(names(atPlace?.draft.variations[0]?.exercises ?? [])).toEqual([
      'Remada curvada com barra',
      'Puxada alta pela frente',
      'Rosca direta com barra',
    ]);
    expect(getRoutineDraft(db, routineId)).toEqual(routine);
  });

  it('adds an exercise with the measure and the load type of its registration', async () => {
    const { db, routineId, placeId } = setup();
    const voador = exerciseId(db, 'Voador');
    setExerciseLoadType(db, voador, 'per_side');
    const { result } = await renderEditor(db, routineId, placeId);

    await act(async () => result.current.addExercises([voador]));

    const added = result.current.exercises.at(-1);
    expect(added?.exerciseName).toBe('Voador');
    expect(added?.loadType).toBe('per_side');
    expect(added?.measure).toBe('reps');
    expect(result.current.dirty).toBe(true);
  });

  it('follows the load type and the measure changed from the exercise screen', async () => {
    const { db, routineId, placeId } = setup();
    const { result } = await renderEditor(db, routineId, placeId);
    const press = exerciseId(db, 'Leg press 45°');

    await act(async () => result.current.setLoadType(press, 'per_side'));
    await act(async () => result.current.setMeasure(press, 'time'));

    expect(result.current.exercises[0]?.loadType).toBe('per_side');
    expect(result.current.exercises[0]?.measure).toBe('time');
  });

  it('lets a ValidationError reach the caller for an empty list', async () => {
    const { db, routineId, placeId } = setup();
    const { result } = await renderEditor(db, routineId, placeId);
    for (let index = 3; index >= 0; index -= 1) {
      await act(async () => result.current.removeExercise(index));
    }
    expect(() => result.current.save()).toThrow(ValidationError);
    expect(getRoutineDraftAt(db, routineId, placeId)?.own).toEqual([false, false]);
  });

  it('is not found for an unknown routine, place or variation', async () => {
    const { db, routineId, placeId } = setup();
    expect((await renderEditor(db, 'missing', placeId)).result.current.notFound).toBe(true);
    expect((await renderEditor(db, routineId, 'missing')).result.current.notFound).toBe(true);
    expect((await renderEditor(db, routineId, placeId, 5)).result.current.notFound).toBe(true);
    expect((await renderEditor(db, routineId, placeId, 1)).result.current.notFound).toBe(false);
  });
});
