import { act, fireEvent, screen, within } from '@testing-library/react-native';
import { AppState, Text, type AppStateStatus } from 'react-native';

import { listErrors } from '@/errors/errorLog';
import { createPlace } from '@/db/repositories/places';
import * as planning from '@/db/repositories/planning';
import { ensurePlanningSince, registerAbsence } from '@/db/repositories/planning';
import { absences } from '@/db/schema';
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
import { colors } from '@/theme/tokens';
import { resetScreenFocus, setScreenFocused } from '@/testing/screenFocus';
import { exerciseDraft, routineDraft, saveTestRoutine, seededDb } from '@/testing/routineFixtures';
import { expectWarning } from '@/testing/toastAssertions';
import { startTestWorkout, withSecondWorkoutOn } from '@/testing/workoutFixtures';

import TodayScreen from './TodayScreen';
import { resetLaunchResumeForTests } from './useToday';
import { ACTION_CHANGE_GUARD_MS, footClock } from '../workout/useFootGuard';
import { notifyWorkoutsChanged, useWorkout } from '../workout/useWorkout';

const mockPush = jest.fn();
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush }),
  useFocusEffect:
    jest.requireActual<typeof import('@/testing/screenFocus')>('@/testing/screenFocus')
      .useFocusEffect,
}));

const minute = 60_000;
const day = 24 * 60 * minute;
// Monday, 30/11/2026: the day of the mockups.
const monday = new Date(2026, 10, 30, 18, 52).getTime();
const startedAt = new Date(2026, 10, 30, 18, 18).getTime();

beforeEach(() => {
  mockPush.mockReset();
  resetScreenFocus();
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

// The buttons of the day ignore presses for a moment after an absence is registered or undone. By
// default the clock they read is well past that at every look, so a test may press at once; the
// tests of the guard itself take the clock in their own hands.
let footTime: jest.SpyInstance<number, []>;
beforeEach(() => {
  let tick = 0;
  footTime = jest
    .spyOn(footClock, 'now')
    .mockImplementation(() => (tick += 2 * ACTION_CHANGE_GUARD_MS));
});
afterEach(() => footTime.mockRestore());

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
      // Planned later than "Ficha A", which is today's and so has a card of its own.
      startDate: '2026-12-02',
      variations: [{ exercises: [exerciseDraft(db, 'Voador')] }],
    });
    await renderWithProviders(<TodayScreen />, { db });

    const [first, second] = listStartOptions(db);
    expect(screen.getByText('Treinos')).toBeOnTheScreen();
    expect(screen.getByText('segunda, 30 de novembro')).toBeOnTheScreen();
    expect(screen.getByText('Outras fichas')).toBeOnTheScreen();
    expect(screen.getByText('Ficha A')).toBeOnTheScreen();
    expect(screen.getByText('A1')).toBeOnTheScreen();
    expect(screen.getByText('Ficha C')).toBeOnTheScreen();
    expect(
      within(screen.getByTestId('planned-card')).getByText(
        formatMinutes(first?.estimatedSeconds ?? 0),
      ),
    ).toBeOnTheScreen();
    expect(screen.queryByText(/cerca de/)).not.toBeOnTheScreen();
    expect(screen.getByText(formatMinutes(second?.estimatedSeconds ?? 0))).toBeOnTheScreen();
    expect(screen.queryByText('Em andamento')).not.toBeOnTheScreen();
    expect(screen.queryByText('Feito hoje')).not.toBeOnTheScreen();
  });

  it('titles the Today rows "Ficha A, Foco peito" and "Ficha B, variação B1"', async () => {
    const db = seededDb();
    const base = routineDraft(db);
    const [a1, a2] = base.variations;
    if (!a1 || !a2) throw new Error('fixture without variations');
    saveTestRoutine(db, { variations: [{ ...a1, name: 'Foco peito' }, a2] });
    saveTestRoutine(db, {
      name: 'Ficha B',
      // Planned later than "Ficha A", which is today's and so has a card of its own.
      startDate: '2026-12-02',
      variations: [
        { exercises: [exerciseDraft(db, 'Voador')] },
        { exercises: [exerciseDraft(db, 'Supino reto com halteres')] },
      ],
    });
    await renderWithProviders(<TodayScreen />, { db });

    expect(screen.getByText('Ficha A')).toBeOnTheScreen();
    expect(screen.getByText('Foco peito')).toBeOnTheScreen();
    expect(screen.getByText('Ficha B')).toBeOnTheScreen();
    expect(screen.getByText('B1')).toBeOnTheScreen();
    expect(screen.queryByText(/variação/)).not.toBeOnTheScreen();
  });

  it('shows the variation that comes next after a workout was done', async () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    incompleteWorkout(db, routineId, startedAt - day);
    await renderWithProviders(<TodayScreen />, { db });

    expect(screen.getByText('Ficha A')).toBeOnTheScreen();
    expect(screen.getByText('A2')).toBeOnTheScreen();
    expect(screen.queryByText('A1')).not.toBeOnTheScreen();
  });

  it('shows a routine name with a comma whole, not as a name and a variation', async () => {
    const db = seededDb();
    saveTestRoutine(db, {
      name: 'Peito, ombro e tríceps',
      variations: [{ exercises: [exerciseDraft(db, 'Voador')] }],
    });
    await renderWithProviders(<TodayScreen />, { db });

    expect(screen.getByText('Peito, ombro e tríceps')).toBeOnTheScreen();
    expect(screen.queryByText('ombro e tríceps')).not.toBeOnTheScreen();
  });

  it('opens the review of a routine from its play button', async () => {
    const db = seededDb();
    saveTestRoutine(db);
    const routineId = saveTestRoutine(db, {
      name: 'Ficha C',
      startDate: '2026-12-02',
      variations: [{ exercises: [exerciseDraft(db, 'Voador')] }],
    });
    await renderWithProviders(<TodayScreen />, { db });

    await fireEvent.press(screen.getByRole('button', { name: 'Começar Ficha C' }));

    expect(mockPush).toHaveBeenCalledWith({
      pathname: '/workout/review',
      params: { routineId },
    });
  });

  it('leaves the top header clean without a settings button (settings is its own tab)', async () => {
    await renderWithProviders(<TodayScreen />, { db: seededDb() });

    expect(screen.queryByRole('button', { name: 'Configurações' })).not.toBeOnTheScreen();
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
    expect(screen.getByText('Ficha A')).toBeOnTheScreen();
    expect(screen.getByText('A1')).toBeOnTheScreen();
    // Mockup 138, option 1: only a finished workout offers "Ver treino" at the foot of its card.
    expect(screen.queryByText('Ver treino')).not.toBeOnTheScreen();
    expect(screen.getByText('26 min')).toBeOnTheScreen();
    expect(screen.queryByText(/início/)).not.toBeOnTheScreen();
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
    // Older data: a version that allowed two workouts on a day.
    const partial = withSecondWorkoutOn(db, '2026-11-30', () =>
      startTestWorkout(db, { routineId, variationIndex: 1, now: startedAt }),
    );
    doSets(db, partial, startedAt, 1);
    finishWorkout(db, partial);
    await renderWithProviders(<TodayScreen />, { db });

    expect(screen.getByText('segunda, 30 de novembro')).toBeOnTheScreen();
    expect(screen.queryByText('Feito hoje')).not.toBeOnTheScreen();
    const completed = within(screen.getByTestId(`workout-card-${done}`));
    expect(completed.getByText('Feito')).toBeOnTheScreen();
    expect(completed.getByText('Ficha A')).toBeOnTheScreen();
    expect(completed.getByText('A1')).toBeOnTheScreen();
    expect(completed.getByText('12 min')).toBeOnTheScreen();
    expect(completed.getByText('17:38 – 17:50')).toBeOnTheScreen();
    expect(completed.queryByText(/,/)).not.toBeOnTheScreen();
    expect(completed.queryByText('Não concluído')).not.toBeOnTheScreen();
    expect(completed.getByText('Ver treino')).toBeOnTheScreen();

    const incomplete = within(screen.getByTestId(`workout-card-${partial}`));
    expect(incomplete.getByText('Ficha A')).toBeOnTheScreen();
    expect(incomplete.getByText('A2')).toBeOnTheScreen();
    expect(incomplete.getByText('1 min')).toBeOnTheScreen();
    expect(incomplete.getByText('18:18 – 18:19')).toBeOnTheScreen();
    // The tag of the closed workout, in the place of "Feito" (mockup 177, option 1): beside the
    // name, accent on accentTile, with the alert icon; no line under the time bar, no rail.
    const tag = incomplete.getByTestId('workout-status-not-done');
    expect(within(tag).getByText('Não concluído')).toHaveStyle({ color: colors.accent });
    expect(tag).toHaveStyle({ backgroundColor: colors.accentTile });
    expect(
      within(tag).getByTestId('workout-status-icon-alert', { includeHiddenElements: true }),
    ).toBeOnTheScreen();
    expect(incomplete.queryByText('não concluído')).not.toBeOnTheScreen();
    expect(screen.getByTestId(`workout-card-${partial}`)).not.toHaveStyle({ borderLeftWidth: 3 });
    expect(incomplete.queryByText('Feito')).not.toBeOnTheScreen();
    expect(incomplete.getByText('Ver treino')).toBeOnTheScreen();
    // The routines to start are still offered after a workout.
    expect(screen.getByText('Fichas')).toBeOnTheScreen();

    await fireEvent.press(screen.getByTestId(`workout-card-${done}`));
    expect(mockPush).toHaveBeenCalledWith(`/workout/${done}`);
  });

  it('shows the place of the workout in progress and of the ones done today, and nothing for one without', async () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    const place = createPlace(db, 'Smart Fit Centro');
    const withPlace = startTestWorkout(db, {
      routineId,
      now: startedAt - 40 * minute,
      placeId: place.id,
    });
    doSets(db, withPlace, startedAt - 40 * minute);
    finishWorkout(db, withPlace);
    // Older data: a version that allowed two workouts on a day.
    const without = withSecondWorkoutOn(db, '2026-11-30', () =>
      startTestWorkout(db, { routineId, variationIndex: 1, now: startedAt }),
    );
    doSets(db, without, startedAt, 1);
    finishWorkout(db, without);
    await renderWithProviders(<TodayScreen />, { db });

    const placed = within(screen.getByTestId(`workout-card-${withPlace}`));
    expect(placed.getByLabelText('Local: Smart Fit Centro')).toBeOnTheScreen();
    expect(placed.getByText('Smart Fit Centro')).toBeOnTheScreen();
    const plain = within(screen.getByTestId(`workout-card-${without}`));
    expect(plain.queryByLabelText(/^Local:/)).not.toBeOnTheScreen();
    expect(screen.getAllByLabelText(/^Local:/)).toHaveLength(1);
  });

  it('shows the place of the workout in progress under the clock line', async () => {
    jest.setSystemTime(startedAt + 26 * minute);
    const db = seededDb();
    const place = createPlace(db, 'Bluefit Savassi');
    const id = startTestWorkout(db, { now: startedAt, placeId: place.id });
    resetLaunchResumeForTests();
    await renderWithProviders(<TodayScreen />, { db });

    const card = within(screen.getByTestId(`workout-card-${id}`));
    expect(card.getByLabelText('Local: Bluefit Savassi')).toBeOnTheScreen();
    expect(card.getByText('26 min')).toBeOnTheScreen();
  });

  it('shows no place line on any card when no workout has a place', async () => {
    jest.setSystemTime(startedAt + 26 * minute);
    const db = seededDb();
    saveTestRoutine(db);
    startTestWorkout(db, { now: startedAt });
    resetLaunchResumeForTests();
    await renderWithProviders(<TodayScreen />, { db });

    expect(screen.queryByLabelText(/^Local:/)).not.toBeOnTheScreen();
  });

  it('closes a workout left open on an earlier day before showing anything', async () => {
    const db = seededDb();
    saveTestRoutine(db);
    const yesterday = startedAt - day;
    const id = startTestWorkout(db, { now: yesterday });
    doSets(db, id, yesterday, 1);
    await renderWithProviders(<TodayScreen />, { db });

    expect(screen.getByText('1 treino não concluído, de ontem')).toBeOnTheScreen();
    expect(screen.queryByText('Em andamento')).not.toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Continuar treino' })).not.toBeOnTheScreen();
    expect(screen.getByTestId('planned-card')).toHaveStyle({ marginTop: 8 });
    expect(getWorkout(db, id)?.status).toBe('incomplete');
    expect(mockPush).not.toHaveBeenCalled();
  });

  it('warns that a forgotten workout was closed, or discarded when it had no done set', async () => {
    const yesterday = startedAt - day;
    const closedDb = seededDb();
    saveTestRoutine(closedDb);
    doSets(closedDb, startTestWorkout(closedDb, { now: yesterday }), yesterday, 1);
    const closed = await renderWithProviders(<TodayScreen />, { db: closedDb });

    expectWarning('O treino que ficou aberto foi encerrado.');
    await closed.unmount();

    const discardedDb = seededDb();
    saveTestRoutine(discardedDb);
    startTestWorkout(discardedDb, { now: yesterday });
    await renderWithProviders(<TodayScreen />, { db: discardedDb });

    expectWarning('O treino que ficou aberto, sem séries feitas, foi descartado.');
  });

  it('shows no warning when no forgotten workout was closed', async () => {
    const db = seededDb();
    saveTestRoutine(db);
    const id = startTestWorkout(db, { now: startedAt });
    doSets(db, id, startedAt, 1);
    await renderWithProviders(<TodayScreen />, { db });

    expect(screen.queryByTestId('toast')).not.toBeOnTheScreen();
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

    expect(screen.queryByText(/não concluído/i)).not.toBeOnTheScreen();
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

  it('does not read anything when workouts change while the screen is not focused, and reads on focus', async () => {
    const db = seededDb();
    saveTestRoutine(db);
    await renderWithProviders(<TodayScreen />, { db });
    await act(async () => setScreenFocused(false));
    const record = jest.spyOn(planning, 'recordMissedDays');
    const select = jest.spyOn(db, 'select');
    const transaction = jest.spyOn(db, 'transaction');
    startTestWorkout(db, { now: startedAt });
    select.mockClear();
    transaction.mockClear();

    await act(async () => notifyWorkoutsChanged());

    expect(select).not.toHaveBeenCalled();
    expect(transaction).not.toHaveBeenCalled();
    expect(record).not.toHaveBeenCalled();
    expect(screen.queryByText('Em andamento')).not.toBeOnTheScreen();

    await act(async () => setScreenFocused(true));
    expect(record).toHaveBeenCalledTimes(1);
    expect(screen.getByText('Em andamento')).toBeOnTheScreen();
    jest.restoreAllMocks();
  });

  it('reads at once when workouts change while the screen is focused', async () => {
    const db = seededDb();
    saveTestRoutine(db);
    await renderWithProviders(<TodayScreen />, { db });
    expect(screen.queryByText('Em andamento')).not.toBeOnTheScreen();

    startTestWorkout(db, { now: startedAt });
    await act(async () => notifyWorkoutsChanged());

    expect(screen.getByText('Em andamento')).toBeOnTheScreen();
  });

  it('still reads when the app comes back to the front while the screen is not focused', async () => {
    let onChange: (state: AppStateStatus) => void = () => {};
    jest.spyOn(AppState, 'addEventListener').mockImplementation((type, listener) => {
      if (type === 'change') onChange = listener;
      return { remove: jest.fn() };
    });
    const db = seededDb();
    saveTestRoutine(db);
    await renderWithProviders(<TodayScreen />, { db });
    await act(async () => setScreenFocused(false));

    startTestWorkout(db, { now: startedAt });
    await act(async () => onChange('active'));

    expect(screen.getByText('Em andamento')).toBeOnTheScreen();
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
    expect(listErrors(db)[0]).toMatchObject({ message: 'disk full', screen: 'Treinos' });
    consoleError.mockRestore();
  });

  it("writes the estimate of today's card in hours and minutes from an hour", async () => {
    const db = seededDb();
    // 12 sets of 60 s and 11 rests of 600 s: 122 min.
    saveTestRoutine(db, { restSeconds: 600 });
    await renderWithProviders(<TodayScreen />, { db });
    expect(within(screen.getByTestId('planned-card')).getByText('2 h 2 min')).toBeOnTheScreen();
  });
});

const TODAY = '2026-11-30';

/** "Ficha A" (A1 and A2) on Mondays, "Ficha B" on Wednesdays and "Ficha C" on Fridays. */
function saveWeek(db: Db): { a: string; b: string; c: string } {
  const a = saveTestRoutine(db, { recurrence: { type: 'weekdays', weekdays: [1] } });
  const b = saveTestRoutine(db, {
    name: 'Ficha B',
    recurrence: { type: 'weekdays', weekdays: [3] },
    variations: [
      { exercises: [exerciseDraft(db, 'Voador'), exerciseDraft(db, 'Supino reto com halteres')] },
    ],
  });
  const c = saveTestRoutine(db, {
    name: 'Ficha C',
    recurrence: { type: 'weekdays', weekdays: [5] },
    variations: [{ exercises: [exerciseDraft(db, 'Agachamento livre')] }],
  });
  return { a, b, c };
}

function absenceRows(db: Db) {
  return db.select().from(absences).all();
}

describe('TodayScreen with the planning', () => {
  it('shows the routine planned for today in a card, and the others below with their next day', async () => {
    const db = seededDb();
    saveWeek(db);
    await renderWithProviders(<TodayScreen />, { db });

    expect(screen.getByText('Programada para hoje')).toBeOnTheScreen();
    const card = within(screen.getByTestId('planned-card'));
    expect(card.getByText('Ficha A')).toBeOnTheScreen();
    expect(card.getByText('A1')).toBeOnTheScreen();
    expect(card.getByText('4 exercícios')).toBeOnTheScreen();
    const option = listStartOptions(db)[0];
    expect(card.getByText(formatMinutes(option?.estimatedSeconds ?? 0))).toBeOnTheScreen();
    expect(card.queryByText(/cerca de/)).not.toBeOnTheScreen();
    expect(card.getByText('Quadríceps')).toBeOnTheScreen();
    expect(card.getByText('Costas')).toBeOnTheScreen();
    expect(card.getByText('Bíceps')).toBeOnTheScreen();

    expect(screen.getByText('Outras fichas')).toBeOnTheScreen();
    expect(screen.queryByText('Fichas')).not.toBeOnTheScreen();
    expect(screen.queryByTestId(`start-row-${option?.routineId}`)).not.toBeOnTheScreen();
    const rowB = within(screen.getByTestId(`start-row-${listStartOptions(db)[1]?.routineId}`));
    expect(rowB.getByText('Ficha B')).toBeOnTheScreen();
    expect(rowB.getByText('quarta')).toBeOnTheScreen();
    const rowC = within(screen.getByTestId(`start-row-${listStartOptions(db)[2]?.routineId}`));
    expect(rowC.getByText('sexta')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Não fui hoje' })).toBeOnTheScreen();
  });

  it('shows no calendar day on a row of a routine with no known next day', async () => {
    const db = seededDb();
    saveWeek(db);
    saveTestRoutine(db, {
      name: 'Ficha D',
      recurrence: { type: 'weekdays', weekdays: [2] },
      // Starts far in the future: no planned day within the 60 days that are looked at.
      startDate: '2027-06-07',
      variations: [{ exercises: [exerciseDraft(db, 'Voador')] }],
    });
    await renderWithProviders(<TodayScreen />, { db });

    const row = within(screen.getByTestId(`start-row-${listStartOptions(db)[3]?.routineId}`));
    expect(row.getByText('Ficha D')).toBeOnTheScreen();
    expect(row.queryByTestId('next-day')).not.toBeOnTheScreen();
  });

  describe('the order of the other routines (validation point A7)', () => {
    const rowIds = () =>
      screen.getAllByTestId(/^start-row-/).map((row) => String(row.props.testID).slice(10));

    it('lists them by their next planned day, the closest first, not in the order of the routine list', async () => {
      const db = seededDb();
      const { b, c } = saveWeek(db);
      // Last in the routine list, first by day: Tuesday, the day after "today".
      const shoulders = saveTestRoutine(db, {
        name: 'Ombros',
        recurrence: { type: 'weekdays', weekdays: [2] },
        variations: [{ exercises: [exerciseDraft(db, 'Voador')] }],
      });
      await renderWithProviders(<TodayScreen />, { db });

      expect(rowIds()).toEqual([shoulders, b, c]);
    });

    it('keeps the order of the routine list on the same day and leaves a routine with no known day last', async () => {
      const db = seededDb();
      // First in the routine list, but with no planned day within the days that are looked at.
      const arms = saveTestRoutine(db, {
        name: 'Braços',
        recurrence: { type: 'weekdays', weekdays: [2] },
        startDate: '2027-06-07',
        variations: [{ exercises: [exerciseDraft(db, 'Voador')] }],
      });
      const { b, c } = saveWeek(db);
      // On Wednesdays, like "Ficha B", and after it in the routine list.
      const back = saveTestRoutine(db, {
        name: 'Costas',
        recurrence: { type: 'weekdays', weekdays: [3] },
        variations: [{ exercises: [exerciseDraft(db, 'Voador')] }],
      });
      await renderWithProviders(<TodayScreen />, { db });

      expect(rowIds()).toEqual([b, back, c, arms]);
    });

    it('orders the list of a day with no planned routine the same way', async () => {
      const db = seededDb();
      // "Abdômen" on Fridays and "Ficha B" on Wednesdays: nothing on the Monday of the test.
      const abs = saveTestRoutine(db, {
        name: 'Abdômen',
        recurrence: { type: 'weekdays', weekdays: [5] },
        variations: [{ exercises: [exerciseDraft(db, 'Voador')] }],
      });
      const b = saveTestRoutine(db, {
        name: 'Ficha B',
        recurrence: { type: 'weekdays', weekdays: [3] },
        variations: [{ exercises: [exerciseDraft(db, 'Voador')] }],
      });
      await renderWithProviders(<TodayScreen />, { db });

      expect(screen.getByText('Fichas')).toBeOnTheScreen();
      expect(rowIds()).toEqual([b, abs]);
    });
  });

  it('starts the planned routine from "Começar treino"', async () => {
    const db = seededDb();
    const { a } = saveWeek(db);
    await renderWithProviders(<TodayScreen />, { db });

    await fireEvent.press(screen.getByRole('button', { name: 'Começar treino' }));

    expect(mockPush).toHaveBeenCalledWith({
      pathname: '/workout/review',
      params: { routineId: a },
    });
  });

  it('registers an absence from "Não fui hoje", says so, and shows the absence card', async () => {
    const db = seededDb();
    const { a } = saveWeek(db);
    await renderWithProviders(<TodayScreen />, { db });

    await fireEvent.press(screen.getByRole('button', { name: 'Não fui hoje' }));

    expect(absenceRows(db)).toMatchObject([{ date: TODAY, routineId: a, dismissedAt: null }]);
    const toast = within(screen.getByTestId('toast'));
    expect(toast.getByText('Falta registrada')).toBeOnTheScreen();
    expect(toast.getByText('Desfazer')).toBeOnTheScreen();
    expect(screen.queryByText('Programada para hoje')).not.toBeOnTheScreen();
    const card = within(screen.getByTestId('absence-card'));
    expect(card.getByText('Ficha A')).toBeOnTheScreen();
    expect(card.getByText('Ficha A').props.numberOfLines).toBe(2);
    expect(card.getByText('A1')).toBeOnTheScreen();
    expect(card.getByText('Não fui hoje')).toBeOnTheScreen();
    expect(card.getByText('Passou para o próximo dia')).toBeOnTheScreen();
    expect(screen.queryByTestId('planned-card')).not.toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Não fui hoje' })).not.toBeOnTheScreen();
    // Every routine can still be started.
    expect(screen.getByText('Fichas')).toBeOnTheScreen();
    expect(screen.queryByText('Outras fichas')).not.toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Começar Ficha A, variação A1' })).toBeOnTheScreen();
  });

  it('writes the absence once when "Não fui hoje" is pressed twice in a row', async () => {
    const db = seededDb();
    saveWeek(db);
    await renderWithProviders(<TodayScreen />, { db });
    const register = jest.spyOn(planning, 'registerAbsence');
    // Both taps reach the handler of the same render, before the screen shows the absence.
    // The host button's click handler is what a tap calls; both taps use the same render's.
    const { onClick } = screen.getByRole('button', { name: 'Não fui hoje' }).props;
    const tap = () => onClick({ stopPropagation: () => {}, nativeEvent: {} });

    await act(async () => {
      tap();
      tap();
    });

    expect(register).toHaveBeenCalledTimes(1);
    expect(absenceRows(db)).toHaveLength(1);
    register.mockRestore();
  });

  describe('right after an absence is registered or undone', () => {
    // The card of the day changes height, so the rows and the buttons move under the finger: the
    // second tap of a double tap must not act on what took the place of the button.
    let now = 0;
    beforeEach(() => {
      now = 50_000;
      footTime.mockImplementation(() => now);
    });

    const undoOnCard = () =>
      fireEvent.press(
        within(screen.getByTestId('absence-card')).getByRole('button', { name: 'Desfazer falta' }),
      );

    it('ignores a routine of the list 100 ms after "Não fui hoje", then lets it through', async () => {
      const db = seededDb();
      const { b } = saveWeek(db);
      await renderWithProviders(<TodayScreen />, { db });
      await fireEvent.press(screen.getByRole('button', { name: 'Não fui hoje' }));

      now += 100;
      await fireEvent.press(screen.getByRole('button', { name: 'Começar Ficha B' }));
      expect(mockPush).not.toHaveBeenCalled();

      now += ACTION_CHANGE_GUARD_MS - 100;
      await fireEvent.press(screen.getByRole('button', { name: 'Começar Ficha B' }));
      expect(mockPush).toHaveBeenCalledWith({
        pathname: '/workout/review',
        params: { routineId: b },
      });
    });

    it('ignores "Desfazer falta" 100 ms after "Não fui hoje", then lets it through', async () => {
      const db = seededDb();
      saveWeek(db);
      await renderWithProviders(<TodayScreen />, { db });
      await fireEvent.press(screen.getByRole('button', { name: 'Não fui hoje' }));

      now += 100;
      await undoOnCard();
      expect(screen.getByTestId('absence-card')).toBeOnTheScreen();
      expect(absenceRows(db)[0]?.dismissedAt).toBeNull();

      now += ACTION_CHANGE_GUARD_MS - 100;
      await undoOnCard();
      expect(screen.queryByTestId('absence-card')).not.toBeOnTheScreen();
    });

    it('ignores "Começar treino" and "Não fui hoje" 100 ms after the absence is undone', async () => {
      const db = seededDb();
      const { a } = saveWeek(db);
      registerAbsence(db, TODAY, a, TODAY);
      await renderWithProviders(<TodayScreen />, { db });
      await undoOnCard();

      now += 100;
      await fireEvent.press(screen.getByRole('button', { name: 'Começar treino' }));
      await fireEvent.press(screen.getByRole('button', { name: 'Não fui hoje' }));
      expect(mockPush).not.toHaveBeenCalled();
      expect(screen.getByTestId('planned-card')).toBeOnTheScreen();

      now += ACTION_CHANGE_GUARD_MS - 100;
      await fireEvent.press(screen.getByRole('button', { name: 'Começar treino' }));
      expect(mockPush).toHaveBeenCalledTimes(1);
    });

    it('lets the buttons through at once when the screen opens', async () => {
      const db = seededDb();
      saveWeek(db);
      await renderWithProviders(<TodayScreen />, { db });

      await fireEvent.press(screen.getByRole('button', { name: 'Começar Ficha B' }));

      expect(mockPush).toHaveBeenCalledTimes(1);
    });
  });

  it('undoes the absence from the toast', async () => {
    const db = seededDb();
    saveWeek(db);
    await renderWithProviders(<TodayScreen />, { db });
    await fireEvent.press(screen.getByRole('button', { name: 'Não fui hoje' }));

    await fireEvent.press(within(screen.getByTestId('toast')).getByText('Desfazer'));

    expect(absenceRows(db)[0]?.dismissedAt).not.toBeNull();
    expect(screen.queryByTestId('absence-card')).not.toBeOnTheScreen();
    expect(screen.getByTestId('planned-card')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Não fui hoje' })).toBeOnTheScreen();
  });

  it('undoes the absence from the card', async () => {
    const db = seededDb();
    const { a } = saveWeek(db);
    registerAbsence(db, TODAY, a, TODAY);
    await renderWithProviders(<TodayScreen />, { db });

    await fireEvent.press(
      within(screen.getByTestId('absence-card')).getByRole('button', { name: 'Desfazer falta' }),
    );

    expect(absenceRows(db)[0]?.dismissedAt).not.toBeNull();
    expect(screen.queryByTestId('absence-card')).not.toBeOnTheScreen();
    expect(screen.getByTestId('planned-card')).toBeOnTheScreen();
  });

  it('says "Falta desfeita" when the absence is undone from the card and from the toast', async () => {
    const db = seededDb();
    saveWeek(db);
    await renderWithProviders(<TodayScreen />, { db });
    await fireEvent.press(screen.getByRole('button', { name: 'Não fui hoje' }));

    await fireEvent.press(within(screen.getByTestId('toast')).getByText('Desfazer'));

    expect(screen.queryByText('Falta registrada')).not.toBeOnTheScreen();
    expect(screen.getByText('Falta desfeita')).toBeOnTheScreen();
    expect(screen.getByTestId('toast-icon', { includeHiddenElements: true }).props.className).toBe(
      'lucide lucide-check',
    );

    // The card has its own button: register again, then undo from the card.
    await fireEvent.press(screen.getByRole('button', { name: 'Não fui hoje' }));
    expect(screen.getByText('Falta registrada')).toBeOnTheScreen();
    await fireEvent.press(
      within(screen.getByTestId('absence-card')).getByRole('button', { name: 'Desfazer falta' }),
    );

    expect(screen.queryByText('Falta registrada')).not.toBeOnTheScreen();
    expect(screen.getByText('Falta desfeita')).toBeOnTheScreen();
    expect(absenceRows(db).every((row) => row.dismissedAt !== null)).toBe(true);
  });

  it('says nothing when undoing the absence fails', async () => {
    const consoleError = jest.spyOn(console, 'error').mockImplementation(() => {});
    const db = seededDb();
    const { a } = saveWeek(db);
    registerAbsence(db, TODAY, a, TODAY);
    await renderWithProviders(<TodayScreen />, { db });
    const undo = jest.spyOn(planning, 'undoAbsence').mockImplementationOnce(() => {
      throw new Error('disk full');
    });

    await fireEvent.press(
      within(screen.getByTestId('absence-card')).getByRole('button', { name: 'Desfazer falta' }),
    );

    expect(screen.queryByText('Falta desfeita')).not.toBeOnTheScreen();
    expect(listErrors(db)[0]).toMatchObject({ message: 'disk full', action: 'desfazer falta' });
    undo.mockRestore();
    consoleError.mockRestore();
  });

  it('shows a rest day with the next workout when nothing is planned', async () => {
    const db = seededDb();
    saveTestRoutine(db, {
      name: 'Ficha B',
      recurrence: { type: 'weekdays', weekdays: [2, 4] },
    });
    saveTestRoutine(db, {
      name: 'Ficha C',
      recurrence: { type: 'weekdays', weekdays: [3] },
      variations: [{ exercises: [exerciseDraft(db, 'Voador')] }],
    });
    await renderWithProviders(<TodayScreen />, { db });

    const card = within(screen.getByTestId('rest-card'));
    expect(card.getByText('Dia de descanso')).toBeOnTheScreen();
    expect(card.getByText('próximo treino: Ficha B, amanhã')).toBeOnTheScreen();
    // 8 dp under the date, as in every state of the day (mockup 150, D11).
    expect(screen.getByTestId('rest-card')).toHaveStyle({ marginTop: 8 });
    expect(screen.queryByText('Programada para hoje')).not.toBeOnTheScreen();
    expect(screen.getByText('Fichas')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Começar Ficha C' })).toBeOnTheScreen();
  });

  it('shows only the title on a rest day when no routine has a next day', async () => {
    const db = seededDb();
    saveTestRoutine(db, {
      recurrence: { type: 'weekdays', weekdays: [2] },
      startDate: '2027-06-07',
    });
    await renderWithProviders(<TodayScreen />, { db });

    const card = within(screen.getByTestId('rest-card'));
    expect(card.getByText('Dia de descanso')).toBeOnTheScreen();
    expect(card.queryByText(/próximo treino/)).not.toBeOnTheScreen();
  });

  it('hides "Não fui hoje" on a rest day, after a workout today and after an absence', async () => {
    const rest = seededDb();
    saveTestRoutine(rest, { recurrence: { type: 'weekdays', weekdays: [3] } });
    const view = await renderWithProviders(<TodayScreen />, { db: rest });
    expect(screen.getByTestId('rest-card')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Não fui hoje' })).not.toBeOnTheScreen();
    await view.unmount();

    const trained = seededDb();
    const { a } = saveWeek(trained);
    const id = startTestWorkout(trained, { routineId: a, now: startedAt });
    doSets(trained, id, startedAt);
    finishWorkout(trained, id);
    const second = await renderWithProviders(<TodayScreen />, { db: trained });
    expect(screen.getByTestId(`workout-card-${id}`)).toBeOnTheScreen();
    expect(screen.queryByText('Feito hoje')).not.toBeOnTheScreen();
    expect(screen.queryByTestId('planned-card')).not.toBeOnTheScreen();
    expect(screen.queryByTestId('rest-card')).not.toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Não fui hoje' })).not.toBeOnTheScreen();
    await second.unmount();

    const missed = seededDb();
    const week = saveWeek(missed);
    registerAbsence(missed, TODAY, week.a, TODAY);
    await renderWithProviders(<TodayScreen />, { db: missed });
    expect(screen.getByTestId('absence-card')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Não fui hoje' })).not.toBeOnTheScreen();
  });

  it('shows the workout in progress, not the absence, when today has both', async () => {
    const db = seededDb();
    const { a } = saveWeek(db);
    registerAbsence(db, TODAY, a, TODAY);
    startTestWorkout(db, { routineId: a, now: startedAt });
    await renderWithProviders(<TodayScreen />, { db });

    expect(screen.getByText('Em andamento')).toBeOnTheScreen();
    expect(screen.queryByTestId('absence-card')).not.toBeOnTheScreen();
    expect(screen.queryByTestId('planned-card')).not.toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Não fui hoje' })).not.toBeOnTheScreen();
  });

  it('shows the workout done today, not the absence, when today has both', async () => {
    const db = seededDb();
    const { a } = saveWeek(db);
    registerAbsence(db, TODAY, a, TODAY);
    const id = startTestWorkout(db, { routineId: a, now: startedAt });
    doSets(db, id, startedAt);
    finishWorkout(db, id);
    await renderWithProviders(<TodayScreen />, { db });

    expect(screen.getByTestId(`workout-card-${id}`)).toBeOnTheScreen();
    expect(screen.queryByText('Feito hoje')).not.toBeOnTheScreen();
    expect(screen.queryByTestId('absence-card')).not.toBeOnTheScreen();
    expect(screen.queryByTestId('rest-card')).not.toBeOnTheScreen();
  });

  it('keeps the routine rows with their next day, without a play button, after a workout today', async () => {
    const db = seededDb();
    const { a } = saveWeek(db);
    const id = startTestWorkout(db, { routineId: a, now: startedAt });
    doSets(db, id, startedAt);
    finishWorkout(db, id);
    await renderWithProviders(<TodayScreen />, { db });

    expect(screen.getByTestId(`workout-card-${id}`)).toBeOnTheScreen();
    expect(screen.queryByText('Feito hoje')).not.toBeOnTheScreen();
    expect(screen.getByText('Fichas')).toBeOnTheScreen();
    const [first, second, third] = listStartOptions(db);
    const rowA = within(screen.getByTestId(`start-row-${first?.routineId}`));
    expect(rowA.getByTestId('next-day')).toBeOnTheScreen();
    expect(
      within(screen.getByTestId(`start-row-${second?.routineId}`)).getByText('quarta'),
    ).toBeOnTheScreen();
    expect(
      within(screen.getByTestId(`start-row-${third?.routineId}`)).getByText('sexta'),
    ).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: /^Começar / })).not.toBeOnTheScreen();
    expect(screen.queryByTestId('planned-card')).not.toBeOnTheScreen();
  });

  it('records the missed days before showing the plan', async () => {
    const db = seededDb();
    const a = saveTestRoutine(db, {
      recurrence: { type: 'weekdays', weekdays: [1] },
      startDate: '2026-11-23',
    });
    // Planning began a week ago; Monday 23/11 was planned and has no record.
    ensurePlanningSince(db, '2026-11-23');
    expect(absenceRows(db)).toHaveLength(0);
    await renderWithProviders(<TodayScreen />, { db });

    // The missed Monday and the days the engine carried it over, none of them today.
    const rows = absenceRows(db);
    expect(rows[0]).toMatchObject({ date: '2026-11-23', routineId: a, automatic: true });
    expect(rows.every((row) => row.automatic && row.date < TODAY)).toBe(true);
    // Today is still planned for the routine.
    expect(screen.getByTestId('planned-card')).toBeOnTheScreen();
  });

  it('reports the error when registering the absence fails', async () => {
    const consoleError = jest.spyOn(console, 'error').mockImplementation(() => {});
    const db = seededDb();
    saveWeek(db);
    await renderWithProviders(<TodayScreen />, { db });
    jest.spyOn(db, 'transaction').mockImplementationOnce(() => {
      throw new Error('disk full');
    });

    await fireEvent.press(screen.getByRole('button', { name: 'Não fui hoje' }));

    expect(await screen.findByText('Aconteceu um erro')).toBeOnTheScreen();
    expect(listErrors(db)[0]).toMatchObject({ message: 'disk full', screen: 'Treinos' });
    // The button stays, so the user can try again.
    expect(screen.getByRole('button', { name: 'Não fui hoje' })).toBeOnTheScreen();
    consoleError.mockRestore();
  });

  describe('when recording the missed days fails', () => {
    function failRecording() {
      return jest.spyOn(planning, 'recordMissedDays').mockImplementation(() => {
        throw new Error('locked');
      });
    }

    afterEach(() => jest.restoreAllMocks());

    it('reports it once and still shows today', async () => {
      const consoleError = jest.spyOn(console, 'error').mockImplementation(() => {});
      const db = seededDb();
      saveWeek(db);
      failRecording();
      await renderWithProviders(<TodayScreen />, { db });

      expect(await screen.findByText('Aconteceu um erro')).toBeOnTheScreen();
      const errors = listErrors(db);
      expect(errors).toHaveLength(1);
      expect(errors[0]).toMatchObject({
        message: 'locked',
        screen: 'Treinos',
        action: 'registrar faltas',
      });
      expect(screen.getByTestId('planned-card')).toBeOnTheScreen();
      expect(screen.getByText('Outras fichas')).toBeOnTheScreen();
      consoleError.mockRestore();
    });

    it('still goes to the workout in progress on launch', async () => {
      const consoleError = jest.spyOn(console, 'error').mockImplementation(() => {});
      const db = seededDb();
      const id = startTestWorkout(db, { now: startedAt });
      setCurrentPosition(db, id, 1);
      failRecording();
      await renderWithProviders(<TodayScreen />, { db });

      expect(mockPush.mock.calls).toEqual([[`/workout/${id}`], [`/workout/${id}/exercise/1`]]);
      expect(screen.getByText('Em andamento')).toBeOnTheScreen();
      consoleError.mockRestore();
    });

    it('still tells the open workout readers that a forgotten workout was closed', async () => {
      const consoleError = jest.spyOn(console, 'error').mockImplementation(() => {});
      const db = seededDb();
      saveTestRoutine(db);
      const yesterday = startedAt - day;
      const id = startTestWorkout(db, { now: yesterday });
      doSets(db, id, yesterday, 1);
      failRecording();

      await renderWithProviders(
        <>
          <StatusReader id={id} />
          <TodayScreen />
        </>,
        { db },
      );

      expect(getWorkout(db, id)?.status).toBe('incomplete');
      expect(screen.getByTestId('status-reader')).toHaveTextContent('incomplete');
      consoleError.mockRestore();
    });
  });

  describe('closing a forgotten workout comes before recording the missed days', () => {
    /** "Ficha A" planned only on Sundays, from Sunday 29/11, the day before the mockup's Monday. */
    function sundayRoutine(db: Db): string {
      ensurePlanningSince(db, '2026-11-29');
      return saveTestRoutine(db, {
        recurrence: { type: 'weekdays', weekdays: [7] },
        startDate: '2026-11-29',
      });
    }
    const sundayEvening = new Date(2026, 10, 29, 18, 18).getTime();

    it('keeps the workout left open yesterday as not concluded and records no absence for it', async () => {
      const db = seededDb();
      const routineId = sundayRoutine(db);
      const id = startTestWorkout(db, { routineId, now: sundayEvening });
      doSets(db, id, sundayEvening, 1);
      await renderWithProviders(<TodayScreen />, { db });

      expect(getWorkout(db, id)?.status).toBe('incomplete');
      expect(absenceRows(db)).toHaveLength(0);
    });

    it('records yesterday as missed when the forgotten workout had no set done and is discarded', async () => {
      const db = seededDb();
      const routineId = sundayRoutine(db);
      startTestWorkout(db, { routineId, now: sundayEvening });
      await renderWithProviders(<TodayScreen />, { db });

      // Closing came first: with the workout gone, the planned Sunday has no record.
      expect(absenceRows(db)).toMatchObject([{ date: '2026-11-29', routineId, automatic: true }]);
    });
  });
});
