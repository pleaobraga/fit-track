import { act, render } from '@testing-library/react-native';
import { AppState, Text, type AppStateStatus } from 'react-native';

import { listErrors } from '@/errors/errorLog';
import { DbProvider } from '@/db/DbProvider';
import * as planning from '@/db/repositories/planning';
import { monthGrid, weekDays } from '@/domain/planning/calendar';
import { renderWithProviders } from '@/testing/renderWithProviders';
import { saveTestRoutine, seededDb } from '@/testing/routineFixtures';
import { resetScreenFocus, setScreenFocused } from '@/testing/screenFocus';

import { notifyWorkoutsChanged } from '../workout/useWorkout';
import { useCalendar, type Calendar } from './useCalendar';

let mockParams: { view?: string; date?: string } = {};
jest.mock('expo-router', () => ({
  useLocalSearchParams: () => mockParams,
  useFocusEffect:
    jest.requireActual<typeof import('@/testing/screenFocus')>('@/testing/screenFocus')
      .useFocusEffect,
}));

// Monday, 30/11/2026.
const monday = new Date(2026, 10, 30, 18, 10).getTime();

beforeEach(() => {
  mockParams = {};
  resetScreenFocus();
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

/** Every value the hook returned, in render order, so a render that effects have not fixed yet is seen. */
const renders: Calendar[] = [];

function latest(): Calendar {
  const last = renders[renders.length - 1];
  if (!last) throw new Error('The hook has not rendered');
  return last;
}

function Probe() {
  const calendar = useCalendar();
  renders.push(calendar);
  return <Text testID="probe">{`${calendar.view} ${calendar.date}`}</Text>;
}

function expectedDates(calendar: Calendar): string[] {
  if (calendar.view === 'day') return [calendar.date];
  if (calendar.view === 'week') return weekDays(calendar.date);
  const [year, month] = calendar.date.split('-').map(Number);
  return monthGrid(year ?? 0, month ?? 1).flat();
}

/** No render pairs a (view, date) with the days of another range. */
function expectEveryRenderConsistent() {
  expect(renders.length).toBeGreaterThan(0);
  for (const calendar of renders) {
    expect({
      view: calendar.view,
      date: calendar.date,
      days: calendar.days.map((d) => d.date),
    }).toEqual({
      view: calendar.view,
      date: calendar.date,
      days: expectedDates(calendar),
    });
  }
}

beforeEach(() => {
  renders.length = 0;
});

describe('useCalendar', () => {
  it('has the days of the current range in every render, also right after goTo and setView', async () => {
    await renderWithProviders(<Probe />, { db: seededDb() });
    expect(latest().days.map((d) => d.date)).toEqual(weekDays('2026-11-30'));

    await act(async () => latest().goTo('2026-12-04', 'day'));
    expect(latest().days.map((d) => d.date)).toEqual(['2026-12-04']);
    await act(async () => latest().setView('month'));
    expect(latest().days).toHaveLength(35);
    await act(async () => latest().setView('week'));
    await act(async () => latest().goTo('2027-01-15'));

    expect(latest().days.map((d) => d.date)).toEqual(weekDays('2027-01-15'));
    expectEveryRenderConsistent();
  });

  it('has the days of the current range in every render, also right after next and previous', async () => {
    await renderWithProviders(<Probe />, { db: seededDb() });

    await act(async () => latest().next());
    await act(async () => latest().next());
    await act(async () => latest().previous());
    expect(latest().days.map((d) => d.date)).toEqual(weekDays('2026-12-07'));
    await act(async () => latest().setView('month'));
    await act(async () => latest().next());
    expect(latest().days.map((d) => d.date)).toEqual(monthGrid(2027, 1).flat());

    expectEveryRenderConsistent();
  });

  it('records the missed days on focus and when workouts change, not on an arrow or a view change', async () => {
    const record = jest.spyOn(planning, 'recordMissedDays');
    const db = seededDb();
    saveTestRoutine(db);
    await renderWithProviders(<Probe />, { db });
    expect(record).toHaveBeenCalledTimes(1);

    await act(async () => notifyWorkoutsChanged());
    expect(record).toHaveBeenCalledTimes(2);

    await act(async () => latest().next());
    await act(async () => latest().previous());
    await act(async () => latest().setView('day'));
    await act(async () => latest().goTo('2026-12-02', 'month'));
    expect(record).toHaveBeenCalledTimes(2);
  });

  it('does not read anything when workouts change while not focused, and reads again on focus', async () => {
    const record = jest.spyOn(planning, 'recordMissedDays');
    const days = jest.spyOn(planning, 'getCalendarDays');
    const db = seededDb();
    saveTestRoutine(db);
    await renderWithProviders(<Probe />, { db });
    await act(async () => setScreenFocused(false));
    const select = jest.spyOn(db, 'select');
    const transaction = jest.spyOn(db, 'transaction');
    record.mockClear();
    days.mockClear();

    await act(async () => notifyWorkoutsChanged());

    expect(select).not.toHaveBeenCalled();
    expect(transaction).not.toHaveBeenCalled();
    expect(record).not.toHaveBeenCalled();
    expect(days).not.toHaveBeenCalled();

    await act(async () => setScreenFocused(true));
    expect(record).toHaveBeenCalledTimes(1);
    expect(days).toHaveBeenCalled();
  });

  it('reads again when the app comes back to the front, so today follows midnight', async () => {
    let onChange: (state: AppStateStatus) => void = () => {};
    const remove = jest.fn();
    jest.spyOn(AppState, 'addEventListener').mockImplementation((type, listener) => {
      if (type === 'change') onChange = listener;
      return { remove };
    });
    const db = seededDb();
    const { unmount } = await renderWithProviders(<Probe />, { db });
    expect(latest().today).toBe('2026-11-30');

    // The app stays in the background past midnight.
    jest.setSystemTime(new Date(2026, 11, 1, 0, 30));
    await act(async () => onChange('background'));
    expect(latest().today).toBe('2026-11-30');
    await act(async () => onChange('active'));
    expect(latest().today).toBe('2026-12-01');

    await unmount();
    expect(remove).toHaveBeenCalled();
  });

  it('reports a failed read without crashing the render, and shows no days', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => undefined);
    jest.spyOn(planning, 'getCalendarDays').mockImplementation(() => {
      throw new Error('boom');
    });
    const { db } = await renderWithProviders(<Probe />, { db: seededDb() });

    expect(latest().days).toEqual([]);
    expect(listErrors(db).map((entry) => entry.action)).toContain('carregar calendário');
  });

  it('follows the route when its params change on a mounted hook, with the days of the new range', async () => {
    const db = seededDb();
    // A fresh element each time, inside the same providers, so the hook keeps its state.
    const tree = () => (
      <DbProvider db={db}>
        <Probe />
      </DbProvider>
    );
    const { rerender } = await render(tree());
    expect(latest().view).toBe('week');

    mockParams = { view: 'day', date: '2026-12-02' };
    await rerender(tree());
    expect(latest()).toMatchObject({ view: 'day', date: '2026-12-02' });
    expect(latest().days.map((d) => d.date)).toEqual(['2026-12-02']);

    mockParams = { view: 'month', date: '2027-01-15' };
    await rerender(tree());
    expect(latest()).toMatchObject({ view: 'month', date: '2027-01-15' });
    expectEveryRenderConsistent();
  });
});
