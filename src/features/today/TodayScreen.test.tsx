import { act, fireEvent, screen, within } from '@testing-library/react-native';
import { AppState, Text, type AppStateStatus } from 'react-native';

import { listErrors } from '@/errors/errorLog';
import { listStartOptions } from '@/db/repositories/workoutQueries';
import { finishWorkout } from '@/db/repositories/workoutLifecycle';
import {
  completeSet,
  getWorkout,
  setCurrentPosition,
  setExerciseSkipped,
} from '@/db/repositories/workouts';
import type { Db } from '@/db/types';
import { formatMinutes } from '@/domain/workouts/estimate';
import { renderWithProviders } from '@/testing/renderWithProviders';
import { exerciseDraft, saveTestRoutine, seededDb } from '@/testing/routineFixtures';
import { startTestWorkout } from '@/testing/workoutFixtures';

import TodayScreen from './TodayScreen';
import { resetLaunchResumeForTests } from './useToday';
import { notifyWorkoutsChanged, useWorkout } from '../workout/useWorkout';

const mockPush = jest.fn();
jest.mock('expo-router', () => {
  const { useEffect } = jest.requireActual<typeof import('react')>('react');
  return {
    useRouter: () => ({ push: mockPush }),
    useFocusEffect: (effect: () => void) => useEffect(effect, [effect]),
  };
});

const minute = 60_000;
const day = 24 * 60 * minute;
// Monday, 30/11/2026: the day of the mockups.
const monday = new Date(2026, 10, 30, 18, 52).getTime();
const startedAt = new Date(2026, 10, 30, 18, 18).getTime();

beforeEach(() => {
  mockPush.mockReset();
  resetLaunchResumeForTests();
  // Only the clock is faked: timers and microtasks stay real for the test library.
  jest.useFakeTimers({
    now: monday,
    doNotFake: [
      'nextTick',
      'setImmediate',
      'clearImmediate',
      'setTimeout',
      'clearTimeout',
      'setInterval',
      'clearInterval',
      'queueMicrotask',
      'requestAnimationFrame',
      'cancelAnimationFrame',
      'requestIdleCallback',
      'cancelIdleCallback',
      'performance',
    ],
  });
});

afterEach(() => jest.useRealTimers());

function pendingSetIds(db: Db, workoutId: string) {
  return (getWorkout(db, workoutId)?.exercises ?? []).flatMap((item) => item.sets);
}

/** Completes the first `limit` sets of the workout, one minute apart from `from`. */
function doSets(db: Db, workoutId: string, from: number, limit: number = Infinity): void {
  pendingSetIds(db, workoutId)
    .slice(0, limit)
    .forEach((set, index) => {
      completeSet(
        db,
        set.id,
        { kind: set.kind, loadGrams: 50_000, reps: 10 },
        from + (index + 1) * minute,
      );
    });
}

/** A workout with one done set, ended: incomplete. Gives its id. */
function incompleteWorkout(db: Db, routineId: string, at: number): string {
  const id = startTestWorkout(db, { routineId, now: at });
  doSets(db, id, at, 1);
  finishWorkout(db, id);
  return id;
}

function StatusReader({ id }: { id: string }) {
  const { workout } = useWorkout(id);
  return <Text testID="status-reader">{workout?.status ?? 'missing'}</Text>;
}

describe('TodayScreen', () => {
  it('shows the date and one row per active routine, with its next variation and estimate', async () => {
    const db = seededDb();
    saveTestRoutine(db);
    saveTestRoutine(db, {
      name: 'Ficha C',
      variations: [{ exercises: [exerciseDraft(db, 'Voador')] }],
    });
    await renderWithProviders(<TodayScreen />, { db });

    const [first, second] = listStartOptions(db);
    expect(screen.getByText('Hoje')).toBeOnTheScreen();
    expect(screen.getByText('segunda, 30 de novembro')).toBeOnTheScreen();
    expect(screen.getByText('Fichas')).toBeOnTheScreen();
    expect(screen.getByText('Ficha A, variação A1')).toBeOnTheScreen();
    expect(screen.getByText('Ficha C')).toBeOnTheScreen();
    expect(screen.getByText(formatMinutes(first?.estimatedSeconds ?? 0))).toBeOnTheScreen();
    expect(screen.getByText(formatMinutes(second?.estimatedSeconds ?? 0))).toBeOnTheScreen();
    expect(screen.queryByText('Em andamento')).not.toBeOnTheScreen();
    expect(screen.queryByText('Feito hoje')).not.toBeOnTheScreen();
  });

  it('shows the variation that comes next after a workout was done', async () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    incompleteWorkout(db, routineId, startedAt - day);
    await renderWithProviders(<TodayScreen />, { db });

    expect(screen.getByText('Ficha A, variação A2')).toBeOnTheScreen();
    expect(screen.queryByText('Ficha A, variação A1')).not.toBeOnTheScreen();
  });

  it('opens the review of a routine from its play button', async () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    await renderWithProviders(<TodayScreen />, { db });

    await fireEvent.press(screen.getByRole('button', { name: 'Começar Ficha A, variação A1' }));

    expect(mockPush).toHaveBeenCalledWith({
      pathname: '/workout/review',
      params: { routineId },
    });
  });

  it('opens the settings from the button at the top', async () => {
    await renderWithProviders(<TodayScreen />, { db: seededDb() });

    await fireEvent.press(screen.getByRole('button', { name: 'Configurações' }));

    expect(mockPush).toHaveBeenCalledWith('/settings');
  });

  it('offers to create a routine when there is none', async () => {
    await renderWithProviders(<TodayScreen />, { db: seededDb() });

    expect(screen.getByText('Você ainda não tem fichas.')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Criar ficha' }));

    expect(mockPush).toHaveBeenCalledWith('/routines/new');
  });

  it('shows the workout in progress instead of the routines, and continues it', async () => {
    jest.setSystemTime(startedAt + 26 * minute);
    const db = seededDb();
    saveTestRoutine(db);
    const id = startTestWorkout(db, { now: startedAt });
    setCurrentPosition(db, id, 2);
    // The first launch goes straight to the workout; this test is about the card.
    resetLaunchResumeForTests();
    await renderWithProviders(<TodayScreen />, { db });
    mockPush.mockReset();

    expect(screen.getByText('Em andamento')).toBeOnTheScreen();
    expect(screen.getByText('Ficha A, variação A1')).toBeOnTheScreen();
    expect(screen.getByText('início 18:18, 26 min')).toBeOnTheScreen();
    expect(screen.getByText('Quadríceps')).toBeOnTheScreen();
    expect(screen.getByText('Costas')).toBeOnTheScreen();
    expect(screen.getByText('Bíceps')).toBeOnTheScreen();
    expect(screen.queryByText('Fichas')).not.toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: /^Começar/ })).not.toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'Continuar treino' }));

    expect(mockPush.mock.calls).toEqual([[`/workout/${id}`], [`/workout/${id}/exercise/2`]]);
  });

  it('goes to the workout in progress the first time it appears after launch, once', async () => {
    const db = seededDb();
    const id = startTestWorkout(db, { now: startedAt });
    setCurrentPosition(db, id, 1);
    const first = await renderWithProviders(<TodayScreen />, { db });

    expect(mockPush.mock.calls).toEqual([[`/workout/${id}`], [`/workout/${id}/exercise/1`]]);

    // Coming back to the screen, or opening it again, does not take the user there again.
    await act(async () => notifyWorkoutsChanged());
    await first.unmount();
    await renderWithProviders(<TodayScreen />, { db });
    expect(mockPush).toHaveBeenCalledTimes(2);
  });

  it('opens the first exercise not skipped when the one it stopped on was skipped', async () => {
    const db = seededDb();
    const id = startTestWorkout(db, { now: startedAt });
    setCurrentPosition(db, id, 1);
    const [first, second] = getWorkout(db, id)?.exercises ?? [];
    setExerciseSkipped(db, second?.id ?? '', true);
    expect(first?.skipped).toBe(false);

    await renderWithProviders(<TodayScreen />, { db });
    expect(mockPush.mock.calls).toEqual([[`/workout/${id}`], [`/workout/${id}/exercise/0`]]);

    mockPush.mockClear();
    await fireEvent.press(screen.getByRole('button', { name: 'Continuar treino' }));
    expect(mockPush.mock.calls).toEqual([[`/workout/${id}`], [`/workout/${id}/exercise/0`]]);
  });

  it('does not go anywhere on launch when no workout is in progress, even if one starts later', async () => {
    const db = seededDb();
    saveTestRoutine(db);
    await renderWithProviders(<TodayScreen />, { db });
    startTestWorkout(db, { now: startedAt });

    await act(async () => notifyWorkoutsChanged());

    expect(screen.getByText('Em andamento')).toBeOnTheScreen();
    expect(mockPush).not.toHaveBeenCalled();
  });

  it('shows the workouts finished today, marking the incomplete one', async () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    const done = startTestWorkout(db, { routineId, now: startedAt - 40 * minute });
    doSets(db, done, startedAt - 40 * minute);
    finishWorkout(db, done);
    const partial = startTestWorkout(db, { routineId, variationIndex: 1, now: startedAt });
    doSets(db, partial, startedAt, 1);
    finishWorkout(db, partial);
    await renderWithProviders(<TodayScreen />, { db });

    expect(screen.getByText('Feito hoje')).toBeOnTheScreen();
    const completed = within(screen.getByTestId(`workout-card-${done}`));
    expect(completed.getByText('Ficha A, variação A1')).toBeOnTheScreen();
    expect(completed.getByText('17:38 a 17:50, 12 min')).toBeOnTheScreen();
    expect(completed.queryByText('não concluído')).not.toBeOnTheScreen();

    const incomplete = within(screen.getByTestId(`workout-card-${partial}`));
    expect(incomplete.getByText('Ficha A, variação A2')).toBeOnTheScreen();
    expect(incomplete.getByText('18:18 a 18:19, 1 min')).toBeOnTheScreen();
    expect(incomplete.getByText('não concluído')).toBeOnTheScreen();
    // The routines to start are still offered after a workout.
    expect(screen.getByText('Fichas')).toBeOnTheScreen();

    await fireEvent.press(screen.getByTestId(`workout-card-${done}`));
    expect(mockPush).toHaveBeenCalledWith(`/workout/${done}`);
  });

  it('closes a workout left open on an earlier day before showing anything', async () => {
    const db = seededDb();
    saveTestRoutine(db);
    const yesterday = startedAt - day;
    const id = startTestWorkout(db, { now: yesterday });
    doSets(db, id, yesterday, 1);
    await renderWithProviders(<TodayScreen />, { db });

    expect(screen.getByText('1 treino não concluído, de domingo')).toBeOnTheScreen();
    expect(screen.queryByText('Em andamento')).not.toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Continuar treino' })).not.toBeOnTheScreen();
    expect(screen.getByText('Fichas')).toBeOnTheScreen();
    expect(getWorkout(db, id)?.status).toBe('incomplete');
    expect(mockPush).not.toHaveBeenCalled();
  });

  it('tells the open workout readers when it closes a forgotten workout', async () => {
    const db = seededDb();
    saveTestRoutine(db);
    const yesterday = startedAt - day;
    const id = startTestWorkout(db, { now: yesterday });
    doSets(db, id, yesterday, 1);

    // The reader comes first, so it has read the workout as in progress before Today closes it.
    await renderWithProviders(
      <>
        <StatusReader id={id} />
        <TodayScreen />
      </>,
      { db },
    );

    expect(screen.getByTestId('status-reader')).toHaveTextContent('incomplete');
  });

  it('does not close a workout whose last set was a few minutes before midnight', async () => {
    const db = seededDb();
    saveTestRoutine(db);
    const id = startTestWorkout(db, { now: new Date(2026, 10, 29, 23, 30).getTime() });
    doSets(db, id, new Date(2026, 10, 29, 23, 56).getTime(), 1);
    jest.setSystemTime(new Date(2026, 10, 30, 0, 1));

    await renderWithProviders(<TodayScreen />, { db });

    expect(getWorkout(db, id)?.status).toBe('in_progress');
    expect(screen.getByText('Em andamento')).toBeOnTheScreen();
  });

  it('opens the only unfinished workout from the banner', async () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    const id = incompleteWorkout(db, routineId, startedAt - 3 * day);
    await renderWithProviders(<TodayScreen />, { db });

    await fireEvent.press(screen.getByText('1 treino não concluído, de sexta'));

    expect(mockPush).toHaveBeenCalledWith(`/workout/${id}`);
  });

  it('opens the list from the banner when there are several unfinished workouts', async () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    incompleteWorkout(db, routineId, startedAt - 3 * day);
    incompleteWorkout(db, routineId, startedAt - 5 * day);
    await renderWithProviders(<TodayScreen />, { db });

    await fireEvent.press(screen.getByText('2 treinos não concluídos'));

    expect(mockPush).toHaveBeenCalledWith('/workouts/incomplete');
  });

  it('shows no banner when every workout is concluded', async () => {
    await renderWithProviders(<TodayScreen />, { db: seededDb() });

    expect(screen.queryByText(/não concluído/)).not.toBeOnTheScreen();
  });

  it('reads again when the app comes back to the front', async () => {
    let onChange: (state: AppStateStatus) => void = () => {};
    const remove = jest.fn();
    jest.spyOn(AppState, 'addEventListener').mockImplementation((type, listener) => {
      if (type === 'change') onChange = listener;
      return { remove };
    });
    const db = seededDb();
    saveTestRoutine(db);
    const { unmount } = await renderWithProviders(<TodayScreen />, { db });
    expect(screen.queryByText('Em andamento')).not.toBeOnTheScreen();

    startTestWorkout(db, { now: startedAt });
    await act(async () => onChange('background'));
    expect(screen.queryByText('Em andamento')).not.toBeOnTheScreen();
    await act(async () => onChange('active'));
    expect(screen.getByText('Em andamento')).toBeOnTheScreen();

    await unmount();
    expect(remove).toHaveBeenCalled();
    jest.restoreAllMocks();
  });

  it('reports the error when reading the workouts fails', async () => {
    const consoleError = jest.spyOn(console, 'error').mockImplementation(() => {});
    const db = seededDb();
    await renderWithProviders(<TodayScreen />, { db });
    // Only the first call fails: recording the error in the log goes through the database too.
    jest.spyOn(db, 'transaction').mockImplementationOnce(() => {
      throw new Error('disk full');
    });

    await act(async () => notifyWorkoutsChanged());

    expect(await screen.findByText('Aconteceu um erro')).toBeOnTheScreen();
    expect(listErrors(db)[0]).toMatchObject({ message: 'disk full', screen: 'Hoje' });
    consoleError.mockRestore();
  });
});
