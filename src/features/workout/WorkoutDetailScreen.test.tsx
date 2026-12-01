import { fireEvent, screen, within } from '@testing-library/react-native';

import { finishWorkout } from '@/db/repositories/workoutLifecycle';
import {
  completeSet,
  getWorkout,
  setCurrentPosition,
  setExerciseSkipped,
} from '@/db/repositories/workouts';
import type { Db } from '@/db/types';
import { renderWithProviders } from '@/testing/renderWithProviders';
import { seededDb } from '@/testing/routineFixtures';
import { startTestWorkout } from '@/testing/workoutFixtures';

import WorkoutScreen from './WorkoutScreen';

const mockPush = jest.fn();
const mockBack = jest.fn();
const mockDismissTo = jest.fn();
let mockParams: { id?: string } = {};
jest.mock('expo-router', () => {
  const { useEffect } = jest.requireActual<typeof import('react')>('react');
  return {
    useRouter: () => ({
      push: mockPush,
      back: mockBack,
      dismissAll: jest.fn(),
      dismissTo: mockDismissTo,
    }),
    useLocalSearchParams: () => mockParams,
    useFocusEffect: (effect: () => void) => useEffect(effect, [effect]),
  };
});

beforeEach(() => {
  mockPush.mockReset();
  mockBack.mockReset();
  mockDismissTo.mockReset();
  mockParams = {};
});

const MINUTE = 60_000;
/** Friday 27/11/2026, 18:05. */
const STARTED_AT = new Date(2026, 10, 27, 18, 5).getTime();

/** "Ficha A1" (four exercises, three sets each) with its first set done at 18:41, then ended. */
function incompleteWorkout(db: Db): string {
  const id = startTestWorkout(db, { now: STARTED_AT });
  const [first] = getWorkout(db, id)?.exercises[0]?.sets ?? [];
  completeSet(
    db,
    first?.id ?? '',
    { kind: 'warmup', loadGrams: 40_000, reps: 10 },
    STARTED_AT + 36 * MINUTE,
  );
  finishWorkout(db, id);
  return id;
}

/** "Ficha A2" (one exercise) with every set done, the last one at 18:39, then ended. */
function completedWorkout(db: Db): string {
  const id = startTestWorkout(db, { variationIndex: 1, now: STARTED_AT });
  getWorkout(db, id)?.exercises[0]?.sets.forEach((set, index) => {
    completeSet(
      db,
      set.id,
      { kind: set.kind, loadGrams: 60_000, reps: 8 },
      STARTED_AT + (10 + index * 12) * MINUTE,
    );
  });
  finishWorkout(db, id);
  return id;
}

async function renderDetail(prepare: (db: Db) => string) {
  const db = seededDb();
  const id = prepare(db);
  mockParams = { id };
  await renderWithProviders(<WorkoutScreen />, { db });
  return { db, id };
}

const press = (name: string) => fireEvent.press(screen.getByRole('button', { name }));
/** The names among `names` that are buttons of the screen, in the order they are drawn. */
const buttonsAmong = (names: string[]) => {
  const buttons = screen.getAllByRole('button');
  return buttons.flatMap((button) => names.filter((name) => within(button).queryByText(name)));
};

describe('WorkoutDetailScreen', () => {
  it('shows an incomplete workout with its day, times, exercises and the three ways out', async () => {
    await renderDetail(incompleteWorkout);

    expect(screen.getByText('Treino não concluído')).toBeOnTheScreen();
    expect(screen.getByText('Ficha A1')).toBeOnTheScreen();
    expect(screen.getByText('Dia')).toBeOnTheScreen();
    expect(screen.getByText('sexta, 27/11')).toBeOnTheScreen();
    expect(screen.getByText('Horário')).toBeOnTheScreen();
    expect(screen.getByText('18:05 a 18:41')).toBeOnTheScreen();
    expect(screen.queryByText('Duração')).not.toBeOnTheScreen();
    for (const name of [
      'Leg press 45°',
      'Remada curvada com barra',
      'Puxada alta pela frente',
      'Rosca direta com barra',
    ]) {
      expect(screen.getByTestId(`workout-exercise-${name}`)).toBeOnTheScreen();
    }
    // What was done is under the first exercise; what was left is still there to see.
    const first = within(screen.getByTestId('workout-exercise-Leg press 45°'));
    expect(first.getByText('40', { includeHiddenElements: true })).toBeOnTheScreen();

    const ways = ['Continuar treino', 'Marcar como concluído', 'Excluir treino'];
    expect(buttonsAmong(ways)).toEqual(ways);
    expect(screen.queryByLabelText('Pausar treino')).not.toBeOnTheScreen();
  });

  it('shows no "N séries" line under the exercises, and no scroll indicator', async () => {
    await renderDetail(incompleteWorkout);

    expect(screen.queryByText(/séries:/)).not.toBeOnTheScreen();
    expect(screen.getByTestId('workout-detail-scroll').props.showsVerticalScrollIndicator).toBe(
      false,
    );
  });

  it('shows a completed workout with its duration and only "Excluir treino"', async () => {
    const { db, id } = await renderDetail(completedWorkout);
    const estimate = Math.round((getWorkout(db, id)?.estimatedSeconds ?? 0) / 60);

    expect(screen.getByText('Treino concluído')).toBeOnTheScreen();
    expect(screen.getByText('Ficha A2')).toBeOnTheScreen();
    expect(screen.getByText('sexta, 27/11')).toBeOnTheScreen();
    expect(screen.getByText('18:05 a 18:39')).toBeOnTheScreen();
    expect(screen.getByText('Duração')).toBeOnTheScreen();
    expect(screen.getByText(`34 min de ${estimate}`)).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Excluir treino' })).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Continuar treino' })).not.toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Marcar como concluído' })).not.toBeOnTheScreen();
  });

  it('continues an incomplete workout: the route turns into the summary', async () => {
    const { db, id } = await renderDetail((database) => {
      const workoutId = incompleteWorkout(database);
      setCurrentPosition(database, workoutId, 1);
      return workoutId;
    });

    await press('Continuar treino');

    expect(getWorkout(db, id)?.status).toBe('in_progress');
    expect(screen.getByText('Resumo do treino')).toBeOnTheScreen();
    expect(screen.queryByText('Treino não concluído')).not.toBeOnTheScreen();
    expect(mockPush).toHaveBeenCalledTimes(1);
    expect(mockPush).toHaveBeenCalledWith(`/workout/${id}/exercise/1`);
    expect(mockDismissTo).not.toHaveBeenCalled();
  });

  it('opens the first exercise left to do when the one it stopped on was skipped', async () => {
    const { id } = await renderDetail((database) => {
      const workoutId = incompleteWorkout(database);
      const exercises = getWorkout(database, workoutId)?.exercises ?? [];
      setExerciseSkipped(database, exercises[0]?.id ?? '', true);
      return workoutId;
    });

    await press('Continuar treino');

    expect(mockPush).toHaveBeenCalledWith(`/workout/${id}/exercise/1`);
  });

  it('hides "Continuar treino" while another workout is in progress', async () => {
    await renderDetail((db) => {
      const id = incompleteWorkout(db);
      startTestWorkout(db, { variationIndex: 1 });
      return id;
    });

    expect(screen.getByText('Treino não concluído')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Continuar treino' })).not.toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Marcar como concluído' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Excluir treino' })).toBeOnTheScreen();
  });

  it('marks the workout as completed and says so', async () => {
    const { db, id } = await renderDetail(incompleteWorkout);

    await press('Marcar como concluído');

    expect(getWorkout(db, id)?.status).toBe('completed');
    expect(screen.getByText('Treino marcado como concluído')).toBeOnTheScreen();
    expect(mockBack).toHaveBeenCalledTimes(1);
  });

  it('deletes the workout only after the confirmation', async () => {
    const { db, id } = await renderDetail(incompleteWorkout);

    await press('Excluir treino');

    expect(screen.getByText('Excluir treino?')).toBeOnTheScreen();
    expect(
      screen.getByText('O treino será apagado como se não tivesse acontecido. Isso não tem volta.'),
    ).toBeOnTheScreen();
    expect(getWorkout(db, id)).not.toBeNull();

    await fireEvent.press(screen.getByText('Cancelar'));
    expect(getWorkout(db, id)).not.toBeNull();
    expect(mockBack).not.toHaveBeenCalled();

    await press('Excluir treino');
    await press('Excluir');

    expect(getWorkout(db, id)).toBeNull();
    expect(screen.getByText('Treino excluído')).toBeOnTheScreen();
    expect(mockBack).toHaveBeenCalledTimes(1);
    expect(mockDismissTo).not.toHaveBeenCalled();
  });

  it('opens an exercise to correct its sets, but not a skipped one', async () => {
    const { id } = await renderDetail((db) => {
      const workoutId = incompleteWorkout(db);
      const exercises = getWorkout(db, workoutId)?.exercises ?? [];
      setExerciseSkipped(db, exercises[2]?.id ?? '', true);
      return workoutId;
    });

    await fireEvent.press(screen.getByTestId('workout-exercise-Remada curvada com barra'));
    expect(mockPush).toHaveBeenCalledWith(`/workout/${id}/exercise/1`);

    mockPush.mockReset();
    await fireEvent.press(screen.getByTestId('workout-exercise-Puxada alta pela frente'));
    expect(mockPush).not.toHaveBeenCalled();
    expect(screen.queryByText('toque para desfazer')).not.toBeOnTheScreen();
  });
});
