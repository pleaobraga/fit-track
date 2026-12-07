import { act, fireEvent, render, screen, within } from '@testing-library/react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { DbProvider } from '@/db/DbProvider';
import * as planning from '@/db/repositories/planning';
import { getCalendarDays, registerAbsence } from '@/db/repositories/planning';
import { finishWorkout } from '@/db/repositories/workoutLifecycle';
import { completeSet, getWorkout } from '@/db/repositories/workouts';
import type { Db } from '@/db/types';
import { ErrorSinkRegistration } from '@/errors/ErrorSinkRegistration';
import { listErrors } from '@/errors/errorLog';
import { formatMinutes } from '@/domain/workouts/estimate';
import { renderWithProviders } from '@/testing/renderWithProviders';
import { exerciseDraft, saveTestRoutine, seededDb } from '@/testing/routineFixtures';
import { startTestWorkout, withSecondWorkoutOn } from '@/testing/workoutFixtures';
import { ToastProvider } from '@/ui/toast/ToastProvider';

import { ACTION_CHANGE_GUARD_MS } from '../workout/useFootGuard';
import { notifyWorkoutsChanged } from '../workout/useWorkout';
import CalendarScreen from './CalendarScreen';

const mockPush = jest.fn();
let mockParams: { view?: string; date?: string } = {};
jest.mock('expo-router', () => {
  const { useEffect } = jest.requireActual<typeof import('react')>('react');
  return {
    useRouter: () => ({ push: mockPush }),
    useLocalSearchParams: () => mockParams,
    useFocusEffect: (effect: () => void) => useEffect(effect, [effect]),
  };
});

const minute = 60_000;
// Monday, 30/11/2026: the first day of the week of the mockups.
const monday = new Date(2026, 10, 30, 18, 10).getTime();

beforeEach(() => {
  mockParams = {};
  mockPush.mockReset();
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
      'cancelIdleCallback',
      'requestIdleCallback',
      'performance',
    ],
  });
});

afterEach(() => {
  jest.restoreAllMocks();
  jest.useRealTimers();
});

/** A finished workout of the routine on the day: `sets` sets done, one minute apart from `at`. */
function finishedWorkout(db: Db, routineId: string, at: number, sets: number): string {
  const id = startTestWorkout(db, { routineId, now: at });
  (getWorkout(db, id)?.exercises ?? [])
    .flatMap((item) => item.sets)
    .slice(0, sets)
    .forEach((set, index) => {
      completeSet(
        db,
        set.id,
        { kind: set.kind, loadGrams: 50_000, reps: 10 },
        at + (index + 1) * minute,
      );
    });
  finishWorkout(db, id);
  return id;
}

const day = (month: number, date: number, hour = 18) =>
  new Date(2026, month - 1, date, hour).getTime();

function month(date: string) {
  return screen.getByTestId(`month-day-${date}`);
}

function row(date: string) {
  return screen.getByTestId(`week-day-${date}`);
}

describe('CalendarScreen', () => {
  it('opens on the week of today, Monday to Sunday, with its title', async () => {
    await renderWithProviders(<CalendarScreen />, { db: seededDb() });

    // At the height of the titles of the other tabs: 16 dp from the top (mockup 160, D22).
    expect(screen.getByText('Calendário')).toHaveStyle({ paddingTop: 16 });
    expect(screen.getByText('30 de nov. a 6 de dez.')).toBeOnTheScreen();
    expect(screen.getByRole('radio', { name: 'Dia' })).toBeOnTheScreen();
    expect(screen.getByRole('radio', { name: 'Mês' })).toBeOnTheScreen();
    expect(screen.getByRole('radio', { name: 'Semana', checked: true })).toBeOnTheScreen();
    expect(screen.getAllByTestId(/^week-day-/).map((item) => item.props.testID)).toEqual([
      'week-day-2026-11-30',
      'week-day-2026-12-01',
      'week-day-2026-12-02',
      'week-day-2026-12-03',
      'week-day-2026-12-04',
      'week-day-2026-12-05',
      'week-day-2026-12-06',
    ]);
  });

  it('moves to the next and the previous week', async () => {
    await renderWithProviders(<CalendarScreen />, { db: seededDb() });

    await fireEvent.press(screen.getByRole('button', { name: 'Próxima semana' }));
    expect(screen.getByText('7 a 13 de dez.')).toBeOnTheScreen();
    expect(screen.getByTestId('week-day-2026-12-07')).toBeOnTheScreen();
    expect(screen.queryByTestId('week-day-2026-11-30')).not.toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'Semana anterior' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Semana anterior' }));
    expect(screen.getByText('23 a 29 de nov.')).toBeOnTheScreen();
    expect(screen.getByTestId('week-day-2026-11-23')).toBeOnTheScreen();
  });

  it('shows a done workout with its duration, an absence, an incomplete workout and a planned day', async () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    // Ficha A has 12 sets: all of them done is a workout of 12 minutes; one set, of 1 minute.
    finishedWorkout(db, routineId, day(11, 24), 12);
    finishedWorkout(db, routineId, day(11, 25), 1);
    registerAbsence(db, '2026-11-26', routineId, '2026-11-30');
    const [planned] =
      getCalendarDays(db, '2026-11-30', '2026-11-30', '2026-11-30')[0]?.entries ?? [];
    if (planned?.kind !== 'planned') throw new Error('Expected a planned day today');
    await renderWithProviders(<CalendarScreen />, { db });

    const plannedParts = planned.titleParts;
    expect(within(row('2026-11-30')).getByText(plannedParts.name)).toBeOnTheScreen();
    if (plannedParts.variation !== null) {
      expect(within(row('2026-11-30')).getByText(plannedParts.variation)).toBeOnTheScreen();
    }
    expect(
      within(row('2026-11-30')).getByText(formatMinutes(planned.estimatedSeconds)),
    ).toBeOnTheScreen();
    expect(within(row('2026-11-30')).getByTestId('day-mark-planned')).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'Semana anterior' }));
    expect(within(row('2026-11-24')).getByText('Ficha A')).toBeOnTheScreen();
    expect(within(row('2026-11-24')).getByText('A1')).toBeOnTheScreen();
    expect(within(row('2026-11-24')).getByText('12 min')).toBeOnTheScreen();
    expect(within(row('2026-11-24')).getByTestId('day-mark-done')).toHaveTextContent('A');
    expect(within(row('2026-11-25')).getByText('não concluído, 1 min')).toBeOnTheScreen();
    expect(within(row('2026-11-25')).getByTestId('day-mark-incomplete')).toBeOnTheScreen();
    expect(within(row('2026-11-26')).getByText('não fui')).toBeOnTheScreen();
    expect(within(row('2026-11-26')).getByTestId('day-mark-absence')).toBeOnTheScreen();
  });

  it('shows rest on a day with nothing, and "hoje" on today', async () => {
    const db = seededDb();
    saveTestRoutine(db);
    await renderWithProviders(<CalendarScreen />, { db });

    expect(within(row('2026-11-30')).getByText('hoje')).toBeOnTheScreen();
    expect(screen.getAllByText('hoje')).toHaveLength(1);
    expect(within(row('2026-12-01')).getByText('descanso')).toBeOnTheScreen();
    expect(within(row('2026-12-01')).getByTestId('rest-icon')).toBeOnTheScreen();
  });

  it('shows both workouts of a day with two', async () => {
    const db = seededDb();
    const routineA = saveTestRoutine(db);
    const routineC = saveTestRoutine(db, {
      name: 'Ficha C',
      variations: [{ exercises: [exerciseDraft(db, 'Voador')] }],
    });
    finishedWorkout(db, routineA, day(11, 24, 8), 12);
    // Older data: a version that allowed two workouts on a day.
    withSecondWorkoutOn(db, '2026-11-24', () => finishedWorkout(db, routineC, day(11, 24, 19), 1));
    await renderWithProviders(<CalendarScreen />, { db });

    await fireEvent.press(screen.getByRole('button', { name: 'Semana anterior' }));
    expect(within(row('2026-11-24')).getByText('Ficha A')).toBeOnTheScreen();
    expect(within(row('2026-11-24')).getByText('A1')).toBeOnTheScreen();
    expect(within(row('2026-11-24')).getByText('Ficha C')).toBeOnTheScreen();
    expect(within(row('2026-11-24')).getByTestId('day-mark-done')).toHaveTextContent('A');
    expect(within(row('2026-11-24')).getByTestId('day-mark-incomplete')).toHaveTextContent('C');
  });

  it('opens the day view of the day that was pressed', async () => {
    await renderWithProviders(<CalendarScreen />, { db: seededDb() });

    await fireEvent.press(row('2026-12-04'));

    expect(screen.getByRole('radio', { name: 'Dia', checked: true })).toBeOnTheScreen();
    expect(screen.getByText('sexta, 4 de dezembro')).toBeOnTheScreen();
    expect(screen.queryByTestId('week-day-2026-12-04')).not.toBeOnTheScreen();
  });

  it('registers an absence of today from "Não fui hoje" on the day view, like the Treinos tab (mockup 191)', async () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    await renderWithProviders(<CalendarScreen />, { db });
    await fireEvent.press(row('2026-11-30'));

    await fireEvent.press(screen.getByRole('button', { name: 'Não fui hoje' }));

    expect(
      planning.getCalendarDays(db, '2026-11-30', '2026-11-30', '2026-11-30')[0]?.entries,
    ).toMatchObject([{ kind: 'absence', routineId }]);
    expect(within(screen.getByTestId('toast')).getByText('Falta registrada')).toBeOnTheScreen();
    expect(screen.queryByTestId('planned-card')).not.toBeOnTheScreen();
    const card = within(screen.getByTestId('absence-card'));
    expect(card.getByText('Não fui hoje')).toBeOnTheScreen();

    // The card took the place of the one under the finger: a second tap of a double tap does not
    // undo the absence; a later tap does.
    jest.setSystemTime(monday + 100);
    await fireEvent.press(card.getByRole('button', { name: 'Desfazer falta' }));
    expect(screen.getByTestId('absence-card')).toBeOnTheScreen();

    jest.setSystemTime(monday + 100 + ACTION_CHANGE_GUARD_MS);
    await fireEvent.press(
      within(screen.getByTestId('absence-card')).getByRole('button', { name: 'Desfazer falta' }),
    );
    expect(screen.queryByTestId('absence-card')).not.toBeOnTheScreen();
    expect(screen.getByTestId('planned-card')).toBeOnTheScreen();
  });

  it('opens on the view and day given in the route', async () => {
    mockParams = { view: 'day', date: '2026-12-02' };
    await renderWithProviders(<CalendarScreen />, { db: seededDb() });

    expect(screen.getByRole('radio', { name: 'Dia', checked: true })).toBeOnTheScreen();
    expect(screen.getByText('quarta, 2 de dezembro')).toBeOnTheScreen();
  });

  it('opens on the week of a day given in the route without a view', async () => {
    mockParams = { date: '2026-12-09' };
    await renderWithProviders(<CalendarScreen />, { db: seededDb() });

    expect(screen.getByText('7 a 13 de dez.')).toBeOnTheScreen();
  });

  it('ignores a route view or day that does not exist', async () => {
    mockParams = { view: 'year', date: '2026-02-31' };
    await renderWithProviders(<CalendarScreen />, { db: seededDb() });

    expect(screen.getByRole('radio', { name: 'Semana', checked: true })).toBeOnTheScreen();
    expect(screen.getByText('30 de nov. a 6 de dez.')).toBeOnTheScreen();
  });

  it('goes to the day of the route when the route changes while the tab is open', async () => {
    const db = seededDb();
    // The same provider tree on both renders (a fresh element, so React renders again), so the
    // screen stays mounted and keeps its state.
    const tree = () => (
      <GestureHandlerRootView>
        <DbProvider db={db}>
          <ToastProvider>
            <ErrorSinkRegistration />
            <CalendarScreen />
          </ToastProvider>
        </DbProvider>
      </GestureHandlerRootView>
    );
    const { rerender } = await render(tree());
    expect(screen.getByText('30 de nov. a 6 de dez.')).toBeOnTheScreen();

    mockParams = { view: 'day', date: '2026-12-02' };
    await rerender(tree());

    expect(screen.getByRole('radio', { name: 'Dia', checked: true })).toBeOnTheScreen();
    expect(screen.getByText('quarta, 2 de dezembro')).toBeOnTheScreen();
  });

  it('keeps the day when the view changes, and moves by a day or by a month', async () => {
    mockParams = { date: '2026-01-31' };
    await renderWithProviders(<CalendarScreen />, { db: seededDb() });

    await fireEvent.press(screen.getByRole('radio', { name: 'Dia' }));
    expect(screen.getByText('sábado, 31 de janeiro')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Próximo dia' }));
    expect(screen.getByText('domingo, 1 de fevereiro')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Dia anterior' }));

    await fireEvent.press(screen.getByRole('radio', { name: 'Mês' }));
    expect(screen.getByText('janeiro de 2026')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Próximo mês' }));
    // The 31st does not exist in February: it lands on the last day, so the next month is March.
    expect(screen.getByText('fevereiro de 2026')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Próximo mês' }));
    expect(screen.getByText('março de 2026')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Mês anterior' }));
    expect(screen.getByText('fevereiro de 2026')).toBeOnTheScreen();
  });

  it('shows the month in full weeks and moves to the next and the previous month', async () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    finishedWorkout(db, routineId, day(11, 24), 12);
    await renderWithProviders(<CalendarScreen />, { db });

    await fireEvent.press(screen.getByRole('radio', { name: 'Mês' }));
    expect(screen.getByRole('radio', { name: 'Mês', checked: true })).toBeOnTheScreen();
    expect(screen.getByText('novembro de 2026')).toBeOnTheScreen();
    // November 2026 runs from Monday 26/10 to Sunday 6/12.
    expect(screen.getAllByTestId(/^month-day-\d{4}-/)).toHaveLength(42);
    expect(screen.getByTestId('month-day-2026-10-26')).toBeOnTheScreen();
    expect(screen.getByTestId('month-day-2026-12-06')).toBeOnTheScreen();
    expect(within(month('2026-11-24')).getByTestId('day-mark-done')).toHaveTextContent('A');
    expect(within(month('2026-11-30')).getByTestId('day-mark-planned')).toBeOnTheScreen();
    expect(screen.getByTestId('month-legend')).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'Próximo mês' }));
    expect(screen.getByText('dezembro de 2026')).toBeOnTheScreen();
    expect(screen.getAllByTestId(/^month-day-\d{4}-/)).toHaveLength(35);
    expect(screen.getByTestId('month-day-2027-01-03')).toBeOnTheScreen();
    // The days of the neighbouring month come with their own entries.
    expect(within(month('2026-11-30')).getByTestId('day-mark-planned')).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'Mês anterior' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Mês anterior' }));
    expect(screen.getByText('outubro de 2026')).toBeOnTheScreen();
  });

  it('opens the day view of the day pressed in the month, even from another month', async () => {
    mockParams = { view: 'month', date: '2026-12-15' };
    await renderWithProviders(<CalendarScreen />, { db: seededDb() });
    expect(screen.getByText('dezembro de 2026')).toBeOnTheScreen();

    await fireEvent.press(month('2026-11-30'));

    expect(screen.getByRole('radio', { name: 'Dia', checked: true })).toBeOnTheScreen();
    expect(screen.getByText('segunda, 30 de novembro')).toBeOnTheScreen();
    expect(screen.queryByTestId('month-day-2026-11-30')).not.toBeOnTheScreen();
  });

  it('shows the day pressed in the week, and moves from day to day', async () => {
    const db = seededDb();
    saveTestRoutine(db);
    await renderWithProviders(<CalendarScreen />, { db });

    await fireEvent.press(row('2026-11-30'));
    expect(screen.getByText('Programada para hoje')).toBeOnTheScreen();
    expect(screen.getByText('Ficha A')).toBeOnTheScreen();
    expect(screen.getByText('A1')).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'Próximo dia' }));
    expect(screen.getByText('terça, 1 de dezembro')).toBeOnTheScreen();
    expect(screen.getByText('descanso')).toBeOnTheScreen();
    expect(screen.queryByText('Programada para hoje')).not.toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'Dia anterior' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Dia anterior' }));
    expect(screen.getByText('domingo, 29 de novembro')).toBeOnTheScreen();
    expect(screen.getByText('Nada foi registrado neste dia.')).toBeOnTheScreen();
  });

  it('undoes an absence from the day view and shows the day again without it', async () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    registerAbsence(db, '2026-11-26', routineId, '2026-11-30');
    mockParams = { view: 'day', date: '2026-11-26' };
    await renderWithProviders(<CalendarScreen />, { db });
    expect(screen.getByText('Não fui')).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'Desfazer falta' }));

    expect(screen.getByText('Falta desfeita')).toBeOnTheScreen();
    expect(screen.queryByText('Não fui')).not.toBeOnTheScreen();
    expect(screen.getByText('descanso')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Desfazer falta' })).not.toBeOnTheScreen();
  });

  it('reads again when a workout changes', async () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    await renderWithProviders(<CalendarScreen />, { db });
    expect(within(row('2026-11-30')).queryByTestId('day-mark-absence')).not.toBeOnTheScreen();

    registerAbsence(db, '2026-11-30', routineId, '2026-11-30');
    await act(async () => notifyWorkoutsChanged());

    expect(within(row('2026-11-30')).getByText('não fui')).toBeOnTheScreen();
  });

  it('still shows the days when recording the missed days fails, and reports it', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => undefined);
    jest.spyOn(planning, 'recordMissedDays').mockImplementation(() => {
      throw new Error('boom');
    });
    const db = seededDb();
    saveTestRoutine(db);
    await renderWithProviders(<CalendarScreen />, { db });

    expect(within(row('2026-11-30')).getByTestId('day-mark-planned')).toBeOnTheScreen();
    expect(listErrors(db)[0]?.action).toBe('registrar faltas');
  });
});
