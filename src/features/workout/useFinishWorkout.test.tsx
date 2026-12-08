import { act, fireEvent, screen } from '@testing-library/react-native';
import { Pressable, Text } from 'react-native';

import { finishWorkout } from '@/db/repositories/workoutLifecycle';
import { completeSet, getWorkout } from '@/db/repositories/workouts';
import type { Db } from '@/db/types';
import type { Workout } from '@/domain/workouts/types';
import { renderWithProviders } from '@/testing/renderWithProviders';
import { seededDb } from '@/testing/routineFixtures';
import { startTestWorkout } from '@/testing/workoutFixtures';

import { useFinishWorkout } from './useFinishWorkout';
import { useReloadOnWorkoutsChanged, useWorkout } from './useWorkout';

const mockDismissAll = jest.fn();
const mockPush = jest.fn();
jest.mock('expo-router', () => {
  const { useEffect } = jest.requireActual<typeof import('react')>('react');
  return {
    useRouter: () => ({ dismissAll: mockDismissAll, push: mockPush }),
    useFocusEffect: (effect: () => void) => useEffect(effect, [effect]),
  };
});

// What happened, in order: the screens closing, the readers being told, the ended workout opening.
const order: string[] = [];

beforeEach(() => {
  mockDismissAll.mockReset().mockImplementation(() => order.push('dismiss'));
  mockPush.mockReset().mockImplementation(() => order.push('push'));
  order.length = 0;
});

function Reader() {
  useReloadOnWorkoutsChanged(() => order.push('notify'));
  return null;
}

function Ender({ workoutId }: { workoutId: string }) {
  const { workout } = useWorkout(workoutId);
  if (workout === null) return null;
  return (
    <>
      <Reader />
      <Ending workout={workout} />
    </>
  );
}

function Ending({ workout }: { workout: Workout }) {
  const { finish } = useFinishWorkout(workout);
  return (
    <Pressable accessibilityRole="button" onPress={finish}>
      <Text>Terminar</Text>
    </Pressable>
  );
}

function doSets(db: Db, workoutId: string, count: number): void {
  const sets = getWorkout(db, workoutId)?.exercises.flatMap((exercise) => exercise.sets) ?? [];
  sets.slice(0, count).forEach((set) => {
    completeSet(db, set.id, { kind: set.kind, loadGrams: 20_000, reps: 10 });
  });
}

async function renderEnder(doneSets: number | 'all') {
  const db = seededDb();
  const workoutId = startTestWorkout(db);
  const total =
    getWorkout(db, workoutId)?.exercises.flatMap((exercise) => exercise.sets).length ?? 0;
  doSets(db, workoutId, doneSets === 'all' ? total : doneSets);
  await renderWithProviders(<Ender workoutId={workoutId} />, { db });
  return { db, workoutId };
}

const finishNow = () => fireEvent.press(screen.getByRole('button', { name: 'Terminar' }));

describe('useFinishWorkout', () => {
  it('closes the screens, tells the readers, then opens the completed workout', async () => {
    const { db, workoutId } = await renderEnder('all');

    await finishNow();

    expect(getWorkout(db, workoutId)?.status).toBe('completed');
    expect(order).toEqual(['dismiss', 'notify', 'push']);
    expect(mockPush).toHaveBeenCalledWith(`/workout/${workoutId}?offer=place`);
    expect(screen.queryByText('Treino encerrado')).not.toBeOnTheScreen();
  });

  it('opens the incomplete workout too, with no toast', async () => {
    const { db, workoutId } = await renderEnder(1);

    await finishNow();

    expect(getWorkout(db, workoutId)?.status).toBe('incomplete');
    expect(order).toEqual(['dismiss', 'notify', 'push']);
    expect(mockPush).toHaveBeenCalledWith(`/workout/${workoutId}?offer=place`);
    expect(screen.queryByText('Treino encerrado')).not.toBeOnTheScreen();
  });

  it('stays on Today with "Treino descartado" when no set was done', async () => {
    const { db, workoutId } = await renderEnder(0);

    await finishNow();

    expect(getWorkout(db, workoutId)).toBeNull();
    expect(order).toEqual(['dismiss', 'notify']);
    expect(mockPush).not.toHaveBeenCalled();
    expect(screen.getByText('Treino descartado')).toBeOnTheScreen();
  });

  it('ends once when pressed twice', async () => {
    await renderEnder('all');
    const button = screen.getByRole('button', { name: 'Terminar' });

    await act(async () => {
      await fireEvent.press(button);
      await fireEvent.press(button);
    });

    expect(mockDismissAll).toHaveBeenCalledTimes(1);
    expect(mockPush).toHaveBeenCalledTimes(1);
    expect(screen.queryByText('Aconteceu um erro')).not.toBeOnTheScreen();
  });

  it('reports a failed write, leaves every screen where it is and lets the user try again', async () => {
    const { db, workoutId } = await renderEnder('all');
    // The workout was already ended behind the screen's back: ending it again is refused.
    finishWorkout(db, workoutId);
    const error = jest.spyOn(console, 'error').mockImplementation(() => undefined);

    await finishNow();

    expect(screen.getByText('Aconteceu um erro')).toBeOnTheScreen();
    expect(mockDismissAll).not.toHaveBeenCalled();
    expect(mockPush).not.toHaveBeenCalled();
    await finishNow();
    expect(error.mock.calls.length).toBeGreaterThan(1);
    error.mockRestore();
  });
});
