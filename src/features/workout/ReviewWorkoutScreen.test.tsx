import { act, fireEvent, screen, within } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';
import {
  GestureHandlerRootView,
  ScrollView as GestureScrollView,
} from 'react-native-gesture-handler';

import { getCalendarDays, registerAbsence } from '@/db/repositories/planning';
import { savePlaceVariation } from '@/db/repositories/placeRoutines';
import { createPlace, deletePlace, listPlaces, setWorkoutPlace } from '@/db/repositories/places';
import { getRoutineDraft } from '@/db/repositories/routines';
import { listStartOptions } from '@/db/repositories/workoutQueries';
import { deleteWorkout, finishWorkout } from '@/db/repositories/workoutLifecycle';
import { completeSet, getActiveWorkout, getWorkout } from '@/db/repositories/workouts';
import { workouts } from '@/db/schema';
import { todayIsoDate } from '@/domain/dates';
import { formatMinutes } from '@/domain/workouts/estimate';
import { listErrors } from '@/errors/errorLog';
import { finishTestWorkout } from '@/testing/analysisFixtures';
import { deliverPickedIds } from '@/features/exercises/pickerResult';
import { measureLines } from '@/testing/cutText';
import { renderWithProviders } from '@/testing/renderWithProviders';
import { reorder } from '@/testing/reorder';
import { ancestorTypes, layoutEvent, scrollToOf } from '@/testing/scrollViewProbe';
import {
  exerciseDraft,
  exerciseId,
  routineDraft,
  saveTestRoutine,
  seededDb,
} from '@/testing/routineFixtures';
import { expectWarning } from '@/testing/toastAssertions';
import { colors } from '@/theme/tokens';
import { launchTestPastWorkout, startTestWorkout } from '@/testing/workoutFixtures';

import { ACTION_CHANGE_GUARD_MS, footClock } from './useFootGuard';
import * as workoutHook from './useWorkout';
import ReviewWorkoutScreen from './ReviewWorkoutScreen';

const mockPush = jest.fn();
const mockReplace = jest.fn();
const mockBack = jest.fn();
let mockParams: { routineId?: string; date?: string } = {};
jest.mock('expo-router', () => ({
  useRouter: () => mockRouter,
  useLocalSearchParams: () => mockParams,
}));
const mockRouter = { push: mockPush, replace: mockReplace, back: mockBack };

beforeEach(() => {
  mockPush.mockReset();
  mockReplace.mockReset();
  mockBack.mockReset();
  mockParams = {};
});

// The foot buttons ignore presses for a moment after a sheet over them closes. By default the clock
// they read is well past that at every look, so a test may press at once; the tests of the guard
// itself take the clock in their own hands.
let footTime: jest.SpyInstance<number, []>;
beforeEach(() => {
  let tick = 0;
  footTime = jest
    .spyOn(footClock, 'now')
    .mockImplementation(() => (tick += 2 * ACTION_CHANGE_GUARD_MS));
});
afterEach(() => footTime.mockRestore());

// The set drawing is hidden from screen readers, so the queries must look at hidden elements too.
const hidden = { includeHiddenElements: true };

type TestDb = ReturnType<typeof seededDb>;

async function renderReview(db: TestDb, routineId: string, date?: string) {
  mockParams = date === undefined ? { routineId } : { routineId, date };
  return renderWithProviders(
    <GestureHandlerRootView>
      <ReviewWorkoutScreen />
    </GestureHandlerRootView>,
    { db },
  );
}

/** "Ficha C": one variation with one exercise of three sets. */
function saveRoutineC(db: TestDb): string {
  return saveTestRoutine(db, {
    name: 'Ficha C',
    variations: [{ exercises: [exerciseDraft(db, 'Voador')] }],
  });
}

/** "Ficha A" with A1 named "Foco peito" (four exercises) and A2 named "Foco costas" (one). */
function saveNamedRoutineA(db: TestDb, recurrence?: { weekdays: number[] }): string {
  const base = routineDraft(db);
  const [a1, a2] = base.variations;
  if (!a1 || !a2) throw new Error('fixture without variations');
  return saveTestRoutine(db, {
    ...(recurrence
      ? { recurrence: { type: 'weekdays' as const, weekdays: recurrence.weekdays } }
      : {}),
    variations: [
      { ...a1, name: 'Foco peito' },
      { ...a2, name: 'Foco costas' },
    ],
  });
}

function rowOf(name: string) {
  return within(screen.getByTestId(`review-row-${name}`));
}

const LIST = 'review-exercise-list';

/** The exercises on the screen, from the first row to the last. */
function listedNames(): string[] {
  return screen
    .getAllByTestId(/^review-row-/)
    .map((row) => row.props.testID.replace('review-row-', ''));
}

function workoutCount(db: TestDb): number {
  return db.select().from(workouts).all().length;
}

describe('ReviewWorkoutScreen', () => {
  it('opens on the next variation, marked "a da vez", with the exercise count and the estimate', async () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    // A1 was done, so A2 is the one of the day and A1 comes after it.
    const at = new Date(2026, 10, 27, 18).getTime();
    const done = startTestWorkout(db, { routineId, now: at });
    const first = getWorkout(db, done)?.exercises[0]?.sets[0];
    completeSet(db, first?.id ?? '', { kind: 'warmup', loadGrams: 50_000, reps: 10 }, at + 60_000);
    finishWorkout(db, done);
    await renderReview(db, routineId);

    const option = listStartOptions(db)[0];
    expect(screen.getByText('Conferir o treino')).toBeOnTheScreen();
    expect(screen.getByText('Ficha A')).toBeOnTheScreen();
    const a2 = screen.getByRole('button', { name: /A2/ });
    expect(a2).toBeSelected();
    expect(within(a2).getByText('a da vez')).toBeOnTheScreen();
    const a1 = screen.getByRole('button', { name: /A1/ });
    expect(a1).not.toBeSelected();
    expect(within(a1).getByText('próxima')).toBeOnTheScreen();
    expect(screen.getByText('1 exercício')).toBeOnTheScreen();
    expect(screen.getByText(formatMinutes(option?.estimatedSeconds ?? 0))).toBeOnTheScreen();
    expect(screen.queryByText(/cerca de/)).not.toBeOnTheScreen();
    expect(screen.getByText('Agachamento livre')).toBeOnTheScreen();
    expect(screen.queryByText('Leg press 45°')).not.toBeOnTheScreen();
    expect(screen.getByText('O que você mudar aqui vale só para hoje.')).toBeOnTheScreen();
    expect(screen.queryByText(/A ficha não é alterada/)).not.toBeOnTheScreen();
  });

  it('gathers the routine, its variations, the place and the counts in one panel (D3, mockup 142)', async () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    await renderReview(db, routineId);

    // The button says "Trocar"; the screen reader still hears "Trocar ficha".
    const swap = screen.getByRole('button', { name: 'Trocar ficha' });
    expect(within(swap).getByText('Trocar')).toBeOnTheScreen();
    // The place without its "Local" caption.
    expect(screen.queryByText('Local')).not.toBeOnTheScreen();
    // The list has its header with "+ Adicionar", and no button at its end.
    expect(screen.getByText('EXERCÍCIOS')).toBeOnTheScreen();
    const add = screen.getByRole('button', { name: 'Adicionar exercício' });
    expect(within(add).getByText('Adicionar')).toBeOnTheScreen();
    expect(screen.getAllByRole('button', { name: 'Adicionar exercício' })).toHaveLength(1);
    // The time is clean, never "~".
    expect(screen.queryByText(/~/)).not.toBeOnTheScreen();
  });

  it('shows the planned sets of every exercise, with its group and its set drawing', async () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    await renderReview(db, routineId);

    expect(screen.getByText('4 exercícios')).toBeOnTheScreen();
    expect(screen.getByText('23 min')).toBeOnTheScreen();
    const row = rowOf('Leg press 45°');
    expect(row.getByText('Quadríceps')).toBeOnTheScreen();
    expect(row.getByText('1 aquec. + 2 trab.')).toBeOnTheScreen();
    expect(row.getAllByTestId('mini-plate', hidden)).toHaveLength(3);
  });

  it('shows no variation tabs for a routine with one variation', async () => {
    const db = seededDb();
    const routineId = saveRoutineC(db);
    await renderReview(db, routineId);

    expect(screen.getByText('Ficha C')).toBeOnTheScreen();
    expect(screen.getByText('1 exercício')).toBeOnTheScreen();
    expect(screen.queryByText('a da vez')).not.toBeOnTheScreen();
    expect(screen.queryByText('próxima')).not.toBeOnTheScreen();
  });

  it('switches variation and routine, restarting the list', async () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    saveRoutineC(db);
    await renderReview(db, routineId);

    await fireEvent.press(
      screen.getByRole('button', { name: 'Tirar Leg press 45° do treino de hoje' }),
    );
    expect(screen.getByText('3 exercícios')).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: /A2/ }));
    expect(screen.getByText('1 exercício')).toBeOnTheScreen();
    expect(screen.getByText('Agachamento livre')).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: /A1/ }));
    expect(screen.getByText('4 exercícios')).toBeOnTheScreen();
    expect(screen.getByText('Leg press 45°')).toBeOnTheScreen();

    await fireEvent.press(
      screen.getByRole('button', { name: 'Tirar Leg press 45° do treino de hoje' }),
    );
    await fireEvent.press(screen.getByRole('button', { name: 'Trocar ficha' }));
    // The title of the other sheets, and the routine tile of "Outras fichas" (mockup 176, G1).
    expect(screen.getByText('Qual ficha você vai fazer?')).toHaveStyle({ fontSize: 16 });
    const tile = screen.getAllByTestId(/^switch-tile-/)[0];
    expect(StyleSheet.flatten(tile?.props.style)).toMatchObject({
      width: 42,
      borderColor: colors.line1,
      backgroundColor: colors.surface0,
    });
    const current = screen.getByRole('radio', { name: /Ficha A/ });
    expect(current).toBeChecked();
    // The variation is a tag beside the routine name (mockup 140, C4), never written out.
    expect(within(current).getByText('A1')).toBeOnTheScreen();
    expect(within(current).queryByText(/variação/)).not.toBeOnTheScreen();
    const other = screen.getByRole('radio', { name: /Ficha C/ });
    expect(other).not.toBeChecked();
    expect(within(other).queryByText(/variação/)).not.toBeOnTheScreen();

    await fireEvent.press(other);

    expect(screen.queryByText('Qual ficha você vai fazer?')).not.toBeOnTheScreen();
    expect(screen.getByText('Voador')).toBeOnTheScreen();
    expect(screen.getByText('1 exercício')).toBeOnTheScreen();
    expect(screen.queryByText('Leg press 45°')).not.toBeOnTheScreen();

    // Back on Ficha A the list starts over, with the exercise that had been taken out.
    await fireEvent.press(screen.getByRole('button', { name: 'Trocar ficha' }));
    await fireEvent.press(screen.getByRole('radio', { name: /Ficha A/ }));
    expect(screen.getByText('4 exercícios')).toBeOnTheScreen();
  });

  it('tells in the routine sheet when each routine is planned', async () => {
    // Monday, 30/11/2026. Only the clock is faked: timers and microtasks stay real.
    jest.useFakeTimers({
      now: new Date(2026, 10, 30, 18, 52),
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
    try {
      const db = seededDb();
      const routineId = saveTestRoutine(db, { recurrence: { type: 'weekdays', weekdays: [1] } });
      saveTestRoutine(db, {
        name: 'Ficha B',
        recurrence: { type: 'weekdays', weekdays: [2] },
        variations: [
          { exercises: [exerciseDraft(db, 'Voador')] },
          { exercises: [exerciseDraft(db, 'Supino reto com halteres')] },
        ],
      });
      saveTestRoutine(db, {
        name: 'Ficha C',
        recurrence: { type: 'weekdays', weekdays: [4] },
        variations: [{ exercises: [exerciseDraft(db, 'Voador')] }],
      });
      saveTestRoutine(db, {
        name: 'Ficha D',
        recurrence: { type: 'weekdays', weekdays: [2] },
        startDate: '2027-06-07',
        variations: [
          { exercises: [exerciseDraft(db, 'Voador')] },
          { exercises: [exerciseDraft(db, 'Supino reto com halteres')] },
        ],
      });
      await renderReview(db, routineId);

      await fireEvent.press(screen.getByRole('button', { name: 'Trocar ficha' }));

      const sheet = (name: RegExp) => screen.getByRole('radio', { name });
      // The line under the name says the day alone; the variation is the tag beside the name.
      expect(within(sheet(/Ficha A/)).getByText('programada para hoje')).toBeOnTheScreen();
      expect(within(sheet(/Ficha A/)).getByText('A1')).toBeOnTheScreen();
      expect(within(sheet(/Ficha B/)).getByText('programada para amanhã')).toBeOnTheScreen();
      expect(within(sheet(/Ficha B/)).getByText('B1')).toBeOnTheScreen();
      expect(within(sheet(/Ficha C/)).getByText('programada para quinta')).toBeOnTheScreen();
      // No known day: the name and its tag, with no line under them.
      expect(within(sheet(/Ficha D/)).getByText('D1')).toBeOnTheScreen();
      expect(within(sheet(/Ficha D/)).queryByText(/programada/)).not.toBeOnTheScreen();
      expect(screen.queryByText(/variação/)).not.toBeOnTheScreen();
      // A name that leaves no room sends the tag to the line below.
      const title = screen.getByTestId(`switch-title-${routineId}`);
      expect(StyleSheet.flatten(title.props.style).flexWrap).toBe('wrap');
    } finally {
      jest.useRealTimers();
    }
  });

  it('lists the routines in the sheet by their next planned day, like "Outras fichas" (point 5)', async () => {
    // Monday, 30/11/2026. Only the clock is faked: timers and microtasks stay real.
    jest.useFakeTimers({
      now: new Date(2026, 10, 30, 18, 52),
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
    try {
      const db = seededDb();
      const routineId = saveTestRoutine(db, { recurrence: { type: 'weekdays', weekdays: [1] } });
      const only = (name: string, weekdays: number[], startDate?: string) =>
        saveTestRoutine(db, {
          name,
          recurrence: { type: 'weekdays', weekdays },
          ...(startDate ? { startDate } : {}),
          variations: [{ exercises: [exerciseDraft(db, 'Voador')] }],
        });
      only('Ficha B', [4]);
      only('Ficha C', [2], '2027-06-07');
      only('Ficha Z', [2]);
      await renderReview(db, routineId);

      await fireEvent.press(screen.getByRole('button', { name: 'Trocar ficha' }));

      // Today, tomorrow, Thursday, then the one with no known day; not alphabetical.
      const names = screen
        .getAllByRole('radio')
        .map((row) => within(row).getAllByText(/^Ficha /)[0]?.props.children);
      expect(names).toEqual(['Ficha A', 'Ficha Z', 'Ficha B', 'Ficha C']);
    } finally {
      jest.useRealTimers();
    }
  });

  it('shows the variation names on the review tabs, with "a da vez" and "próxima"', async () => {
    const db = seededDb();
    const routineId = saveNamedRoutineA(db);
    await renderReview(db, routineId);

    const peito = screen.getByRole('button', { name: /Foco peito/ });
    expect(peito).toBeSelected();
    expect(within(peito).getByText('a da vez')).toBeOnTheScreen();
    const costas = screen.getByRole('button', { name: /Foco costas/ });
    expect(costas).not.toBeSelected();
    expect(within(costas).getByText('próxima')).toBeOnTheScreen();
    expect(screen.queryByText('A1')).not.toBeOnTheScreen();
    expect(screen.queryByText('A2')).not.toBeOnTheScreen();

    await fireEvent.press(costas);
    expect(costas).toBeSelected();
    expect(screen.getByText('1 exercício')).toBeOnTheScreen();
  });

  it('lays the tabs out in a row that scrolls sideways, each tab with a minimum width', async () => {
    const db = seededDb();
    const routineId = saveNamedRoutineA(db);
    await renderReview(db, routineId);

    const row = screen.getByTestId('review-tabs');
    expect(row.props.horizontal).toBe(true);
    expect(StyleSheet.flatten(row.props.contentContainerStyle)).toMatchObject({ flexGrow: 1 });
    const tab = StyleSheet.flatten(screen.getByRole('button', { name: /Foco peito/ }).props.style);
    expect(tab).toMatchObject({ flexGrow: 1, minWidth: 140 });
    // One line each: a long name scrolls instead of wrapping.
    expect(screen.getByText('Foco peito').props.numberOfLines).toBe(1);
  });

  it('lays the tabs in the scroll view of gesture handler, so a sideways drag is not taken by the list', async () => {
    const db = seededDb();
    await renderReview(db, saveNamedRoutineA(db));

    expect(ancestorTypes('review-tabs')).toContain(GestureScrollView);
  });

  it('scrolls the tab of the variation chosen into view', async () => {
    const db = seededDb();
    await renderReview(db, saveNamedRoutineA(db));
    await fireEvent(screen.getByTestId('review-tabs'), 'layout', layoutEvent(0, 300));
    const peito = screen.getByRole('button', { name: /Foco peito/ });
    const costas = screen.getByRole('button', { name: /Foco costas/ });
    await fireEvent(peito, 'layout', layoutEvent(0, 140));
    await fireEvent(costas, 'layout', layoutEvent(148, 140));
    const scrollTo = scrollToOf('review-tabs');
    scrollTo.mockClear();

    await fireEvent.press(costas);

    // Centred on the tab: 148 + 140 / 2 - 300 / 2 = 68.
    expect(scrollTo).toHaveBeenLastCalledWith({ x: 68, animated: true });
  });

  it('shows the names on the tabs in launch mode too, without the hints', async () => {
    const db = seededDb();
    const routineId = saveNamedRoutineA(db);
    await renderReview(db, routineId, '2026-11-25');

    expect(screen.getByRole('button', { name: 'Foco peito' })).toBeSelected();
    expect(screen.getByRole('button', { name: 'Foco costas' })).not.toBeSelected();
    expect(screen.queryByText('a da vez')).not.toBeOnTheScreen();
    expect(screen.queryByText('próxima')).not.toBeOnTheScreen();
  });

  it('keeps the names of the new routine on the tabs after switching routine in the sheet', async () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    saveTestRoutine(db, {
      name: 'Ficha B',
      variations: [
        { name: 'Foco peito', exercises: [exerciseDraft(db, 'Voador')] },
        { exercises: [exerciseDraft(db, 'Supino reto com halteres')] },
      ],
    });
    await renderReview(db, routineId);

    await fireEvent.press(screen.getByRole('button', { name: 'Trocar ficha' }));
    await fireEvent.press(screen.getByRole('radio', { name: /Ficha B/ }));

    expect(screen.getByRole('button', { name: /Foco peito/ })).toBeSelected();
    expect(screen.getByRole('button', { name: /B2/ })).not.toBeSelected();
  });

  it('tags the routine of the sheet with the name of its variation: "Foco peito"', async () => {
    // Monday, 30/11/2026. Only the clock is faked: timers and microtasks stay real.
    jest.useFakeTimers({
      now: new Date(2026, 10, 30, 18, 52),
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
    try {
      const db = seededDb();
      const routineId = saveNamedRoutineA(db, { weekdays: [1] });
      saveTestRoutine(db, {
        name: 'Ficha B',
        recurrence: { type: 'weekdays', weekdays: [2] },
        variations: [
          { exercises: [exerciseDraft(db, 'Voador')] },
          { exercises: [exerciseDraft(db, 'Supino reto com halteres')] },
        ],
      });
      saveTestRoutine(db, {
        name: 'Ficha D',
        recurrence: { type: 'weekdays', weekdays: [2] },
        startDate: '2027-06-07',
        variations: [
          { name: 'Pernas', exercises: [exerciseDraft(db, 'Voador')] },
          { exercises: [exerciseDraft(db, 'Supino reto com halteres')] },
        ],
      });
      // One variation only: its name shows when the user gave it one, and not otherwise.
      saveTestRoutine(db, {
        name: 'Ficha E',
        recurrence: { type: 'weekdays', weekdays: [2] },
        variations: [{ name: 'Costas', exercises: [exerciseDraft(db, 'Voador')] }],
      });
      saveTestRoutine(db, {
        name: 'Ficha F',
        recurrence: { type: 'weekdays', weekdays: [2] },
        variations: [{ exercises: [exerciseDraft(db, 'Voador')] }],
      });
      await renderReview(db, routineId);

      await fireEvent.press(screen.getByRole('button', { name: 'Trocar ficha' }));

      const sheet = (name: RegExp) => screen.getByRole('radio', { name });
      // The day is the planner's (one workout a day); what matters here is the name after it.
      expect(within(sheet(/Ficha E/)).getByText(/^programada para [^,]+$/)).toBeOnTheScreen();
      expect(within(sheet(/Ficha E/)).getByText('Costas')).toBeOnTheScreen();
      expect(within(sheet(/Ficha F/)).getByText(/^programada para [^,]+$/)).toBeOnTheScreen();
      expect(within(sheet(/Ficha F/)).getAllByText(/./)).toHaveLength(2);
      expect(within(sheet(/Ficha A/)).getByText('programada para hoje')).toBeOnTheScreen();
      expect(within(sheet(/Ficha A/)).getByText('Foco peito')).toBeOnTheScreen();
      expect(within(sheet(/Ficha B/)).getByText('programada para amanhã')).toBeOnTheScreen();
      expect(within(sheet(/Ficha B/)).getByText('B1')).toBeOnTheScreen();
      // No known day: the name and its tag.
      expect(within(sheet(/Ficha D/)).getByText('Pernas')).toBeOnTheScreen();
      expect(screen.queryByText(/variação/)).not.toBeOnTheScreen();
    } finally {
      jest.useRealTimers();
    }
  });

  it('closes the routine sheet without changing anything from "Cancelar"', async () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    saveRoutineC(db);
    await renderReview(db, routineId);

    await fireEvent.press(screen.getByRole('button', { name: 'Trocar ficha' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Cancelar' }));

    expect(screen.queryByText('Qual ficha você vai fazer?')).not.toBeOnTheScreen();
    expect(screen.getByText('Ficha A')).toBeOnTheScreen();
    expect(screen.getByText('4 exercícios')).toBeOnTheScreen();
  });

  it('updates the count and the estimate when an exercise is removed', async () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    await renderReview(db, routineId);
    expect(screen.getByText('23 min')).toBeOnTheScreen();

    await fireEvent.press(
      screen.getByRole('button', { name: 'Tirar Rosca direta com barra do treino de hoje' }),
    );

    expect(screen.getByText('3 exercícios')).toBeOnTheScreen();
    // 9 sets: 9 minutes of sets and 8 of rest.
    expect(screen.getByText('17 min')).toBeOnTheScreen();
    expect(screen.queryByText('Rosca direta com barra')).not.toBeOnTheScreen();
  });

  it('disables "Iniciar treino" with no exercise left', async () => {
    const db = seededDb();
    const routineId = saveRoutineC(db);
    await renderReview(db, routineId);
    expect(screen.getByRole('button', { name: 'Iniciar treino' })).toBeEnabled();

    await fireEvent.press(screen.getByRole('button', { name: 'Tirar Voador do treino de hoje' }));

    expect(screen.getByText('0 exercícios')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Iniciar treino' })).toBeDisabled();
    await fireEvent.press(screen.getByRole('button', { name: 'Iniciar treino' }));
    expect(workoutCount(db)).toBe(0);
  });

  it('swaps an exercise through the picker, leaving out the ones already listed', async () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    await renderReview(db, routineId);

    await fireEvent.press(screen.getByRole('button', { name: 'Trocar Leg press 45°' }));

    const listed = [
      'Leg press 45°',
      'Remada curvada com barra',
      'Puxada alta pela frente',
      'Rosca direta com barra',
    ].map((name) => exerciseId(db, name));
    expect(mockPush).toHaveBeenCalledWith({
      pathname: '/pick-exercise',
      params: { mode: 'single', exclude: listed.join(',') },
    });

    await act(async () => deliverPickedIds([exerciseId(db, 'Voador')]));

    expect(screen.queryByText('Leg press 45°')).not.toBeOnTheScreen();
    const row = rowOf('Voador');
    expect(row.getByText('1 aquec. + 2 trab.')).toBeOnTheScreen();
    expect(screen.getByText('4 exercícios')).toBeOnTheScreen();
  });

  it('adds exercises through the picker with two work sets each', async () => {
    const db = seededDb();
    const routineId = saveRoutineC(db);
    await renderReview(db, routineId);

    await fireEvent.press(screen.getByRole('button', { name: 'Adicionar exercício' }));

    expect(mockPush).toHaveBeenCalledWith({
      pathname: '/pick-exercise',
      params: { mode: 'multiple', exclude: exerciseId(db, 'Voador') },
    });

    await act(async () =>
      deliverPickedIds([
        exerciseId(db, 'Remada curvada com barra'),
        exerciseId(db, 'Agachamento livre'),
      ]),
    );

    expect(screen.getByText('3 exercícios')).toBeOnTheScreen();
    expect(rowOf('Remada curvada com barra').getByText('2 trab.')).toBeOnTheScreen();
    expect(rowOf('Agachamento livre').getAllByTestId('mini-plate', hidden)).toHaveLength(2);
  });

  it('starts the workout with what is on screen and goes to its first exercise', async () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    await renderReview(db, routineId);
    await fireEvent.press(
      screen.getByRole('button', { name: 'Tirar Remada curvada com barra do treino de hoje' }),
    );
    await fireEvent.press(screen.getByRole('button', { name: 'Trocar Leg press 45°' }));
    await act(async () => deliverPickedIds([exerciseId(db, 'Voador')]));

    await fireEvent.press(screen.getByRole('button', { name: 'Iniciar treino' }));

    const started = getActiveWorkout(db);
    expect(started).not.toBeNull();
    expect(started?.routineName).toBe('Ficha A');
    expect(started?.variationIndex).toBe(0);
    expect(started?.exercises.map((item) => item.exerciseName)).toEqual([
      'Voador',
      'Puxada alta pela frente',
      'Rosca direta com barra',
    ]);
    expect(started?.exercises[0]).toMatchObject({ originalExerciseName: 'Leg press 45°' });
    expect(started?.exercises[1]?.originalExerciseName).toBeNull();
    expect(started?.exercises[0]?.sets.map((set) => set.plannedLoadGrams)).toEqual([
      null,
      null,
      null,
    ]);
    expect(started?.exercises[1]?.sets.map((set) => set.plannedLoadGrams)).toEqual([
      20000, 80000, 80000,
    ]);
    expect(mockReplace).toHaveBeenCalledWith(`/workout/${started?.id}`);
    expect(mockPush).toHaveBeenLastCalledWith(`/workout/${started?.id}/exercise/0`);
  });

  it('starts one workout when "Iniciar treino" is pressed twice', async () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    await renderReview(db, routineId);
    const start = screen.getByRole('button', { name: 'Iniciar treino' });

    await fireEvent.press(start);
    await fireEvent.press(start);

    expect(workoutCount(db)).toBe(1);
    expect(mockReplace).toHaveBeenCalledTimes(1);
    expect(mockPush).toHaveBeenCalledTimes(1);
    expect(screen.queryByText('Já existe um treino em andamento.')).not.toBeOnTheScreen();
    expect(listErrors(db)).toHaveLength(0);
  });

  it('shows the message of a rule broken at the start and lets the user try again', async () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    const other = startTestWorkout(db, { routineId });
    await renderReview(db, routineId);

    await fireEvent.press(screen.getByRole('button', { name: 'Iniciar treino' }));

    expect(await screen.findByText('Já existe um treino em andamento.')).toBeOnTheScreen();
    expectWarning('Já existe um treino em andamento.');
    expect(mockReplace).not.toHaveBeenCalled();
    expect(listErrors(db)).toHaveLength(0);

    finishWorkout(db, other);
    await fireEvent.press(screen.getByRole('button', { name: 'Iniciar treino' }));
    expect(mockReplace).toHaveBeenCalledTimes(1);
  });

  it('refuses a second workout on the same day with its message, and lets the user try again', async () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    const first = startTestWorkout(db, { routineId });
    const [set] = getWorkout(db, first)?.exercises.flatMap((item) => item.sets) ?? [];
    completeSet(db, set?.id ?? '', { kind: 'warmup', loadGrams: 20_000, reps: 12 });
    finishWorkout(db, first);
    await renderReview(db, routineId);

    await fireEvent.press(screen.getByRole('button', { name: 'Iniciar treino' }));

    expect(await screen.findByText('Você já fez um treino hoje.')).toBeOnTheScreen();
    expect(mockReplace).not.toHaveBeenCalled();
    expect(listErrors(db)).toHaveLength(0);
    expect(workoutCount(db)).toBe(1);

    deleteWorkout(db, first);
    await fireEvent.press(screen.getByRole('button', { name: 'Iniciar treino' }));
    expect(mockReplace).toHaveBeenCalledTimes(1);
    expect(workoutCount(db)).toBe(1);
  });

  it('shows a rule broken on "Iniciar treino" as an aviso and starts once with two presses', async () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    const first = startTestWorkout(db, { routineId });
    const [set] = getWorkout(db, first)?.exercises.flatMap((item) => item.sets) ?? [];
    completeSet(db, set?.id ?? '', { kind: 'warmup', loadGrams: 20_000, reps: 12 });
    finishWorkout(db, first);
    await renderReview(db, routineId);
    const start = screen.getByRole('button', { name: 'Iniciar treino' });

    await fireEvent.press(start);

    expectWarning('Você já fez um treino hoje.');
    expect(mockReplace).not.toHaveBeenCalled();
    expect(listErrors(db)).toHaveLength(0);

    // The guard went back down with the refusal: the day is free again, and two presses start one.
    deleteWorkout(db, first);
    await fireEvent.press(start);
    await fireEvent.press(start);

    expect(workoutCount(db)).toBe(1);
    expect(mockReplace).toHaveBeenCalledTimes(1);
    expect(mockPush).toHaveBeenCalledTimes(1);
    expect(listErrors(db)).toHaveLength(0);
  });

  it('keeps the guard once the workout exists, even if telling the other screens fails', async () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    jest.spyOn(workoutHook, 'notifyWorkoutsChanged').mockImplementationOnce(() => {
      throw new Error('listener failed');
    });
    await renderReview(db, routineId);
    const start = screen.getByRole('button', { name: 'Iniciar treino' });

    await expect(fireEvent.press(start)).rejects.toThrow('listener failed');
    await fireEvent.press(start);

    expect(workoutCount(db)).toBe(1);
    expect(screen.queryByText('Já existe um treino em andamento.')).not.toBeOnTheScreen();
    expect(listErrors(db)).toHaveLength(0);
    jest.restoreAllMocks();
  });

  it('reports an unexpected error at the start', async () => {
    const consoleError = jest.spyOn(console, 'error').mockImplementation(() => {});
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    await renderReview(db, routineId);
    jest.spyOn(db, 'transaction').mockImplementationOnce(() => {
      throw new Error('disk full');
    });

    await fireEvent.press(screen.getByRole('button', { name: 'Iniciar treino' }));

    expect(await screen.findByText('Aconteceu um erro')).toBeOnTheScreen();
    expect(listErrors(db)[0]).toMatchObject({ message: 'disk full', screen: 'Conferir o treino' });
    expect(mockReplace).not.toHaveBeenCalled();
    consoleError.mockRestore();
  });

  it('leaves the routine untouched', async () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    const before = getRoutineDraft(db, routineId)?.draft;
    await renderReview(db, routineId);

    await fireEvent.press(
      screen.getByRole('button', { name: 'Tirar Leg press 45° do treino de hoje' }),
    );
    await fireEvent.press(screen.getByRole('button', { name: 'Trocar Remada curvada com barra' }));
    await act(async () => deliverPickedIds([exerciseId(db, 'Voador')]));
    await fireEvent.press(screen.getByRole('button', { name: 'Iniciar treino' }));

    // Starting a workout marks the routine as used; its content is what must stay.
    expect(getRoutineDraft(db, routineId)?.draft).toEqual(before);
  });

  it('writes nothing when the user goes back', async () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    const before = getRoutineDraft(db, routineId)?.draft;
    await renderReview(db, routineId);
    await fireEvent.press(
      screen.getByRole('button', { name: 'Tirar Leg press 45° do treino de hoje' }),
    );

    await fireEvent.press(screen.getByRole('button', { name: 'Voltar' }));

    expect(mockBack).toHaveBeenCalledTimes(1);
    expect(screen.queryByText('Sair sem salvar?')).not.toBeOnTheScreen();
    expect(workoutCount(db)).toBe(0);
    // Starting a workout marks the routine as used; its content is what must stay.
    expect(getRoutineDraft(db, routineId)?.draft).toEqual(before);
  });

  it('reports and goes back when the routine does not exist', async () => {
    const consoleError = jest.spyOn(console, 'error').mockImplementation(() => {});
    const db = seededDb();
    await renderReview(db, 'missing');

    expect(await screen.findByText('Aconteceu um erro')).toBeOnTheScreen();
    expect(listErrors(db)[0]).toMatchObject({ screen: 'Conferir o treino' });
    expect(mockBack).toHaveBeenCalled();
    consoleError.mockRestore();
  });

  it('writes an estimate of an hour or more in hours and minutes', async () => {
    const db = seededDb();
    // 12 sets of 60 s and 11 rests of 600 s: 122 min.
    const routineId = saveTestRoutine(db, { restSeconds: 600 });
    await renderReview(db, routineId);
    expect(screen.getByText('2 h 2 min')).toBeOnTheScreen();
  });
});

describe('ReviewWorkoutScreen dragging the exercises', () => {
  const MOVED = [
    'Remada curvada com barra',
    'Puxada alta pela frente',
    'Leg press 45°',
    'Rosca direta com barra',
  ];

  it('shows a drag handle on each row: "Arrastar Leg press 45°"', async () => {
    const db = seededDb();
    await renderReview(db, saveTestRoutine(db));

    expect(
      rowOf('Leg press 45°').getByRole('button', { name: 'Arrastar Leg press 45°' }),
    ).toBeOnTheScreen();
    expect(screen.getAllByRole('button', { name: /^Arrastar / })).toHaveLength(4);
  });

  it('reorders the rows on the screen when the list reports a drop', async () => {
    const db = seededDb();
    await renderReview(db, saveTestRoutine(db));

    await reorder(LIST, 0, 2);

    expect(listedNames()).toEqual(MOVED);
    expect(workoutCount(db)).toBe(0);
  });

  it('starts the workout in the order the exercises were dragged to', async () => {
    const db = seededDb();
    await renderReview(db, saveTestRoutine(db));
    await reorder(LIST, 0, 2);

    await fireEvent.press(screen.getByRole('button', { name: 'Iniciar treino' }));

    const started = getActiveWorkout(db);
    expect(started?.exercises.map((item) => item.exerciseName)).toEqual(MOVED);
    expect(started?.exercises[2]?.sets).toHaveLength(3);
  });

  it('launches a past workout in the dragged order', async () => {
    const db = seededDb();
    await renderReview(db, saveTestRoutine(db), '2026-11-20');
    await reorder(LIST, 3, 0);

    await fireEvent.press(screen.getByRole('button', { name: 'Lançar treino' }));

    const [row] = db.select().from(workouts).all();
    expect(getWorkout(db, row?.id ?? '')?.exercises.map((item) => item.exerciseName)).toEqual([
      'Rosca direta com barra',
      'Leg press 45°',
      'Remada curvada com barra',
      'Puxada alta pela frente',
    ]);
  });

  it('swaps the right exercise after a move', async () => {
    const db = seededDb();
    await renderReview(db, saveTestRoutine(db));
    await reorder(LIST, 0, 2);

    await fireEvent.press(screen.getByRole('button', { name: 'Trocar Leg press 45°' }));
    await act(async () => deliverPickedIds([exerciseId(db, 'Voador')]));

    expect(listedNames()).toEqual([
      'Remada curvada com barra',
      'Puxada alta pela frente',
      'Voador',
      'Rosca direta com barra',
    ]);
    await fireEvent.press(screen.getByRole('button', { name: 'Iniciar treino' }));
    const started = getActiveWorkout(db);
    expect(started?.exercises.map((item) => item.exerciseName)).toEqual([
      'Remada curvada com barra',
      'Puxada alta pela frente',
      'Voador',
      'Rosca direta com barra',
    ]);
    expect(started?.exercises[2]?.originalExerciseName).toBe('Leg press 45°');
  });

  it('takes out the right exercise after a move', async () => {
    const db = seededDb();
    await renderReview(db, saveTestRoutine(db));
    await reorder(LIST, 0, 2);

    await fireEvent.press(
      screen.getByRole('button', { name: 'Tirar Leg press 45° do treino de hoje' }),
    );

    expect(listedNames()).toEqual([
      'Remada curvada com barra',
      'Puxada alta pela frente',
      'Rosca direta com barra',
    ]);
  });

  it('starts the list over in the ficha order when the variation is changed', async () => {
    const db = seededDb();
    await renderReview(db, saveTestRoutine(db));
    await reorder(LIST, 0, 2);

    await fireEvent.press(screen.getByRole('button', { name: /A2/ }));
    await fireEvent.press(screen.getByRole('button', { name: /A1/ }));

    expect(listedNames()).toEqual([
      'Leg press 45°',
      'Remada curvada com barra',
      'Puxada alta pela frente',
      'Rosca direta com barra',
    ]);
  });

  it('keeps the header and the add button around the list', async () => {
    const db = seededDb();
    await renderReview(db, saveTestRoutine(db));

    expect(screen.getByTestId(LIST)).toBeOnTheScreen();
    expect(screen.getByText('Ficha A')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Adicionar exercício' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Iniciar treino' })).toBeOnTheScreen();
  });
});

describe('ReviewWorkoutScreen launching a workout for a past day', () => {
  /** A Wednesday, long past: the workout is launched afterwards, whatever day the tests run. */
  const DAY = '2026-11-25';

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('enters launch mode with a date: title, date line, no estimate, note and "Lançar treino"', async () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    await renderReview(db, routineId, DAY);

    // The title of the bar and the label of the button.
    expect(screen.getAllByText('Lançar treino')).toHaveLength(2);
    expect(screen.queryByText('Conferir o treino')).not.toBeOnTheScreen();
    expect(screen.getByText('quarta, 25 de novembro')).toBeOnTheScreen();
    expect(screen.getByText('Ficha A')).toBeOnTheScreen();
    expect(screen.getByText('4 exercícios')).toBeOnTheScreen();
    expect(screen.queryByText(/\d+ min/)).not.toBeOnTheScreen();
    expect(
      screen.getByText(
        'O treino é criado sem horário. Depois você preenche as séries e, se quiser, o início e o fim.',
      ),
    ).toBeOnTheScreen();
    expect(screen.queryByText('O que você mudar aqui vale só para hoje.')).not.toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Lançar treino' })).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Iniciar treino' })).not.toBeOnTheScreen();
    expect(workoutCount(db)).toBe(0);
  });

  it('shows the variation tabs without "a da vez" and "próxima", on the variation of the day', async () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    const at = new Date(2026, 10, 20, 18).getTime();
    const done = startTestWorkout(db, { routineId, now: at });
    const first = getWorkout(db, done)?.exercises[0]?.sets[0];
    completeSet(db, first?.id ?? '', { kind: 'warmup', loadGrams: 50_000, reps: 10 }, at + 60_000);
    finishWorkout(db, done);
    await renderReview(db, routineId, DAY);

    // A1 was done, so A2 is the one of the day.
    expect(screen.getByRole('button', { name: /A2/ })).toBeSelected();
    expect(screen.getByRole('button', { name: /A1/ })).not.toBeSelected();
    expect(screen.queryByText('a da vez')).not.toBeOnTheScreen();
    expect(screen.queryByText('próxima')).not.toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: /A1/ }));
    expect(screen.getByText('4 exercícios')).toBeOnTheScreen();
  });

  it('opens the variation that was due on that day, not the one due today', async () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    const doneOn = (day: number, variationIndex: number) => {
      const at = new Date(2026, 10, day, 18).getTime();
      const id = startTestWorkout(db, { routineId, variationIndex, now: at });
      const first = getWorkout(db, id)?.exercises[0]?.sets[0];
      completeSet(
        db,
        first?.id ?? '',
        { kind: 'warmup', loadGrams: 50_000, reps: 10 },
        at + 60_000,
      );
      finishWorkout(db, id);
    };
    doneOn(20, 0);
    // A later workout makes A1 the one due today, but not the one due on the 25th.
    doneOn(27, 1);
    await renderReview(db, routineId, DAY);

    expect(screen.getByRole('button', { name: /A2/ })).toBeSelected();
    expect(screen.getByRole('button', { name: /A1/ })).not.toBeSelected();
  });

  it('opens the first variation for a day before every workout of the routine', async () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    const at = new Date(2026, 10, 20, 18).getTime();
    const id = startTestWorkout(db, { routineId, now: at });
    const first = getWorkout(db, id)?.exercises[0]?.sets[0];
    completeSet(db, first?.id ?? '', { kind: 'warmup', loadGrams: 50_000, reps: 10 }, at + 60_000);
    finishWorkout(db, id);
    await renderReview(db, routineId, '2026-11-18');

    expect(screen.getByRole('button', { name: /A1/ })).toBeSelected();
  });

  it('keeps the variation due today for the normal review', async () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    const at = new Date(2026, 10, 20, 18).getTime();
    const id = startTestWorkout(db, { routineId, now: at });
    const first = getWorkout(db, id)?.exercises[0]?.sets[0];
    completeSet(db, first?.id ?? '', { kind: 'warmup', loadGrams: 50_000, reps: 10 }, at + 60_000);
    finishWorkout(db, id);
    await renderReview(db, routineId);

    expect(screen.getByRole('button', { name: /A2/ })).toBeSelected();
  });

  it('does not say "de hoje" on the button that takes an exercise out in launch mode', async () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    await renderReview(db, routineId, DAY);

    expect(
      screen.getByRole('button', { name: 'Tirar Leg press 45° deste treino' }),
    ).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: /do treino de hoje/ })).not.toBeOnTheScreen();
  });

  it('creates the workout on that day and opens it, once even with two presses', async () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    const notify = jest.spyOn(workoutHook, 'notifyWorkoutsChanged');
    await renderReview(db, routineId, DAY);
    await fireEvent.press(
      screen.getByRole('button', { name: 'Tirar Remada curvada com barra deste treino' }),
    );
    const launch = screen.getByRole('button', { name: 'Lançar treino' });

    await fireEvent.press(launch);
    await fireEvent.press(launch);

    expect(workoutCount(db)).toBe(1);
    const [row] = db.select().from(workouts).all();
    const created = getWorkout(db, row?.id ?? '');
    expect(created).toMatchObject({
      date: DAY,
      status: 'incomplete',
      timesKnown: false,
      pastEntry: true,
      routineName: 'Ficha A',
    });
    expect(created?.exercises.map((item) => item.exerciseName)).toEqual([
      'Leg press 45°',
      'Puxada alta pela frente',
      'Rosca direta com barra',
    ]);
    expect(
      created?.exercises.flatMap((item) => item.sets).every((set) => set.completedAt === null),
    ).toBe(true);
    expect(mockReplace).toHaveBeenCalledTimes(1);
    expect(mockReplace).toHaveBeenCalledWith(`/workout/${created?.id}`);
    expect(mockPush).not.toHaveBeenCalled();
    expect(notify).toHaveBeenCalledTimes(1);
    expect(listErrors(db)).toHaveLength(0);
  });

  it('says "Treino lançado" after launching a past workout, and nothing after "Iniciar treino"', async () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    const launching = await renderReview(db, routineId, DAY);
    await fireEvent.press(screen.getByRole('button', { name: 'Lançar treino' }));

    expect(mockReplace).toHaveBeenCalledTimes(1);
    expect(screen.getByText('Treino lançado')).toBeOnTheScreen();
    expect(screen.getByTestId('toast-icon', { includeHiddenElements: true }).props.className).toBe(
      'lucide lucide-check',
    );
    await launching.unmount();

    const startingDb = seededDb();
    const startingRoutine = saveTestRoutine(startingDb);
    await renderReview(startingDb, startingRoutine);
    await fireEvent.press(screen.getByRole('button', { name: 'Iniciar treino' }));

    expect(getActiveWorkout(startingDb)).not.toBeNull();
    expect(screen.queryByTestId('toast')).not.toBeOnTheScreen();
  });

  it('says nothing when launching a past workout fails', async () => {
    const consoleError = jest.spyOn(console, 'error').mockImplementation(() => {});
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    await renderReview(db, routineId, DAY);
    jest.spyOn(db, 'transaction').mockImplementationOnce(() => {
      throw new Error('disk full');
    });

    await fireEvent.press(screen.getByRole('button', { name: 'Lançar treino' }));

    expect(screen.queryByText('Treino lançado')).not.toBeOnTheScreen();
    expect(mockReplace).not.toHaveBeenCalled();
    consoleError.mockRestore();
  });

  it('dismisses the absence of that day', async () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    registerAbsence(db, DAY, routineId, todayIsoDate());
    await renderReview(db, routineId, DAY);

    await fireEvent.press(screen.getByRole('button', { name: 'Lançar treino' }));

    const [day] = getCalendarDays(db, DAY, DAY, todayIsoDate());
    expect(day?.entries.map((entry) => entry.kind)).toEqual(['workout']);
  });

  it('launches while another workout is in progress', async () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    startTestWorkout(db, { routineId });
    await renderReview(db, routineId, DAY);

    await fireEvent.press(screen.getByRole('button', { name: 'Lançar treino' }));

    expect(workoutCount(db)).toBe(2);
    expect(mockReplace).toHaveBeenCalledTimes(1);
  });

  it('disables "Lançar treino" with no exercise left', async () => {
    const db = seededDb();
    const routineId = saveRoutineC(db);
    await renderReview(db, routineId, DAY);

    await fireEvent.press(screen.getByRole('button', { name: 'Tirar Voador deste treino' }));

    expect(screen.getByRole('button', { name: 'Lançar treino' })).toBeDisabled();
  });

  it('shows the message of a rule broken at the launch and lets the user try again', async () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    // Today is not a past day.
    await renderReview(db, routineId, todayIsoDate());

    await fireEvent.press(screen.getByRole('button', { name: 'Lançar treino' }));

    expect(await screen.findByText('Escolha um dia que já passou.')).toBeOnTheScreen();
    expectWarning('Escolha um dia que já passou.');
    expect(mockReplace).not.toHaveBeenCalled();
    expect(listErrors(db)).toHaveLength(0);

    await fireEvent.press(screen.getByRole('button', { name: 'Lançar treino' }));
    expect(screen.getAllByText('Escolha um dia que já passou.').length).toBeGreaterThan(0);
    expect(workoutCount(db)).toBe(0);
  });

  it('refuses a day that already has a workout with its message, and lets the user try again', async () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    const existing = launchTestPastWorkout(db, { routineId, date: DAY, today: todayIsoDate() });
    await renderReview(db, routineId, DAY);

    await fireEvent.press(screen.getByRole('button', { name: 'Lançar treino' }));

    expect(await screen.findByText('Já existe um treino neste dia.')).toBeOnTheScreen();
    expect(mockReplace).not.toHaveBeenCalled();
    expect(listErrors(db)).toHaveLength(0);
    expect(workoutCount(db)).toBe(1);

    deleteWorkout(db, existing);
    await fireEvent.press(screen.getByRole('button', { name: 'Lançar treino' }));
    expect(mockReplace).toHaveBeenCalledTimes(1);
    expect(workoutCount(db)).toBe(1);
  });

  it('reports an unexpected error at the launch', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    await renderReview(db, routineId, DAY);
    jest.spyOn(db, 'transaction').mockImplementationOnce(() => {
      throw new Error('disk full');
    });

    await fireEvent.press(screen.getByRole('button', { name: 'Lançar treino' }));

    expect(await screen.findByText('Aconteceu um erro')).toBeOnTheScreen();
    expect(listErrors(db)[0]).toMatchObject({ message: 'disk full', screen: 'Conferir o treino' });
    expect(mockReplace).not.toHaveBeenCalled();
  });

  it('writes nothing when the user goes back', async () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    await renderReview(db, routineId, DAY);

    await fireEvent.press(screen.getByRole('button', { name: 'Voltar' }));

    expect(mockBack).toHaveBeenCalledTimes(1);
    expect(workoutCount(db)).toBe(0);
  });
});

describe('ReviewWorkoutScreen place', () => {
  const DAY = '2026-11-25';

  /** An ended workout of the routine on a day of November 2026, at the place (or none). */
  function workoutAt(db: TestDb, routineId: string, day: number, placeId: string | null) {
    const id = finishTestWorkout(db, {
      routineId,
      start: new Date(2026, 10, day, 18, 20),
      done: [{ exercise: 'Leg press 45°', sets: [{ kind: 'work', loadGrams: 80000, reps: 10 }] }],
    });
    setWorkoutPlace(db, id, placeId);
  }

  it('opens the whole name of the place on a long press when it is cut (mockup 223)', async () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    workoutAt(db, routineId, 20, createPlace(db, 'Smart Fit Centro').id);
    await renderReview(db, routineId);
    await measureLines(`review-place-name-measure`, 2);
    await fireEvent(screen.getByRole('button', { name: 'Local: Smart Fit Centro' }), 'longPress');
    expect(screen.getByText('LOCAL')).toBeOnTheScreen();
  });

  it('does nothing on a long press when the name of the place is whole (mockup 223)', async () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    workoutAt(db, routineId, 20, createPlace(db, 'Smart Fit Centro').id);
    await renderReview(db, routineId);
    await measureLines(`review-place-name-measure`, 1);
    await fireEvent(screen.getByRole('button', { name: 'Local: Smart Fit Centro' }), 'longPress');
    expect(screen.queryByText('LOCAL')).not.toBeOnTheScreen();
  });

  async function choose(name: string) {
    await fireEvent.press(screen.getByRole('button', { name: /^Local: / }));
    await fireEvent.press(screen.getByRole('radio', { name }));
  }

  it('shows the place of the last workout in the place field', async () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    const smartFit = createPlace(db, 'Smart Fit Centro');
    workoutAt(db, routineId, 20, smartFit.id);
    await renderReview(db, routineId);

    const field = screen.getByRole('button', { name: 'Local: Smart Fit Centro' });
    expect(within(field).getByText('Smart Fit Centro')).toBeOnTheScreen();
  });

  it('shows "Sem local" in the field for a database with no place', async () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    await renderReview(db, routineId);

    const field = screen.getByRole('button', { name: 'Local: Sem local' });
    expect(within(field).getByText('Sem local')).toBeOnTheScreen();
  });

  it('shows "Sem local" when the last workout had none, although an older one had a place', async () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    const smartFit = createPlace(db, 'Smart Fit Centro');
    workoutAt(db, routineId, 20, smartFit.id);
    workoutAt(db, routineId, 22, null);
    await renderReview(db, routineId);

    expect(screen.getByRole('button', { name: 'Local: Sem local' })).toBeOnTheScreen();
  });

  it('keeps a long place name on one line, cut with an ellipsis', async () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    // The longest name a place takes (40 characters).
    const name = 'Academia do Condomínio Residencial Azuis';
    const place = createPlace(db, name);
    workoutAt(db, routineId, 20, place.id);
    await renderReview(db, routineId);

    const text = within(screen.getByRole('button', { name: `Local: ${name}` })).getByText(name);
    expect(text.props.numberOfLines).toBe(1);
  });

  it('starts the workout at the place chosen in the sheet', async () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    const smartFit = createPlace(db, 'Smart Fit Centro');
    const bluefit = createPlace(db, 'Bluefit Savassi');
    workoutAt(db, routineId, 20, smartFit.id);
    await renderReview(db, routineId);

    await choose('Bluefit Savassi');
    expect(screen.getByRole('button', { name: 'Local: Bluefit Savassi' })).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Iniciar treino' }));

    expect(getActiveWorkout(db)?.placeId).toBe(bluefit.id);
    expect(listErrors(db)).toHaveLength(0);
  });

  it("shows the place's own list and starts the workout with it", async () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    const bluefit = createPlace(db, 'Bluefit Savassi');
    const own = ['Agachamento livre', 'Remada curvada com barra', 'Puxada alta pela frente'];
    savePlaceVariation(db, {
      routineId,
      placeId: bluefit.id,
      variationIndex: 0,
      exercises: own.map((name) => exerciseDraft(db, name)),
    });
    await renderReview(db, routineId);
    expect(
      screen.getByRole('button', { name: 'Tirar Leg press 45° do treino de hoje' }),
    ).toBeOnTheScreen();

    await choose('Bluefit Savassi');
    expect(
      screen.getByRole('button', { name: 'Tirar Agachamento livre do treino de hoje' }),
    ).toBeOnTheScreen();
    expect(
      screen.queryByRole('button', { name: 'Tirar Leg press 45° do treino de hoje' }),
    ).not.toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Iniciar treino' }));

    const started = getActiveWorkout(db);
    expect(started?.placeId).toBe(bluefit.id);
    expect(started?.exercises.map((item) => item.exerciseName)).toEqual(own);
  });

  it('starts the workout at the place that came marked', async () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    const smartFit = createPlace(db, 'Smart Fit Centro');
    workoutAt(db, routineId, 20, smartFit.id);
    await renderReview(db, routineId);

    await fireEvent.press(screen.getByRole('button', { name: 'Iniciar treino' }));

    expect(getActiveWorkout(db)?.placeId).toBe(smartFit.id);
  });

  it('starts the workout without place when "Sem local" is chosen', async () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    const smartFit = createPlace(db, 'Smart Fit Centro');
    workoutAt(db, routineId, 20, smartFit.id);
    await renderReview(db, routineId);

    await choose('Sem local');
    expect(screen.getByRole('button', { name: 'Local: Sem local' })).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Iniciar treino' }));

    expect(getActiveWorkout(db)?.placeId).toBeNull();
  });

  it('creates a place from the sheet and starts the workout there', async () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    await renderReview(db, routineId);

    await fireEvent.press(screen.getByRole('button', { name: /^Local: / }));
    await fireEvent.press(screen.getByRole('button', { name: 'Novo local' }));
    await fireEvent.changeText(screen.getByLabelText('Nome do local'), 'Bluefit Savassi');
    await fireEvent.press(screen.getByRole('button', { name: 'Salvar' }));

    const created = listPlaces(db).find((place) => place.name === 'Bluefit Savassi');
    expect(created).toBeDefined();
    expect(screen.getByRole('button', { name: 'Local: Bluefit Savassi' })).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Iniciar treino' }));

    expect(getActiveWorkout(db)?.placeId).toBe(created?.id);
  });

  it('keeps the list as changed when the place is chosen', async () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    createPlace(db, 'Bluefit Savassi');
    await renderReview(db, routineId);
    await fireEvent.press(
      screen.getByRole('button', { name: 'Tirar Remada curvada com barra do treino de hoje' }),
    );

    await choose('Bluefit Savassi');

    expect(listedNames()).toEqual([
      'Leg press 45°',
      'Puxada alta pela frente',
      'Rosca direta com barra',
    ]);
  });

  it('keeps the place when the variation is changed', async () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    createPlace(db, 'Bluefit Savassi');
    await renderReview(db, routineId);

    await choose('Bluefit Savassi');
    await fireEvent.press(screen.getByRole('button', { name: /A2/ }));

    expect(screen.getByRole('button', { name: 'Local: Bluefit Savassi' })).toBeOnTheScreen();
  });

  it('launches a past workout at the place chosen', async () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    const bluefit = createPlace(db, 'Bluefit Savassi');
    await renderReview(db, routineId, DAY);

    await choose('Bluefit Savassi');
    await fireEvent.press(screen.getByRole('button', { name: 'Lançar treino' }));

    const [row] = db.select().from(workouts).all();
    expect(getWorkout(db, row?.id ?? '')?.placeId).toBe(bluefit.id);
    expect(listErrors(db)).toHaveLength(0);
  });

  it('keeps the place when the sheet is cancelled', async () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    const smartFit = createPlace(db, 'Smart Fit Centro');
    workoutAt(db, routineId, 20, smartFit.id);
    await renderReview(db, routineId);

    await fireEvent.press(screen.getByRole('button', { name: 'Local: Smart Fit Centro' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Cancelar' }));

    expect(screen.getByRole('button', { name: 'Local: Smart Fit Centro' })).toBeOnTheScreen();
  });
  it('refuses a place deleted before the start, with its message, and lets the user try again', async () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    const smartFit = createPlace(db, 'Smart Fit Centro');
    workoutAt(db, routineId, 20, smartFit.id);
    await renderReview(db, routineId);
    expect(screen.getByRole('button', { name: 'Local: Smart Fit Centro' })).toBeOnTheScreen();
    const before = workoutCount(db);

    deletePlace(db, smartFit.id);
    await fireEvent.press(screen.getByRole('button', { name: 'Iniciar treino' }));

    expect(await screen.findByText('Este local não está disponível.')).toBeOnTheScreen();
    expectWarning('Este local não está disponível.');
    expect(workoutCount(db)).toBe(before);
    expect(getActiveWorkout(db)).toBeNull();
    expect(mockReplace).not.toHaveBeenCalled();
    expect(mockPush).not.toHaveBeenCalled();
    expect(listErrors(db)).toHaveLength(0);

    // Not stuck: a second press is tried (and refused again), and so is a start at another place.
    await fireEvent.press(screen.getByRole('button', { name: 'Iniciar treino' }));
    expect(workoutCount(db)).toBe(before);
    expect(mockReplace).not.toHaveBeenCalled();

    await choose('Sem local');
    await fireEvent.press(screen.getByRole('button', { name: 'Iniciar treino' }));
    expect(getActiveWorkout(db)?.placeId).toBeNull();
    expect(mockReplace).toHaveBeenCalledTimes(1);
  });
});

describe('ReviewWorkoutScreen after a sheet over the foot closes', () => {
  // The bottom button of the sheet ("Cancelar") is drawn where "Iniciar treino" is: the second tap of
  // a double tap on it lands on the foot.
  async function openPastTheGuard(db: TestDb, routineId: string, date?: string) {
    let now = 50_000;
    footTime.mockImplementation(() => now);
    await renderReview(db, routineId, date);
    return {
      wait: (ms: number) => {
        now += ms;
      },
    };
  }

  const startPress = () => fireEvent.press(screen.getByRole('button', { name: 'Iniciar treino' }));
  const launchPress = () => fireEvent.press(screen.getByRole('button', { name: 'Lançar treino' }));
  const openPlaces = () => fireEvent.press(screen.getByRole('button', { name: /^Local: / }));

  /** Presses the foot 100 ms after the sheet closed, then once the guard time has passed. */
  async function expectGuarded(
    clock: { wait: (ms: number) => void },
    press: () => Promise<unknown>,
    started: () => boolean,
  ) {
    clock.wait(100);
    await press();
    expect(started()).toBe(false);
    expect(mockReplace).not.toHaveBeenCalled();

    clock.wait(ACTION_CHANGE_GUARD_MS - 100);
    await press();
    expect(started()).toBe(true);
  }

  it('ignores "Iniciar treino" 100 ms after "Cancelar" of the place sheet', async () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    createPlace(db, 'Bluefit Savassi');
    const clock = await openPastTheGuard(db, routineId);

    await openPlaces();
    await fireEvent.press(screen.getByRole('button', { name: 'Cancelar' }));

    await expectGuarded(clock, startPress, () => getActiveWorkout(db) !== null);
  });

  it('ignores "Iniciar treino" 100 ms after the backdrop of the place sheet', async () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    createPlace(db, 'Bluefit Savassi');
    const clock = await openPastTheGuard(db, routineId);

    await openPlaces();
    await fireEvent.press(screen.getByLabelText('Fechar'));

    await expectGuarded(clock, startPress, () => getActiveWorkout(db) !== null);
  });

  it('ignores "Iniciar treino" 100 ms after a place is chosen', async () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    const bluefit = createPlace(db, 'Bluefit Savassi');
    const clock = await openPastTheGuard(db, routineId);

    await openPlaces();
    await fireEvent.press(screen.getByRole('radio', { name: 'Bluefit Savassi' }));

    await expectGuarded(clock, startPress, () => getActiveWorkout(db) !== null);
    expect(getActiveWorkout(db)?.placeId).toBe(bluefit.id);
  });

  it('ignores "Iniciar treino" 100 ms after a new place is saved', async () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    const clock = await openPastTheGuard(db, routineId);

    await openPlaces();
    await fireEvent.press(screen.getByRole('button', { name: 'Novo local' }));
    await fireEvent.changeText(screen.getByLabelText('Nome do local'), 'Bluefit Savassi');
    await fireEvent.press(screen.getByRole('button', { name: 'Salvar' }));

    await expectGuarded(clock, startPress, () => getActiveWorkout(db) !== null);
  });

  it('ignores "Iniciar treino" 100 ms after "Cancelar" of the routine sheet', async () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    saveRoutineC(db);
    const clock = await openPastTheGuard(db, routineId);

    await fireEvent.press(screen.getByRole('button', { name: 'Trocar ficha' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Cancelar' }));

    await expectGuarded(clock, startPress, () => getActiveWorkout(db) !== null);
  });

  it('ignores "Iniciar treino" 100 ms after a routine is chosen in its sheet', async () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    saveRoutineC(db);
    const clock = await openPastTheGuard(db, routineId);

    await fireEvent.press(screen.getByRole('button', { name: 'Trocar ficha' }));
    await fireEvent.press(screen.getByRole('radio', { name: /Ficha C/ }));
    expect(screen.getByText('Ficha C')).toBeOnTheScreen();

    await expectGuarded(clock, startPress, () => getActiveWorkout(db) !== null);
  });

  it('ignores "Lançar treino" 100 ms after "Cancelar" of the place sheet', async () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    createPlace(db, 'Bluefit Savassi');
    const clock = await openPastTheGuard(db, routineId, '2026-11-25');

    await openPlaces();
    await fireEvent.press(screen.getByRole('button', { name: 'Cancelar' }));

    await expectGuarded(clock, launchPress, () => workoutCount(db) > 0);
  });

  it('starts at once when no sheet was opened before', async () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    await openPastTheGuard(db, routineId);

    await startPress();

    expect(getActiveWorkout(db)).not.toBeNull();
    expect(mockReplace).toHaveBeenCalledTimes(1);
  });

  it('launches at once when no sheet was opened before', async () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    await openPastTheGuard(db, routineId, '2026-11-25');

    await launchPress();

    expect(workoutCount(db)).toBe(1);
  });

  it('keeps the row 100 ms after a place is chosen, and removes it 600 ms after', async () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    createPlace(db, 'Bluefit Savassi');
    const clock = await openPastTheGuard(db, routineId);
    const remove = () =>
      fireEvent.press(
        screen.getByRole('button', { name: 'Tirar Leg press 45° do treino de hoje' }),
      );

    await openPlaces();
    await fireEvent.press(screen.getByRole('radio', { name: 'Bluefit Savassi' }));

    clock.wait(100);
    await remove();
    expect(listedNames()).toContain('Leg press 45°');

    clock.wait(ACTION_CHANGE_GUARD_MS);
    await remove();
    expect(listedNames()).not.toContain('Leg press 45°');
  });

  it('does not open the swap picker 100 ms after a place is chosen, and opens it 600 ms after', async () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    createPlace(db, 'Bluefit Savassi');
    const clock = await openPastTheGuard(db, routineId);
    const swap = () =>
      fireEvent.press(screen.getByRole('button', { name: 'Trocar Leg press 45°' }));

    await openPlaces();
    await fireEvent.press(screen.getByRole('radio', { name: 'Bluefit Savassi' }));

    clock.wait(100);
    await swap();
    expect(mockPush).not.toHaveBeenCalled();

    clock.wait(ACTION_CHANGE_GUARD_MS);
    await swap();
    expect(mockPush).toHaveBeenCalledTimes(1);
  });

  it('does not open the add picker 100 ms after a place is chosen, and opens it 600 ms after', async () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    createPlace(db, 'Bluefit Savassi');
    const clock = await openPastTheGuard(db, routineId);
    const add = () => fireEvent.press(screen.getByRole('button', { name: 'Adicionar exercício' }));

    await openPlaces();
    await fireEvent.press(screen.getByRole('radio', { name: 'Bluefit Savassi' }));

    clock.wait(100);
    await add();
    expect(mockPush).not.toHaveBeenCalled();

    clock.wait(ACTION_CHANGE_GUARD_MS);
    await add();
    expect(mockPush).toHaveBeenCalledTimes(1);
  });

  it('keeps the routine name to three lines (mockup 219)', async () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    await renderReview(db, routineId);
    expect(screen.getByText('Ficha A')).toHaveProp('numberOfLines', 3);
  });

  it('opens the whole name when the cut title is tapped (mockup 223)', async () => {
    const db = seededDb();
    await renderReview(db, saveTestRoutine(db));
    await measureLines('review-routine-name-measure', 4);
    await fireEvent.press(screen.getByText('Ficha A'));
    expect(screen.getByText('FICHA')).toBeOnTheScreen();
  });

  it('does nothing when the title is not cut (mockup 223)', async () => {
    const db = seededDb();
    await renderReview(db, saveTestRoutine(db));
    await measureLines('review-routine-name-measure', 1);
    await fireEvent.press(screen.getByText('Ficha A'));
    expect(screen.queryByText('FICHA')).not.toBeOnTheScreen();
  });
});
