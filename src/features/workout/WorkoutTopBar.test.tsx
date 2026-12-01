import { act, fireEvent, screen } from '@testing-library/react-native';
import { Text } from 'react-native';

import { completeSet, getWorkout } from '@/db/repositories/workouts';
import { formatTime } from '@/domain/dates';
import { renderWithProviders } from '@/testing/renderWithProviders';
import { seededDb } from '@/testing/routineFixtures';
import { startTestWorkout } from '@/testing/workoutFixtures';

import { PausedDim, WorkoutTopBar } from './WorkoutTopBar';
import { useReloadOnWorkoutsChanged, useWorkout } from './useWorkout';

const mockDismissAll = jest.fn();
jest.mock('expo-router', () => {
  const { useEffect } = jest.requireActual<typeof import('react')>('react');
  return {
    useRouter: () => ({ dismissAll: mockDismissAll }),
    useFocusEffect: (effect: () => void) => useEffect(effect, [effect]),
  };
});

// What happened, in order: the router closing the screens, and the readers being told.
const order: string[] = [];

beforeEach(() => {
  mockDismissAll.mockReset();
  order.length = 0;
});

function Reader() {
  useReloadOnWorkoutsChanged(() => order.push('notify'));
  return null;
}

function Bar({ workoutId }: { workoutId: string }) {
  const { workout } = useWorkout(workoutId);
  if (workout === null) return null;
  return (
    <>
      <Reader />
      <WorkoutTopBar workout={workout} left={<Text>Resumo do treino</Text>} />
      <PausedDim paused={workout.pausedAt !== null}>
        <Text>Conteúdo</Text>
      </PausedDim>
    </>
  );
}

async function renderBar() {
  const db = seededDb();
  const workoutId = startTestWorkout(db);
  await renderWithProviders(<Bar workoutId={workoutId} />, { db });
  return { db, workoutId };
}

const press = (name: string) => fireEvent.press(screen.getByRole('button', { name }));

describe('WorkoutTopBar', () => {
  it('pauses from the icon button and shows when it was paused', async () => {
    const { db, workoutId } = await renderBar();
    expect(screen.getByText('Resumo do treino')).toBeOnTheScreen();
    expect(screen.queryByText('Encerrar')).not.toBeOnTheScreen();

    await press('Pausar treino');

    const pausedAt = getWorkout(db, workoutId)?.pausedAt ?? null;
    expect(pausedAt).not.toBeNull();
    expect(screen.getByText(`Treino pausado às ${formatTime(pausedAt ?? 0)}`)).toBeOnTheScreen();
    expect(screen.getByText('o tempo parado não entra na duração')).toBeOnTheScreen();
    expect(screen.getByText('Ficha A1')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Encerrar' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Continuar' })).toBeOnTheScreen();
    expect(screen.queryByText('Resumo do treino')).not.toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Pausar treino' })).not.toBeOnTheScreen();
  });

  it('continues from where it was', async () => {
    const { db, workoutId } = await renderBar();
    await press('Pausar treino');

    await press('Continuar');

    expect(getWorkout(db, workoutId)?.pausedAt).toBeNull();
    expect(screen.getByRole('button', { name: 'Pausar treino' })).toBeOnTheScreen();
    expect(screen.getByText('Resumo do treino')).toBeOnTheScreen();
    expect(screen.queryByText(/Treino pausado/)).not.toBeOnTheScreen();
    expect(mockDismissAll).not.toHaveBeenCalled();
  });

  it('dims the content and blocks touches only while paused', async () => {
    await renderBar();
    const content = () => screen.getByText('Conteúdo', { includeHiddenElements: true });
    expect(screen.getByText('Conteúdo')).toBeOnTheScreen();

    await press('Pausar treino');

    // Screen readers could still act on a blocked element, so it is hidden from them too.
    expect(screen.queryByText('Conteúdo')).not.toBeOnTheScreen();
    expect(content()).toBeOnTheScreen();
    await press('Continuar');
    expect(screen.getByText('Conteúdo')).toBeOnTheScreen();
  });

  it('keeps the dimming view in the native tree whether paused or not, so ending never reparents the screen', async () => {
    // Ending a paused workout clears the pause. A plain wrapper would then be flattened away on
    // Android, moving the whole screen under its parent in the same update that swaps the top
    // bar, and Fabric crashed on that ("The specified child already has a parent").
    await renderBar();
    const dim = () => screen.getByText('Conteúdo', { includeHiddenElements: true }).parent;
    expect(dim()?.props.collapsable).toBe(false);

    await press('Pausar treino');
    expect(dim()?.props.collapsable).toBe(false);
  });

  it('ends the workout as incomplete when sets are left, and says "Treino encerrado"', async () => {
    const { db, workoutId } = await renderBar();
    const [first] = getWorkout(db, workoutId)?.exercises[0]?.sets ?? [];
    completeSet(db, first?.id ?? '', { kind: first?.kind ?? 'work', loadGrams: 20_000, reps: 10 });
    await press('Pausar treino');

    await press('Encerrar');

    expect(getWorkout(db, workoutId)?.status).toBe('incomplete');
    expect(screen.getByText('Treino encerrado')).toBeOnTheScreen();
    expect(mockDismissAll).toHaveBeenCalledTimes(1);
  });

  it('closes the screens before telling the readers, so the leaving screen is not redrawn as ended', async () => {
    const { db, workoutId } = await renderBar();
    const [first] = getWorkout(db, workoutId)?.exercises[0]?.sets ?? [];
    completeSet(db, first?.id ?? '', { kind: first?.kind ?? 'work', loadGrams: 20_000, reps: 10 });
    await press('Pausar treino');
    order.length = 0;
    mockDismissAll.mockImplementation(() => order.push('dismiss'));

    await press('Encerrar');

    expect(order).toEqual(['dismiss', 'notify']);
  });

  it('discards a workout with no set done, and says "Treino descartado"', async () => {
    const { db, workoutId } = await renderBar();
    await press('Pausar treino');

    await press('Encerrar');

    expect(getWorkout(db, workoutId)).toBeNull();
    expect(screen.getByText('Treino descartado')).toBeOnTheScreen();
    expect(mockDismissAll).toHaveBeenCalledTimes(1);
  });

  it('ends the workout once when "Encerrar" is pressed twice', async () => {
    const { db, workoutId } = await renderBar();
    const [first] = getWorkout(db, workoutId)?.exercises[0]?.sets ?? [];
    completeSet(db, first?.id ?? '', { kind: first?.kind ?? 'work', loadGrams: 20_000, reps: 10 });
    await press('Pausar treino');
    const end = screen.getByRole('button', { name: 'Encerrar' });

    await act(async () => {
      await fireEvent.press(end);
      await fireEvent.press(end);
    });

    expect(mockDismissAll).toHaveBeenCalledTimes(1);
    expect(screen.queryByText('Aconteceu um erro')).not.toBeOnTheScreen();
  });
});
