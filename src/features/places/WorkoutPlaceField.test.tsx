import { fireEvent, screen } from '@testing-library/react-native';

import * as placesRepository from '@/db/repositories/places';
import { createPlace } from '@/db/repositories/places';
import { getWorkout } from '@/db/repositories/workouts';
import { listErrors } from '@/errors/errorLog';
import { useReloadOnWorkoutsChanged, useWorkout } from '@/features/workout/useWorkout';
import { renderWithProviders } from '@/testing/renderWithProviders';
import { seededDb } from '@/testing/routineFixtures';
import { expectWarning } from '@/testing/toastAssertions';
import { startTestWorkout } from '@/testing/workoutFixtures';

import { WorkoutPlaceField } from './WorkoutPlaceField';
import { measureLines } from '@/testing/cutText';

jest.mock('expo-router', () => {
  const { useEffect } = jest.requireActual<typeof import('react')>('react');
  return { useFocusEffect: (effect: () => void) => useEffect(effect, [effect]) };
});

const SCREEN = 'Teste';

/** The field with the workout read again whenever the field says it changed, as the screens do. */
function Harness({ workoutId }: { workoutId: string }) {
  const { workout } = useWorkout(workoutId);
  return workout === null ? null : <WorkoutPlaceField workout={workout} screen={SCREEN} />;
}

const mockReloaded = jest.fn();

/** Stands for Hoje and the calendar: whatever reads workouts and reloads on the notice. */
function OtherScreen() {
  useReloadOnWorkoutsChanged(mockReloaded);
  return null;
}

beforeEach(() => mockReloaded.mockClear());

async function renderField(placeName: string | null = null) {
  const db = seededDb();
  const place = placeName === null ? null : createPlace(db, placeName);
  const workoutId = startTestWorkout(db, { placeId: place?.id });
  await renderWithProviders(
    <>
      <Harness workoutId={workoutId} />
      <OtherScreen />
    </>,
    { db },
  );
  return { db, workoutId, place };
}

const openSheet = () => fireEvent.press(screen.getByRole('button', { name: /^Local/ }));

describe('WorkoutPlaceField', () => {
  it('shows the place of the workout, and "Sem local" for one without', async () => {
    await renderField('Smart Fit Centro');
    expect(screen.getByRole('button', { name: 'Local: Smart Fit Centro' })).toBeOnTheScreen();
    expect(screen.getByText('Smart Fit Centro')).toBeOnTheScreen();
    expect(screen.queryByText('Local do treino')).not.toBeOnTheScreen();
  });

  it('keeps a 40-character name on one line, cut with an ellipsis', async () => {
    const name = 'Academia do Bairro Alto da Boa Vista Sul';
    expect(name).toHaveLength(40);
    await renderField(name);

    expect(screen.getByText(name).props.numberOfLines).toBe(1);
  });

  it('says "Sem local" for a workout without a place', async () => {
    await renderField();
    expect(screen.queryByText('Local')).not.toBeOnTheScreen();
    expect(screen.getByText('Sem local')).toBeOnTheScreen();
  });

  it('opens the sheet of the places when pressed', async () => {
    await renderField('Smart Fit Centro');
    await openSheet();
    expect(screen.getByText('Local do treino')).toBeOnTheScreen();
    expect(screen.getByRole('radio', { name: 'Smart Fit Centro' })).toBeChecked();
  });

  it('ignores a press while the screen says it is guarded, and opens once it is not', async () => {
    const db = seededDb();
    const workoutId = startTestWorkout(db);
    let guarded = true;
    function Guarded() {
      const { workout } = useWorkout(workoutId);
      return workout === null ? null : (
        <WorkoutPlaceField workout={workout} screen={SCREEN} guarded={() => guarded} />
      );
    }
    await renderWithProviders(<Guarded />, { db });

    await openSheet();
    expect(screen.queryByText('Local do treino')).not.toBeOnTheScreen();

    guarded = false;
    await openSheet();
    expect(screen.getByText('Local do treino')).toBeOnTheScreen();
  });

  it('saves the place picked at once, with "Local salvo"', async () => {
    const { db, workoutId } = await renderField();
    const bluefit = createPlace(db, 'Bluefit Savassi');
    await openSheet();
    await fireEvent.press(screen.getByRole('radio', { name: 'Bluefit Savassi' }));

    expect(getWorkout(db, workoutId)?.placeId).toBe(bluefit.id);
    expect(screen.getByText('Local salvo')).toBeOnTheScreen();
    expect(screen.queryByText('Local do treino')).not.toBeOnTheScreen();
    // The field read the workout again.
    expect(screen.getByText('Bluefit Savassi')).toBeOnTheScreen();
    expect(screen.queryByText('Sem local')).not.toBeOnTheScreen();
  });

  it('tells the other screens that read workouts (Hoje, the calendar) once the place is saved', async () => {
    const { db } = await renderField();
    createPlace(db, 'Bluefit Savassi');
    await openSheet();
    expect(mockReloaded).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByRole('radio', { name: 'Bluefit Savassi' }));

    expect(mockReloaded).toHaveBeenCalledTimes(1);
  });

  it('tells nobody when nothing was saved: the same place, a cancelled sheet', async () => {
    const { db } = await renderField('Smart Fit Centro');
    createPlace(db, 'Bluefit Savassi');
    await openSheet();
    await fireEvent.press(screen.getByRole('radio', { name: 'Smart Fit Centro' }));
    await openSheet();
    await fireEvent.press(screen.getByRole('button', { name: 'Cancelar' }));

    expect(mockReloaded).not.toHaveBeenCalled();
  });

  it('tells nobody when the save fails', async () => {
    const consoleError = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    const { db } = await renderField();
    createPlace(db, 'Bluefit Savassi');
    const failing = jest.spyOn(placesRepository, 'setWorkoutPlace').mockImplementation(() => {
      throw new Error('disk');
    });
    try {
      await openSheet();
      await fireEvent.press(screen.getByRole('radio', { name: 'Bluefit Savassi' }));
    } finally {
      failing.mockRestore();
    }

    expect(mockReloaded).not.toHaveBeenCalled();
    consoleError.mockRestore();
  });

  it('takes the workout out of its place with "Sem local"', async () => {
    const { db, workoutId } = await renderField('Smart Fit Centro');
    await openSheet();
    await fireEvent.press(screen.getByRole('radio', { name: 'Sem local' }));

    expect(getWorkout(db, workoutId)?.placeId).toBeNull();
    expect(screen.getByText('Local salvo')).toBeOnTheScreen();
    expect(screen.getByText('Sem local')).toBeOnTheScreen();
  });

  it('saves nothing when the same place is picked', async () => {
    const { db, workoutId, place } = await renderField('Smart Fit Centro');
    const before = getWorkout(db, workoutId);
    const saving = jest.spyOn(placesRepository, 'setWorkoutPlace');
    await openSheet();
    await fireEvent.press(screen.getByRole('radio', { name: 'Smart Fit Centro' }));

    expect(saving).not.toHaveBeenCalled();
    saving.mockRestore();
    expect(getWorkout(db, workoutId)).toEqual(before);
    expect(getWorkout(db, workoutId)?.placeId).toBe(place?.id);
    expect(screen.queryByText('Local salvo')).not.toBeOnTheScreen();
  });

  it('saves nothing when "Sem local" is picked for a workout without a place', async () => {
    const { db } = await renderField();
    const saving = jest.spyOn(placesRepository, 'setWorkoutPlace');
    await openSheet();
    await fireEvent.press(screen.getByRole('radio', { name: 'Sem local' }));

    expect(saving).not.toHaveBeenCalled();
    saving.mockRestore();
    expect(listErrors(db)).toHaveLength(0);
    expect(screen.queryByText('Local salvo')).not.toBeOnTheScreen();
  });

  it('saves nothing when the sheet is cancelled', async () => {
    const { db, workoutId, place } = await renderField('Smart Fit Centro');
    createPlace(db, 'Bluefit Savassi');
    await openSheet();
    await fireEvent.press(screen.getByRole('button', { name: 'Cancelar' }));

    expect(getWorkout(db, workoutId)?.placeId).toBe(place?.id);
    expect(screen.queryByText('Local salvo')).not.toBeOnTheScreen();
    expect(screen.queryByText('Local do treino')).not.toBeOnTheScreen();
  });

  it('creates a place from the sheet and puts the workout there', async () => {
    const { db, workoutId } = await renderField('Smart Fit Centro');
    await openSheet();
    await fireEvent.press(screen.getByRole('button', { name: 'Novo local' }));
    await fireEvent.changeText(screen.getByLabelText('Nome do local'), 'Bluefit Savassi');
    await fireEvent.press(screen.getByRole('button', { name: 'Salvar' }));

    const created = placesRepository.listPlaces(db).find((p) => p.name === 'Bluefit Savassi');
    expect(created).toBeDefined();
    expect(getWorkout(db, workoutId)?.placeId).toBe(created?.id);
    expect(screen.getByText('Local salvo')).toBeOnTheScreen();
    expect(screen.getByText('Bluefit Savassi')).toBeOnTheScreen();
  });

  it('reports a save that fails and keeps the place', async () => {
    const consoleError = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    const { db, workoutId, place } = await renderField('Smart Fit Centro');
    createPlace(db, 'Bluefit Savassi');
    const failing = jest.spyOn(placesRepository, 'setWorkoutPlace').mockImplementation(() => {
      throw new Error('disk');
    });

    try {
      await openSheet();
      await fireEvent.press(screen.getByRole('radio', { name: 'Bluefit Savassi' }));
    } finally {
      failing.mockRestore();
    }

    expect(getWorkout(db, workoutId)?.placeId).toBe(place?.id);
    expect(screen.queryByText('Local salvo')).not.toBeOnTheScreen();
    expect(screen.getByText('Smart Fit Centro')).toBeOnTheScreen();
    expect(listErrors(db)[0]).toMatchObject({
      message: 'disk',
      screen: SCREEN,
      action: 'salvar local',
    });
    consoleError.mockRestore();
  });

  it('warns with its own message when the place was deleted meanwhile', async () => {
    const { db, workoutId } = await renderField();
    const gone = createPlace(db, 'Bluefit Savassi');
    await openSheet();
    // The sheet lists the places when it opens; the place goes away before it is picked.
    placesRepository.deletePlace(db, gone.id);
    await fireEvent.press(screen.getByRole('radio', { name: 'Bluefit Savassi' }));

    expectWarning('Este local não está disponível.');
    expect(getWorkout(db, workoutId)?.placeId).toBeNull();
    expect(listErrors(db)).toHaveLength(0);
  });

  it('opens the whole name of a place on a long press when it is cut (mockup 223)', async () => {
    await renderField('Smart Fit Centro');
    await measureLines(`workout-place-name-measure`, 2);
    await fireEvent(screen.getByRole('button', { name: 'Local: Smart Fit Centro' }), 'longPress');
    expect(screen.getByText('LOCAL')).toBeOnTheScreen();
  });

  it('does nothing on a long press when the name of a place is whole (mockup 223)', async () => {
    await renderField('Smart Fit Centro');
    await measureLines(`workout-place-name-measure`, 1);
    await fireEvent(screen.getByRole('button', { name: 'Local: Smart Fit Centro' }), 'longPress');
    expect(screen.queryByText('LOCAL')).not.toBeOnTheScreen();
  });
});
