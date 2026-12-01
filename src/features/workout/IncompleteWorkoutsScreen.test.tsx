import { act, fireEvent, screen } from '@testing-library/react-native';

import { deleteWorkout, finishWorkout } from '@/db/repositories/workoutLifecycle';
import { completeSet, getWorkout } from '@/db/repositories/workouts';
import type { Db } from '@/db/types';
import { renderWithProviders } from '@/testing/renderWithProviders';
import { saveTestRoutine, seededDb } from '@/testing/routineFixtures';
import { startTestWorkout } from '@/testing/workoutFixtures';

import IncompleteWorkoutsScreen from './IncompleteWorkoutsScreen';
import { notifyWorkoutsChanged } from './useWorkout';

const mockPush = jest.fn();
const mockBack = jest.fn();
jest.mock('expo-router', () => {
  const { useEffect } = jest.requireActual<typeof import('react')>('react');
  return {
    useRouter: () => ({ push: mockPush, back: mockBack }),
    useFocusEffect: (effect: () => void) => useEffect(effect, [effect]),
  };
});

beforeEach(() => {
  mockPush.mockReset();
  mockBack.mockReset();
});

const minute = 60_000;

/** A workout of the routine started at `startedAt` with its first set done 36 minutes later, ended. */
function incompleteWorkout(db: Db, routineId: string, variationIndex: number, startedAt: Date) {
  const at = startedAt.getTime();
  const id = startTestWorkout(db, { routineId, variationIndex, now: at });
  const [set] = (getWorkout(db, id)?.exercises ?? []).flatMap((item) => item.sets);
  if (!set) throw new Error('No set');
  completeSet(db, set.id, { kind: set.kind, loadGrams: 50_000, reps: 10 }, at + 36 * minute);
  finishWorkout(db, id);
  return id;
}

describe('IncompleteWorkoutsScreen', () => {
  it('lists the incomplete workouts with day and times, and opens the one pressed', async () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    const older = incompleteWorkout(db, routineId, 1, new Date(2026, 10, 25, 19, 2));
    const newer = incompleteWorkout(db, routineId, 0, new Date(2026, 10, 27, 18, 5));
    await renderWithProviders(<IncompleteWorkoutsScreen />, { db });

    expect(screen.getByText('Treinos não concluídos')).toBeOnTheScreen();
    expect(screen.getByText('Ficha A1')).toBeOnTheScreen();
    expect(screen.getByText('sexta, 27/11, 18:05 a 18:41')).toBeOnTheScreen();
    expect(screen.getByText('Ficha A2')).toBeOnTheScreen();
    expect(screen.getByText('quarta, 25/11, 19:02 a 19:38')).toBeOnTheScreen();
    // Newest first.
    const rows = screen.getAllByTestId(/^incomplete-row-/);
    expect(rows.map((row) => row.props.testID)).toEqual([
      `incomplete-row-${newer}`,
      `incomplete-row-${older}`,
    ]);

    await fireEvent.press(screen.getByTestId(`incomplete-row-${older}`));

    expect(mockPush).toHaveBeenCalledWith(`/workout/${older}`);
  });

  it('goes back from the bar', async () => {
    const db = seededDb();
    incompleteWorkout(db, saveTestRoutine(db), 0, new Date(2026, 10, 27, 18, 5));
    await renderWithProviders(<IncompleteWorkoutsScreen />, { db });

    await fireEvent.press(screen.getByRole('button', { name: 'Voltar' }));

    expect(mockBack).toHaveBeenCalledTimes(1);
  });

  it('goes back by itself when the list becomes empty', async () => {
    const db = seededDb();
    const id = incompleteWorkout(db, saveTestRoutine(db), 0, new Date(2026, 10, 27, 18, 5));
    await renderWithProviders(<IncompleteWorkoutsScreen />, { db });
    expect(mockBack).not.toHaveBeenCalled();

    deleteWorkout(db, id);
    await act(async () => notifyWorkoutsChanged());

    expect(mockBack).toHaveBeenCalledTimes(1);
  });
});
