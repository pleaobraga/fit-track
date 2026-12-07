import { fireEvent, render, screen, within } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import type { CalendarDay, DayEntry, WorkoutEntry } from '@/db/repositories/planning';
import { monthGrid } from '@/domain/planning/calendar';
import { colors, spacing } from '@/theme/tokens';

import { MonthView } from './MonthView';

function workout(overrides: Partial<WorkoutEntry> = {}): WorkoutEntry {
  return {
    kind: 'workout',
    workoutId: 'w1',
    title: 'Ficha A, variação A1',
    titleParts: { name: 'Ficha A', variation: 'A1' },
    letter: 'A',
    status: 'completed',
    timesKnown: true,
    startedAt: 0,
    endedAt: 0,
    durationMs: 42 * 60_000,
    estimatedSeconds: 44 * 60,
    placeName: null,
    ...overrides,
  };
}

const planned: DayEntry = {
  kind: 'planned',
  routineId: 'r1',
  variationIndex: 0,
  title: 'Ficha C',
  titleParts: { name: 'Ficha C', variation: null },
  letter: 'C',
  groups: [],
  exerciseCount: 3,
  estimatedSeconds: 50 * 60,
};

/** The days `useCalendar` gives for a month: every day of its full weeks, with the given entries. */
function month(year: number, monthNumber: number, entries: Record<string, DayEntry[]> = {}) {
  return monthGrid(year, monthNumber)
    .flat()
    .map((date): CalendarDay => ({ date, entries: entries[date] ?? [] }));
}

async function renderMonth(
  days: CalendarDay[],
  { year = 2026, monthNumber = 12, today = '2026-12-03' } = {},
) {
  const onPressDay = jest.fn();
  await render(
    <MonthView year={year} month={monthNumber} days={days} today={today} onPressDay={onPressDay} />,
  );
  return onPressDay;
}

// The narrowest phone the app targets: the Galaxy S23 reports 360dp at its default display scale.
const SCREEN_WIDTH = 360;
const GRID_BORDER = 1;
const CELL_DIVIDER = 1;
const CELLS_PER_WEEK = 7;
/** The width a cell leaves for its content: the screen, less its padding, the grid border and a divider. */
const NARROWEST_CELL_CONTENT =
  (SCREEN_WIDTH - 2 * spacing.xl - 2 * GRID_BORDER) / CELLS_PER_WEEK - CELL_DIVIDER;

function cell(date: string) {
  return screen.getByTestId(`month-day-${date}`);
}

describe('MonthView', () => {
  it('shows full weeks, with the days of the neighbouring months', async () => {
    await renderMonth(month(2026, 12));

    ['seg', 'ter', 'qua', 'qui', 'sex', 'sáb', 'dom'].forEach((name) => {
      expect(screen.getAllByText(name)).toHaveLength(1);
    });
    const dates = screen.getAllByTestId(/^month-day-\d{4}-/).map((item) => item.props.testID);
    // December 2026 starts on a Tuesday and ends on a Thursday: five weeks.
    expect(dates).toHaveLength(35);
    expect(dates[0]).toBe('month-day-2026-11-30');
    expect(dates[34]).toBe('month-day-2027-01-03');
    expect(within(cell('2026-11-30')).getByText('30')).toBeOnTheScreen();
    expect(within(cell('2027-01-03')).getByText('3')).toBeOnTheScreen();
    expect(within(cell('2026-12-15')).getByText('15')).toBeOnTheScreen();

    const outside = StyleSheet.flatten(
      within(cell('2026-11-30')).getByTestId('month-day-content').props.style,
    );
    const inside = StyleSheet.flatten(
      within(cell('2026-12-15')).getByTestId('month-day-content').props.style,
    );
    expect(outside.opacity).toBeLessThan(1);
    expect(inside.opacity).toBeUndefined();
  });

  it('shows the mark of each day with something, and none on rest days', async () => {
    await renderMonth(
      month(2026, 12, {
        '2026-12-01': [workout()],
        '2026-12-02': [workout({ status: 'incomplete', letter: 'B' })],
        '2026-12-03': [planned],
        '2026-12-04': [
          {
            kind: 'absence',
            routineId: 'r1',
            title: 'Ficha B',
            titleParts: { name: 'Ficha B', variation: null },
            letter: 'B',
          },
        ],
      }),
    );

    expect(within(cell('2026-12-01')).getByTestId('day-mark-done')).toHaveTextContent('A');
    expect(within(cell('2026-12-02')).getByTestId('day-mark-incomplete')).toHaveTextContent('B');
    expect(within(cell('2026-12-03')).getByTestId('day-mark-planned')).toHaveTextContent('C');
    expect(within(cell('2026-12-04')).getByTestId('day-mark-absence')).toHaveTextContent('B');
    // A rest day, and a day of the neighbouring month with nothing: no mark.
    expect(within(cell('2026-12-05')).queryByTestId(/^day-mark-/)).not.toBeOnTheScreen();
    expect(within(cell('2026-11-30')).queryByTestId(/^day-mark-/)).not.toBeOnTheScreen();
  });

  it('dims the mark of a day of a neighbouring month', async () => {
    await renderMonth(
      month(2026, 12, { '2026-11-30': [workout()], '2026-12-01': [workout({ letter: 'B' })] }),
    );

    const outside = within(cell('2026-11-30')).getByTestId('month-day-content');
    expect(within(outside).getByTestId('day-mark-done')).toBeOnTheScreen();
    expect(StyleSheet.flatten(outside.props.style).opacity).toBeLessThan(1);
    const inside = within(cell('2026-12-01')).getByTestId('month-day-content');
    expect(StyleSheet.flatten(inside.props.style).opacity).toBeUndefined();
  });

  it('shows two marks on a day with two workouts', async () => {
    await renderMonth(
      month(2026, 12, {
        '2026-12-01': [
          workout({ workoutId: 'w1', letter: 'A' }),
          workout({ workoutId: 'w2', letter: 'B', status: 'incomplete' }),
        ],
      }),
    );

    const day = cell('2026-12-01');
    expect(within(day).getByTestId('day-mark-done')).toHaveTextContent('A');
    expect(within(day).getByTestId('day-mark-incomplete')).toHaveTextContent('B');
    expect(within(day).getAllByTestId(/^day-mark-/)).toHaveLength(2);
    expect(screen.getAllByTestId(/^month-day-\d{4}-/)).toHaveLength(35);
  });

  it('fits two marks side by side in a cell on a 360dp screen', async () => {
    await renderMonth(
      month(2026, 12, {
        '2026-12-01': [workout({ workoutId: 'w1' }), workout({ workoutId: 'w2', letter: 'B' })],
      }),
    );

    const [first, second] = within(cell('2026-12-01')).getAllByTestId(/^day-mark-/);
    const markWidth = StyleSheet.flatten(first?.props.style).width;
    expect(StyleSheet.flatten(second?.props.style).width).toBe(markWidth);
    const gap = StyleSheet.flatten(
      within(cell('2026-12-01')).getByTestId('month-day-marks').props.style,
    ).gap;
    expect(2 * markWidth + gap).toBeLessThanOrEqual(NARROWEST_CELL_CONTENT);
  });

  it('highlights today', async () => {
    await renderMonth(month(2026, 12), { today: '2026-12-02' });

    const todayStyle = StyleSheet.flatten(cell('2026-12-02').props.style);
    const otherStyle = StyleSheet.flatten(cell('2026-12-01').props.style);
    expect(todayStyle.backgroundColor).toBe(colors.surface1);
    expect(otherStyle.backgroundColor).not.toBe(colors.surface1);
  });

  it('shows the legend with the four kinds of mark', async () => {
    await renderMonth(month(2026, 12));

    const legend = screen.getByTestId('month-legend');
    expect(within(legend).getByText('feito')).toBeOnTheScreen();
    expect(within(legend).getByText('planejado')).toBeOnTheScreen();
    expect(within(legend).getByText('não concluído')).toBeOnTheScreen();
    expect(within(legend).getByText('não fui')).toBeOnTheScreen();
    expect(within(legend).getByTestId('day-mark-done')).toBeOnTheScreen();
    expect(within(legend).getByTestId('day-mark-planned')).toBeOnTheScreen();
    expect(within(legend).getByTestId('day-mark-incomplete')).toBeOnTheScreen();
    expect(within(legend).getByTestId('day-mark-absence')).toBeOnTheScreen();
    expect(within(legend).getAllByTestId(/^day-mark-/)).toHaveLength(4);
  });

  it('gives the date of the day that was pressed, even from another month', async () => {
    const onPressDay = await renderMonth(month(2026, 12));

    await fireEvent.press(cell('2026-12-09'));
    expect(onPressDay).toHaveBeenCalledWith('2026-12-09');
    await fireEvent.press(cell('2026-11-30'));
    expect(onPressDay).toHaveBeenLastCalledWith('2026-11-30');
    await fireEvent.press(cell('2027-01-03'));
    expect(onPressDay).toHaveBeenLastCalledWith('2027-01-03');
  });
});
