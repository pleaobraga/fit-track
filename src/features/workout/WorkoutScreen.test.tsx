import { act, screen } from '@testing-library/react-native';

import { finishWorkout } from '@/db/repositories/workoutLifecycle';
import { completeSet, getWorkout } from '@/db/repositories/workouts';
import { renderWithProviders } from '@/testing/renderWithProviders';
import { seededDb } from '@/testing/routineFixtures';
import { startTestWorkout } from '@/testing/workoutFixtures';

import { notifyWorkoutsChanged } from './useWorkout';
import WorkoutScreen from './WorkoutScreen';

const mockDismissTo = jest.fn();
let mockParams: { id?: string } = {};
jest.mock('expo-router', () => {
  const { useEffect } = jest.requireActual<typeof import('react')>('react');
  return {
    useRouter: () => ({ push: jest.fn(), dismissAll: jest.fn(), dismissTo: mockDismissTo }),
    useLocalSearchParams: () => mockParams,
    useFocusEffect: (effect: () => void) => useEffect(effect, [effect]),
  };
});

beforeEach(() => {
  mockDismissTo.mockReset();
  mockParams = {};
});

describe('WorkoutScreen', () => {
  it('shows the summary of a workout in progress', async () => {
    const db = seededDb();
    mockParams = { id: startTestWorkout(db) };

    await renderWithProviders(<WorkoutScreen />, { db });

    expect(screen.getByText('Ficha A')).toBeOnTheScreen();
    expect(screen.getByText('A1')).toBeOnTheScreen();
    expect(mockDismissTo).not.toHaveBeenCalled();
  });

  it('goes back to Today for a workout that does not exist', async () => {
    mockParams = { id: 'missing' };

    await renderWithProviders(<WorkoutScreen />, { db: seededDb() });

    expect(screen.queryByText('Resumo do treino')).not.toBeOnTheScreen();
    expect(mockDismissTo).toHaveBeenCalledWith('/');
  });

  it('shows the finished workout instead of leaving it', async () => {
    const db = seededDb();
    const id = startTestWorkout(db);
    const [first] = getWorkout(db, id)?.exercises[0]?.sets ?? [];
    completeSet(db, first?.id ?? '', { kind: 'warmup', loadGrams: 25_000, reps: 12 });
    finishWorkout(db, id);
    mockParams = { id };

    await renderWithProviders(<WorkoutScreen />, { db });

    expect(screen.getByText('Treino não concluído')).toBeOnTheScreen();
    expect(mockDismissTo).not.toHaveBeenCalled();
  });

  it('leaves the leaving of an ended workout to whoever ended it, even when it was discarded', async () => {
    const db = seededDb();
    const id = startTestWorkout(db);
    mockParams = { id };
    await renderWithProviders(<WorkoutScreen />, { db });
    expect(screen.getByText('Resumo do treino')).toBeOnTheScreen();

    // No set was done, so ending deletes the workout; the top bar closes the screens itself.
    await act(async () => {
      finishWorkout(db, id);
      notifyWorkoutsChanged();
    });

    expect(getWorkout(db, id)).toBeNull();
    expect(screen.queryByText('Resumo do treino')).not.toBeOnTheScreen();
    expect(mockDismissTo).not.toHaveBeenCalled();
  });
});
