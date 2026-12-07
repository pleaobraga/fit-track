import { render, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import type { DayEntry } from '@/db/repositories/planning';
import { colors } from '@/theme/tokens';

import { DayMark } from './DayMark';

const workout = {
  kind: 'workout',
  workoutId: 'w1',
  title: 'Ficha A, variação A1',
  titleParts: { name: 'Ficha A', variation: 'A1' },
  letter: 'A',
  status: 'completed',
  timesKnown: true,
  startedAt: 0,
  endedAt: 0,
  durationMs: 0,
  estimatedSeconds: 0,
  placeName: null,
} as const;

const planned: DayEntry = {
  kind: 'planned',
  routineId: 'r1',
  variationIndex: 0,
  title: 'Ficha B, variação B1',
  titleParts: { name: 'Ficha B', variation: 'B1' },
  letter: 'B',
  groups: [],
  exerciseCount: 4,
  estimatedSeconds: 2400,
};

const absence: DayEntry = {
  kind: 'absence',
  routineId: 'r1',
  title: 'Ficha C',
  titleParts: { name: 'Ficha C', variation: null },
  letter: 'C',
};

function styleOf(testID: string) {
  return StyleSheet.flatten(screen.getByTestId(testID).props.style);
}

describe('DayMark', () => {
  it('draws each kind of mark with its own style', async () => {
    await render(
      <>
        <DayMark entry={workout} size="row" />
        <DayMark entry={{ ...workout, status: 'incomplete' }} size="row" />
        <DayMark entry={planned} size="row" />
        <DayMark entry={absence} size="row" />
      </>,
    );

    // Done: filled accent.
    expect(styleOf('day-mark-done')).toMatchObject({ backgroundColor: colors.accentFill });
    // Not concluded: yellow outline, no fill.
    expect(styleOf('day-mark-incomplete')).toMatchObject({
      borderColor: colors.accent,
      backgroundColor: 'transparent',
    });
    // Planned: grey outline.
    expect(styleOf('day-mark-planned')).toMatchObject({
      borderColor: colors.line3,
      backgroundColor: 'transparent',
    });
    // Missed: outline in the danger colour.
    expect(styleOf('day-mark-absence')).toMatchObject({
      borderColor: colors.danger,
      backgroundColor: 'transparent',
    });
  });

  it('writes the letter of the routine, and counts a workout in progress as not concluded', async () => {
    await render(
      <>
        <DayMark entry={{ ...workout, status: 'in_progress', letter: 'B' }} size="cell" />
        <DayMark entry={absence} size="cell" />
      </>,
    );

    expect(screen.getByTestId('day-mark-incomplete')).toHaveTextContent('B');
    expect(screen.getByTestId('day-mark-absence')).toHaveTextContent('C');
  });

  it('is smaller in a cell than in a row', async () => {
    await render(
      <>
        <DayMark entry={planned} size="row" />
        <DayMark entry={absence} size="cell" />
      </>,
    );

    const row = styleOf('day-mark-planned');
    const cell = styleOf('day-mark-absence');
    expect(cell.width).toBeLessThan(row.width);
  });
});
