import { act, fireEvent, screen } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import { Text } from 'react-native';

import { pauseWorkout } from '@/db/repositories/workoutLifecycle';
import { completeSet, getWorkout } from '@/db/repositories/workouts';
import { formatTime } from '@/domain/dates';
import { renderWithProviders } from '@/testing/renderWithProviders';
import { seededDb } from '@/testing/routineFixtures';
import { startTestWorkout } from '@/testing/workoutFixtures';

import { colors } from '@/theme/tokens';

import { PausedDim, ResumeWorkoutFoot, TopBarIconButton, WorkoutTopBar } from './WorkoutTopBar';
import { ACTION_CHANGE_GUARD_MS, footClock } from './useFootGuard';
import { useReloadOnWorkoutsChanged, useWorkout } from './useWorkout';
import { measureLines } from '@/testing/cutText';

const mockDismissAll = jest.fn();
const mockPush = jest.fn();
jest.mock('expo-router', () => {
  const { useEffect } = jest.requireActual<typeof import('react')>('react');
  return {
    useRouter: () => ({ dismissAll: mockDismissAll, push: mockPush }),
    useFocusEffect: (effect: () => void) => useEffect(effect, [effect]),
  };
});

// What happened, in order: the router closing the screens, and the readers being told.
const order: string[] = [];

beforeEach(() => {
  mockDismissAll.mockReset();
  mockPush.mockReset();
  order.length = 0;
});

// "Encerrar" ignores presses for a moment after the pause. By default the clock it reads is well
// past that at every look, so a test may press at once; the tests of the guard itself take the
// clock in their own hands.
let footTime: jest.SpyInstance<number, []>;
beforeEach(() => {
  let tick = 0;
  footTime = jest
    .spyOn(footClock, 'now')
    .mockImplementation(() => (tick += 2 * ACTION_CHANGE_GUARD_MS));
});
afterEach(() => footTime.mockRestore());

function Reader() {
  useReloadOnWorkoutsChanged(() => order.push('notify'));
  return null;
}

function Bar({ workoutId, actions }: { workoutId: string; actions?: ReactNode }) {
  const { workout } = useWorkout(workoutId);
  if (workout === null) return null;
  return (
    <>
      <Reader />
      <WorkoutTopBar workout={workout} left={<Text>Resumo do treino</Text>} actions={actions} />
      <PausedDim paused={workout.pausedAt !== null}>
        <Text>Conteúdo</Text>
      </PausedDim>
      {workout.pausedAt !== null ? <ResumeWorkoutFoot workout={workout} /> : null}
    </>
  );
}

async function renderBar(actions?: ReactNode) {
  const db = seededDb();
  const workoutId = startTestWorkout(db);
  await renderWithProviders(<Bar workoutId={workoutId} actions={actions} />, { db });
  return { db, workoutId };
}

const press = (name: string) => fireEvent.press(screen.getByRole('button', { name }));

describe('WorkoutTopBar', () => {
  it('pauses from the icon button and shows when it was paused', async () => {
    const { db, workoutId } = await renderBar();
    expect(screen.getByText('Resumo do treino')).toBeOnTheScreen();
    expect(screen.getByText('00:00')).toBeOnTheScreen();
    expect(screen.queryByText('Pausar')).not.toBeOnTheScreen();
    expect(screen.queryByText('Encerrar')).not.toBeOnTheScreen();

    await press('Pausar treino');

    const pausedAt = getWorkout(db, workoutId)?.pausedAt ?? null;
    expect(pausedAt).not.toBeNull();
    expect(screen.getByText(`Treino pausado às ${formatTime(pausedAt ?? 0)}`)).toBeOnTheScreen();
    expect(screen.getByText('o tempo parado não entra na duração')).toBeOnTheScreen();
    expect(screen.getByText('Ficha A')).toBeOnTheScreen();
    expect(screen.getByText('A1')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Encerrar' })).toBeOnTheScreen();
    // Resuming lives at the bottom as "Continuar treino" with the frozen HH:MM time pill.
    const resume = screen.getByRole('button', { name: 'Continuar treino' });
    expect(resume).toHaveStyle({ minHeight: 52, backgroundColor: colors.accentFill });
    expect(screen.getByText('Continuar treino')).toBeOnTheScreen();
    expect(screen.getByText('00:00')).toBeOnTheScreen();
    expect(screen.queryByText('Resumo do treino')).not.toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Pausar treino' })).not.toBeOnTheScreen();
  });

  it('continues from where it was', async () => {
    const { db, workoutId } = await renderBar();
    await press('Pausar treino');

    await press('Continuar treino');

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
    await press('Continuar treino');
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

  it('ends the workout as incomplete when sets are left, with no toast', async () => {
    const { db, workoutId } = await renderBar();
    const [first] = getWorkout(db, workoutId)?.exercises[0]?.sets ?? [];
    completeSet(db, first?.id ?? '', { kind: first?.kind ?? 'work', loadGrams: 20_000, reps: 10 });
    await press('Pausar treino');

    await press('Encerrar');

    expect(getWorkout(db, workoutId)?.status).toBe('incomplete');
    expect(screen.queryByText('Treino encerrado')).not.toBeOnTheScreen();
    expect(mockDismissAll).toHaveBeenCalledTimes(1);
  });

  it('ends from pause without a dialog and lands on the ended workout', async () => {
    const { db, workoutId } = await renderBar();
    const [first] = getWorkout(db, workoutId)?.exercises[0]?.sets ?? [];
    completeSet(db, first?.id ?? '', { kind: first?.kind ?? 'work', loadGrams: 20_000, reps: 10 });
    await press('Pausar treino');

    await press('Encerrar');

    expect(screen.queryByText('Encerrar o treino?')).not.toBeOnTheScreen();
    expect(getWorkout(db, workoutId)?.status).toBe('incomplete');
    expect(mockDismissAll).toHaveBeenCalledTimes(1);
    expect(mockPush).toHaveBeenCalledWith(`/workout/${workoutId}?offer=place`);
  });

  it('closes the screens before telling the readers, so the leaving screen is not redrawn as ended', async () => {
    const { db, workoutId } = await renderBar();
    const [first] = getWorkout(db, workoutId)?.exercises[0]?.sets ?? [];
    completeSet(db, first?.id ?? '', { kind: first?.kind ?? 'work', loadGrams: 20_000, reps: 10 });
    await press('Pausar treino');
    order.length = 0;
    mockDismissAll.mockImplementation(() => order.push('dismiss'));
    mockPush.mockImplementation(() => order.push('push'));

    await press('Encerrar');

    expect(order).toEqual(['dismiss', 'notify', 'push']);
  });

  it('asks before discarding a workout with no set done, and "Voltar ao treino" keeps it', async () => {
    const { db, workoutId } = await renderBar();
    await press('Pausar treino');

    await press('Encerrar');

    expect(screen.getByText('Nenhuma série feita. Descartar este treino?')).toBeOnTheScreen();
    expect(getWorkout(db, workoutId)?.status).toBe('in_progress');
    expect(mockDismissAll).not.toHaveBeenCalled();

    await press('Voltar ao treino');

    expect(screen.queryByText('Nenhuma série feita. Descartar este treino?')).not.toBeOnTheScreen();
    expect(getWorkout(db, workoutId)?.status).toBe('in_progress');
    expect(mockDismissAll).not.toHaveBeenCalled();
  });

  it('discards a workout with no set done on "Descartar", and says "Treino descartado"', async () => {
    const { db, workoutId } = await renderBar();
    await press('Pausar treino');
    await press('Encerrar');

    await press('Descartar');

    expect(getWorkout(db, workoutId)).toBeNull();
    expect(screen.getByText('Treino descartado')).toBeOnTheScreen();
    expect(mockDismissAll).toHaveBeenCalledTimes(1);
    expect(mockPush).not.toHaveBeenCalled();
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
    expect(mockPush).toHaveBeenCalledTimes(1);
    expect(screen.queryByText('Aconteceu um erro')).not.toBeOnTheScreen();
  });

  describe('right after the pause', () => {
    // "Encerrar" is drawn where the pause button was: the second tap of a double tap on the pause
    // must not end the workout.
    let now = 0;
    beforeEach(() => {
      now = 50_000;
      footTime.mockImplementation(() => now);
    });

    it('ignores "Encerrar" 100 ms after the pause, then lets it through', async () => {
      const { db, workoutId } = await renderBar();
      const [first] = getWorkout(db, workoutId)?.exercises[0]?.sets ?? [];
      completeSet(db, first?.id ?? '', {
        kind: first?.kind ?? 'work',
        loadGrams: 20_000,
        reps: 10,
      });
      await press('Pausar treino');

      now += 100;
      await press('Encerrar');
      expect(getWorkout(db, workoutId)?.status).toBe('in_progress');
      expect(mockDismissAll).not.toHaveBeenCalled();

      now += ACTION_CHANGE_GUARD_MS - 100;
      await press('Encerrar');
      expect(getWorkout(db, workoutId)?.status).toBe('incomplete');
      expect(mockDismissAll).toHaveBeenCalledTimes(1);
    });

    it('ignores "Descartar" 100 ms after the question opens, then lets it through', async () => {
      const { db, workoutId } = await renderBar();
      await press('Pausar treino');
      now += ACTION_CHANGE_GUARD_MS;
      await press('Encerrar');

      now += 100;
      await press('Descartar');
      expect(getWorkout(db, workoutId)?.status).toBe('in_progress');

      now += ACTION_CHANGE_GUARD_MS - 100;
      await press('Descartar');
      expect(getWorkout(db, workoutId)).toBeNull();
    });

    it('keeps a workout with no set done when "Encerrar" comes 100 ms after the pause', async () => {
      const { db, workoutId } = await renderBar();
      await press('Pausar treino');

      now += 100;
      await press('Encerrar');

      expect(getWorkout(db, workoutId)).not.toBeNull();
      expect(screen.queryByText('Treino descartado')).not.toBeOnTheScreen();
    });

    it('lets "Encerrar" through at once on a workout that was already paused when the bar opened', async () => {
      const db = seededDb();
      const workoutId = startTestWorkout(db);
      const [first] = getWorkout(db, workoutId)?.exercises[0]?.sets ?? [];
      completeSet(db, first?.id ?? '', {
        kind: first?.kind ?? 'work',
        loadGrams: 20_000,
        reps: 10,
      });
      pauseWorkout(db, workoutId);
      await renderWithProviders(<Bar workoutId={workoutId} />, { db });

      await press('Encerrar');

      expect(mockDismissAll).toHaveBeenCalledTimes(1);
    });
  });

  it('renders the actions only while the workout runs, left of the pause button', async () => {
    await renderBar(<Text>Ação</Text>);
    const labels = screen
      .getAllByText(/^(Ação|Resumo do treino)$/)
      .map((node) => node.props.children);
    expect(labels).toEqual(['Resumo do treino', 'Ação']);
    const buttons = screen.getAllByRole('button');
    expect(buttons).toHaveLength(1);

    await press('Pausar treino');

    expect(screen.queryByText('Ação')).not.toBeOnTheScreen();
    expect(screen.getByText(/Treino pausado às/)).toBeOnTheScreen();
  });

  describe('TopBarIconButton', () => {
    const onPress = jest.fn();
    beforeEach(() => onPress.mockReset());

    // lucide gives its svg the colour as `stroke`.
    const strokes = () => JSON.stringify(screen.toJSON()).match(/"stroke":"[^"]+"/g);

    it('is a 44 × 44 outlined button that presses', async () => {
      await renderWithProviders(<TopBarIconButton icon="edit" label="Editar" onPress={onPress} />);

      const button = screen.getByRole('button', { name: 'Editar' });
      expect(button).toHaveStyle({ width: 44, height: 44, borderColor: colors.line2 });
      expect(button).toHaveProp('accessibilityState', expect.objectContaining({ selected: false }));
      expect(strokes()).toEqual([`"stroke":"${colors.text}"`]);
      await fireEvent.press(button);
      expect(onPress).toHaveBeenCalledTimes(1);
    });

    it('draws the accent outline and the selected state when active', async () => {
      await renderWithProviders(
        <TopBarIconButton icon="edit" label="Editar" active onPress={onPress} />,
      );

      const button = screen.getByRole('button', { name: 'Editar' });
      expect(button).toHaveStyle({ borderColor: colors.accent });
      expect(button).toBeSelected();
      expect(strokes()).toEqual([`"stroke":"${colors.accent}"`]);
      expect(button).toHaveStyle({ width: 44, height: 44 });
    });

    it('does not press and has a faint icon when disabled', async () => {
      await renderWithProviders(
        <TopBarIconButton icon="edit" label="Editar" disabled onPress={onPress} />,
      );

      const button = screen.getByRole('button', { name: 'Editar' });
      expect(button).toBeDisabled();
      expect(button).toHaveProp('accessibilityState', { selected: false, disabled: true });
      expect(strokes()).toEqual([`"stroke":"${colors.textFaint}"`]);
      await fireEvent.press(button);
      expect(onPress).not.toHaveBeenCalled();
    });
  });

  it('opens the whole routine name on a tap of the cut title (mockup 223)', async () => {
    await renderBar();
    // The name is in the bar while the workout is paused.
    await press('Pausar treino');
    await measureLines('workout-top-title-measure', 2);
    await fireEvent.press(screen.getByText('Ficha A'));
    expect(screen.getByText('FICHA')).toBeOnTheScreen();
  });

  it('does nothing on a tap of a whole title (mockup 223)', async () => {
    await renderBar();
    // The name is in the bar while the workout is paused.
    await press('Pausar treino');
    await measureLines('workout-top-title-measure', 1);
    await fireEvent.press(screen.getByText('Ficha A'));
    expect(screen.queryByText('FICHA')).not.toBeOnTheScreen();
  });
});
