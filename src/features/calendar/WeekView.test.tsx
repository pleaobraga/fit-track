import { fireEvent, screen, within } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import type { CalendarDay, DayEntry, WorkoutEntry } from '@/db/repositories/planning';
import { colors, spacing } from '@/theme/tokens';

import { WeekView } from './WeekView';
import { measureLines } from '@/testing/cutText';
import { renderWithProviders } from '@/testing/renderWithProviders';

const WEEK = [
  '2026-11-30',
  '2026-12-01',
  '2026-12-02',
  '2026-12-03',
  '2026-12-04',
  '2026-12-05',
  '2026-12-06',
];

/** The parts of a title of these tests: "Ficha A, variação A1" is "Ficha A" with the tag "A1". */
function partsOf(title: string): WorkoutEntry['titleParts'] {
  const [name = title, variation = null] = title.split(', variação ');
  return { name, variation };
}

function workout(overrides: Partial<WorkoutEntry> = {}): WorkoutEntry {
  const entry: WorkoutEntry = {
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
  return { ...entry, titleParts: overrides.titleParts ?? partsOf(entry.title) };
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

function week(entries: Record<string, DayEntry[]>): CalendarDay[] {
  return WEEK.map((date) => ({ date, entries: entries[date] ?? [] }));
}

async function renderWeek(days: CalendarDay[], today = '2026-12-03', onPressDay = jest.fn()) {
  await renderWithProviders(<WeekView days={days} today={today} onPressDay={onPressDay} />);
  return onPressDay;
}

describe('WeekView', () => {
  it('shows one row per day, with its number and short weekday', async () => {
    await renderWeek(week({}));

    const first = screen.getByTestId('week-day-2026-11-30');
    expect(within(first).getByText('30')).toBeOnTheScreen();
    expect(within(first).getByText('seg')).toBeOnTheScreen();
    const last = screen.getByTestId('week-day-2026-12-06');
    expect(within(last).getByText('6')).toBeOnTheScreen();
    expect(within(last).getByText('dom')).toBeOnTheScreen();
    expect(screen.getAllByTestId(/^week-day-/)).toHaveLength(7);
  });

  it('shows a done workout with its duration, and no duration when the times are unknown', async () => {
    await renderWeek(
      week({
        '2026-11-30': [workout()],
        '2026-12-01': [
          workout({ workoutId: 'w2', title: 'Ficha B', letter: 'B', timesKnown: false }),
        ],
      }),
    );

    const done = screen.getByTestId('week-day-2026-11-30');
    expect(within(done).getByText('Ficha A')).toBeOnTheScreen();
    expect(within(done).getByText('A1')).toBeOnTheScreen();
    expect(within(done).getByText('42 min')).toBeOnTheScreen();
    expect(within(done).getByTestId('day-mark-done')).toHaveTextContent('A');

    const unknown = screen.getByTestId('week-day-2026-12-01');
    expect(within(unknown).getByText('Ficha B')).toBeOnTheScreen();
    expect(within(unknown).queryByText(/min/)).not.toBeOnTheScreen();
  });

  it('shows an incomplete workout with the warning and its duration', async () => {
    await renderWeek(
      week({
        '2026-12-02': [
          workout({ status: 'incomplete', title: 'Ficha B, variação B1', durationMs: 18 * 60_000 }),
        ],
        '2026-12-01': [workout({ status: 'incomplete', timesKnown: false, title: 'Ficha C' })],
      }),
    );

    const incomplete = screen.getByTestId('week-day-2026-12-02');
    expect(within(incomplete).getByText('não concluído, 18 min')).toBeOnTheScreen();
    expect(within(incomplete).getByTestId('day-mark-incomplete')).toBeOnTheScreen();
    // Nothing to count when the times were never set.
    expect(
      within(screen.getByTestId('week-day-2026-12-01')).getByText('não concluído'),
    ).toBeOnTheScreen();
  });

  it('shows an absence with "não fui"', async () => {
    await renderWeek(
      week({
        '2026-12-01': [
          {
            kind: 'absence',
            routineId: 'r1',
            title: 'Ficha B, variação B1',
            titleParts: { name: 'Ficha B', variation: 'B1' },
            letter: 'B',
          },
        ],
      }),
    );

    const absent = screen.getByTestId('week-day-2026-12-01');
    expect(within(absent).getByText('Ficha B')).toBeOnTheScreen();
    expect(within(absent).getByText('B1')).toBeOnTheScreen();
    expect(within(absent).getByText('não fui')).toBeOnTheScreen();
    expect(within(absent).getByTestId('day-mark-absence')).toBeOnTheScreen();
  });

  it('shows a planned day with its estimate, and "hoje" only on today', async () => {
    await renderWeek(
      week({
        '2026-12-03': [planned],
        '2026-12-05': [
          {
            ...planned,
            title: 'Ficha A, variação A2',
            titleParts: partsOf('Ficha A, variação A2'),
            letter: 'A',
          },
        ],
      }),
    );

    const today = screen.getByTestId('week-day-2026-12-03');
    expect(within(today).getByText('hoje')).toBeOnTheScreen();
    expect(within(today).getByText('50 min')).toBeOnTheScreen();
    expect(within(today).queryByText(/cerca de/)).not.toBeOnTheScreen();
    expect(within(today).getByTestId('day-mark-planned')).toHaveTextContent('C');
    const later = screen.getByTestId('week-day-2026-12-05');
    expect(within(later).getByText('50 min')).toBeOnTheScreen();
    expect(within(later).queryByText('hoje')).not.toBeOnTheScreen();
    expect(screen.getAllByText('hoje')).toHaveLength(1);
  });

  it('shows rest on a day with nothing', async () => {
    await renderWeek(week({ '2026-11-30': [workout()] }));

    const rest = screen.getByTestId('week-day-2026-12-02');
    expect(within(rest).getByText('descanso')).toBeOnTheScreen();
    expect(within(rest).getByTestId('rest-icon')).toBeOnTheScreen();
    expect(screen.getAllByText('descanso')).toHaveLength(6);
  });

  it('shows both workouts of a day with two', async () => {
    await renderWeek(
      week({
        '2026-12-01': [
          workout({ workoutId: 'w1', title: 'Ficha A, variação A1', letter: 'A' }),
          workout({
            workoutId: 'w2',
            title: 'Ficha B, variação B1',
            letter: 'B',
            status: 'incomplete',
            durationMs: 18 * 60_000,
          }),
        ],
      }),
    );

    const day = screen.getByTestId('week-day-2026-12-01');
    expect(within(day).getByText('Ficha A')).toBeOnTheScreen();
    expect(within(day).getByText('A1')).toBeOnTheScreen();
    expect(within(day).getByText('Ficha B')).toBeOnTheScreen();
    expect(within(day).getByText('B1')).toBeOnTheScreen();
    expect(within(day).getByText('42 min')).toBeOnTheScreen();
    expect(within(day).getByText('não concluído, 18 min')).toBeOnTheScreen();
    expect(within(day).getByTestId('day-mark-done')).toHaveTextContent('A');
    expect(within(day).getByTestId('day-mark-incomplete')).toHaveTextContent('B');
    // One row for the day, not two.
    expect(screen.getAllByTestId(/^week-day-/)).toHaveLength(7);
  });

  describe('the place of a workout', () => {
    it('shows the place after the time, on the same line', async () => {
      await renderWeek(week({ '2026-11-30': [workout({ placeName: 'Smart Fit Centro' })] }));

      const day = screen.getByTestId('week-day-2026-11-30');
      const line = within(day).getByTestId('week-detail-w1');
      expect(StyleSheet.flatten(line.props.style).flexDirection).toBe('row');
      expect(within(line).getByText('42 min')).toBeOnTheScreen();
      expect(within(line).getByText('Smart Fit Centro')).toBeOnTheScreen();
      expect(within(line).getByLabelText('Local: Smart Fit Centro')).toBeOnTheScreen();
      const time = within(line).getByText('42 min');
      expect(time.props.numberOfLines).toBeUndefined();
    });

    it('cuts a long name on one line and never cuts or shrinks the time', async () => {
      const name = 'Academia do Bairro Alto da Boa Vista 24h';
      await renderWeek(week({ '2026-11-30': [workout({ placeName: name })] }));

      const place = screen.getByText(name);
      expect(place.props.numberOfLines).toBe(1);
      expect(StyleSheet.flatten(place.props.style)).toEqual(
        expect.objectContaining({ flexShrink: 1 }),
      );
      const timeGroup = screen.getByText('42 min').parent;
      expect(StyleSheet.flatten(timeGroup?.props.style)).toEqual(
        expect.objectContaining({ flexShrink: 0 }),
      );
    });

    it('puts a gap between the time and the pin', async () => {
      await renderWeek(week({ '2026-11-30': [workout({ placeName: 'Smart Fit Centro' })] }));

      const line = screen.getByTestId('week-detail-w1');
      expect(StyleSheet.flatten(line.props.style).gap).toBe(spacing.lg);
    });

    it('keeps the place muted, not yellow, on a not-concluded workout', async () => {
      await renderWeek(
        week({
          '2026-12-03': [
            workout({
              status: 'incomplete',
              durationMs: 31 * 60_000,
              placeName: 'Smart Fit Centro',
            }),
          ],
        }),
      );

      const day = screen.getByTestId('week-day-2026-12-03');
      const warning = within(day).getByText('não concluído, 31 min');
      expect(StyleSheet.flatten(warning.props.style).color).toBe(colors.accent);
      const place = within(day).getByText('Smart Fit Centro');
      expect(StyleSheet.flatten(place.props.style).color).toBe(colors.textMuted);
      expect(within(day).getByTestId('week-detail-w1')).toContainElement(place);
    });

    it('shows the place of a workout in progress', async () => {
      await renderWeek(
        week({
          '2026-12-03': [workout({ status: 'in_progress', placeName: 'Bluefit Savassi' })],
        }),
      );

      const line = screen.getByTestId('week-detail-w1');
      expect(within(line).getByText('em andamento')).toBeOnTheScreen();
      expect(within(line).getByText('Bluefit Savassi')).toBeOnTheScreen();
    });

    it('shows the place alone when a done workout has no times', async () => {
      await renderWeek(
        week({ '2026-12-01': [workout({ timesKnown: false, placeName: 'Smart Fit Centro' })] }),
      );

      const line = screen.getByTestId('week-detail-w1');
      expect(within(line).getByText('Smart Fit Centro')).toBeOnTheScreen();
      expect(within(line).queryByText(/min/)).not.toBeOnTheScreen();
    });

    it('shows nothing more for a workout without a place', async () => {
      await renderWeek(
        week({
          '2026-11-30': [workout()],
          '2026-12-02': [workout({ workoutId: 'w2', status: 'incomplete' })],
          '2026-12-03': [workout({ workoutId: 'w3', status: 'in_progress' })],
        }),
      );

      expect(screen.queryByLabelText(/^Local:/)).not.toBeOnTheScreen();
    });

    it('leaves a planned entry and an absence as they were', async () => {
      await renderWeek(
        week({
          '2026-12-01': [
            {
              kind: 'absence',
              routineId: 'r1',
              title: 'Ficha B',
              titleParts: { name: 'Ficha B', variation: null },
              letter: 'B',
            },
          ],
          '2026-12-04': [planned],
        }),
      );

      expect(screen.queryByLabelText(/^Local:/)).not.toBeOnTheScreen();
      expect(screen.getByText('não fui')).toBeOnTheScreen();
      expect(screen.getByText('50 min')).toBeOnTheScreen();
    });
  });

  it('highlights today', async () => {
    await renderWeek(week({}), '2026-12-02');

    const todayStyle = StyleSheet.flatten(screen.getByTestId('week-day-2026-12-02').props.style);
    const otherStyle = StyleSheet.flatten(screen.getByTestId('week-day-2026-12-01').props.style);
    expect(todayStyle.backgroundColor).toBe(colors.surface1);
    expect(otherStyle.backgroundColor).not.toBe(colors.surface1);
  });

  it('gives the date of the day that was pressed', async () => {
    const onPressDay = await renderWeek(week({ '2026-12-04': [planned] }));

    await fireEvent.press(screen.getByTestId('week-day-2026-12-04'));
    expect(onPressDay).toHaveBeenCalledWith('2026-12-04');
    await fireEvent.press(screen.getByTestId('week-day-2026-12-06'));
    expect(onPressDay).toHaveBeenLastCalledWith('2026-12-06');
  });

  it('sends the variation tag below a name that leaves no room for it (mockup 219 · option 1)', async () => {
    const withVariation: DayEntry = {
      ...planned,
      titleParts: { name: 'Ficha de membros inferiores', variation: 'Inferiores' },
    };
    await renderWeek(week({ '2026-12-03': [withVariation] }));
    expect(
      StyleSheet.flatten(screen.getByTestId('week-title-2026-12-03-0').props.style).flexWrap,
    ).toBe('wrap');
  });

  describe('the whole name of a cut name (mockup 223)', () => {
    it('opens on a long press of the day', async () => {
      const onPressDay = await renderWeek(week({ '2026-12-03': [planned] }));
      await measureLines('week-title-2026-12-03-0-measure', 2);
      await fireEvent(screen.getByTestId('week-day-2026-12-03'), 'longPress');
      expect(screen.getByText('FICHA')).toBeOnTheScreen();
      expect(onPressDay).not.toHaveBeenCalled();
    });

    it('does nothing when no name of the day is cut', async () => {
      await renderWeek(week({ '2026-12-03': [planned] }));
      await measureLines('week-title-2026-12-03-0-measure', 1);
      await fireEvent(screen.getByTestId('week-day-2026-12-03'), 'longPress');
      expect(screen.queryByText('FICHA')).not.toBeOnTheScreen();
    });
  });

  it('writes a planned estimate of an hour or more in hours and minutes', async () => {
    await renderWeek(week({ '2026-12-03': [{ ...planned, estimatedSeconds: 75 * 60 }] }));
    const today = screen.getByTestId('week-day-2026-12-03');
    expect(within(today).getByText('1 h 15 min')).toBeOnTheScreen();
  });
});
