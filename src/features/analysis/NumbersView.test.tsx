import { StyleSheet } from 'react-native';
import { fireEvent, screen, within } from '@testing-library/react-native';

import type { Db } from '@/db/types';
import { doExercise, evolutionDb, repSets, timeSets } from '@/testing/evolutionFixtures';
import { renderWithProviders } from '@/testing/renderWithProviders';
import { colors } from '@/theme/tokens';

import { NumbersView } from './NumbersView';
import { useEvolution } from './useEvolution';

jest.mock('expo-router', () => {
  const { useEffect } = jest.requireActual<typeof import('react')>('react');
  return { useFocusEffect: (effect: () => void) => useEffect(effect, [effect]) };
});

beforeEach(() => {
  // Tuesday, 01/12/2026: three months back is 01/09, so the whole history below is in the period.
  jest.useFakeTimers({
    now: new Date(2026, 11, 1, 12, 0).getTime(),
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

/** The numbers view of an exercise, the way the screen feeds it. */
function Numbers({ id }: { id: string }) {
  return <NumbersView evolution={useEvolution(id)} />;
}

async function renderNumbers(db: Db, id: string) {
  return renderWithProviders(<Numbers id={id} />, { db });
}

/**
 * The eight workouts of the bench press of mockup 30 (the sequence of `benchSessions`), all of
 * "Ficha A, Foco peito": the 20/10 and the 18/11 with the exercise third, the others first.
 */
function benchHistory() {
  const bench = evolutionDb('reps');
  const { db, routineId, name } = bench;
  const day = (month: number, date: number, sets: [number, number][], third = false) =>
    doExercise(db, routineId, name, new Date(2026, month - 1, date, 18), repSets(...sets), third);
  const ids = {
    sep29: day(9, 29, [
      [65, 10],
      [70, 8],
    ]),
    oct06: day(10, 6, [
      [65, 10],
      [70, 9],
    ]),
    oct13: day(10, 13, [
      [70, 10],
      [72.5, 6],
    ]),
    oct20: day(
      10,
      20,
      [
        [62.5, 10],
        [67.5, 6],
      ],
      true,
    ),
    nov03: day(11, 3, [
      [70, 10],
      [72.5, 8],
    ]),
    nov11: day(11, 11, [
      [70, 10],
      [75, 7],
    ]),
    nov18: day(
      11,
      18,
      [
        [65, 10],
        [70, 6],
      ],
      true,
    ),
    nov26: day(11, 26, [
      [70, 10],
      [75, 8],
    ]),
  };
  return { ...bench, ids };
}

const block = (id: string) => within(screen.getByTestId(`number-block-${id}`));

describe('NumbersView', () => {
  it('opens comparing with the previous time, newest first, with values and arrows', async () => {
    const { db, exerciseId, ids } = benchHistory();

    await renderNumbers(db, exerciseId);

    expect(screen.getByText('Comparar com')).toBeOnTheScreen();
    expect(screen.getByRole('radio', { name: 'vez anterior' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'mesma posição' })).not.toBeChecked();
    // One table (mockup 162): the column titles in capitals on the recessed strip at its top.
    const headers = screen.getByTestId('numbers-headers');
    expect(headers).toHaveStyle({ backgroundColor: colors.surface0, borderColor: colors.line1 });
    for (const header of ['DATA', 'MAIOR CARGA', 'REPS', 'TRABALHO']) {
      expect(within(headers).getByText(header)).toHaveStyle({ color: colors.textMuted });
    }
    expect(
      screen.getAllByTestId(/^number-block-/).map((item) => String(item.props.testID)),
    ).toEqual(
      [ids.nov26, ids.nov18, ids.nov11, ids.nov03, ids.oct20, ids.oct13, ids.oct06, ids.sep29].map(
        (id) => `number-block-${id}`,
      ),
    );

    // 26/11 against 18/11: 75 against 70 kg, 8 against 6 reps, 1.300 against 1.070 kg of work.
    const latest = block(ids.nov26);
    expect(latest.getByText('26/11')).toBeOnTheScreen();
    expect(latest.getByText('1º exercício')).toBeOnTheScreen();
    expect(latest.getByText('75')).toBeOnTheScreen();
    expect(latest.getAllByText('kg')[0]).toHaveStyle({ color: colors.textMuted });
    expect(latest.getByText('8')).toBeOnTheScreen();
    expect(latest.getByText('1.300')).toBeOnTheScreen();
    expect(latest.getByText('5 kg')).toBeOnTheScreen();
    expect(latest.getByText('2 reps')).toBeOnTheScreen();
    expect(latest.getByText('230 kg')).toBeOnTheScreen();
    expect(latest.getAllByTestId('diff-up')).toHaveLength(3);

    // 18/11 against 11/11 went down in all three.
    const middle = block(ids.nov18);
    expect(middle.getByText('5 kg')).toBeOnTheScreen();
    expect(middle.getByText('1 rep')).toBeOnTheScreen();
    expect(middle.getByText('155 kg')).toBeOnTheScreen();
    expect(middle.getAllByTestId('diff-down')).toHaveLength(3);

    // 06/10 against 29/09: the same load, a rep and 70 kg more.
    const equal = block(ids.oct06);
    expect(equal.getByText('=')).toBeOnTheScreen();
    expect(equal.getByText('1 rep')).toBeOnTheScreen();
    expect(equal.getByText('70 kg')).toBeOnTheScreen();
  });

  it('compares with the last workout in the same position', async () => {
    const { db, exerciseId, ids } = benchHistory();
    await renderNumbers(db, exerciseId);

    await fireEvent.press(screen.getByRole('radio', { name: 'mesma posição' }));

    expect(screen.getByRole('radio', { name: 'mesma posição' })).toBeChecked();
    // 18/11 (3º) against 20/10 (3º): 70 against 67,5 kg, the same 6 reps, 40 kg more work.
    const third = block(ids.nov18);
    expect(third.getByText('2,5 kg')).toBeOnTheScreen();
    expect(third.getByText('=')).toBeOnTheScreen();
    expect(third.getByText('40 kg')).toBeOnTheScreen();
    // 26/11 (1º) against 11/11 (1º), skipping the 18/11.
    const first = block(ids.nov26);
    expect(first.getByText('=')).toBeOnTheScreen();
    expect(first.getByText('1 rep')).toBeOnTheScreen();
    expect(first.getByText('75 kg')).toBeOnTheScreen();
  });

  it('says "primeira vez nesta posição" and "primeiro treino do período"', async () => {
    const { db, exerciseId, ids } = benchHistory();
    await renderNumbers(db, exerciseId);

    // The oldest has nothing before it, whichever the comparison.
    expect(block(ids.sep29).getByText('primeiro treino do período')).toBeOnTheScreen();
    expect(block(ids.sep29).queryByTestId('diff-up')).not.toBeOnTheScreen();
    expect(screen.queryByText('primeira vez nesta posição')).not.toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('radio', { name: 'mesma posição' }));

    // The 20/10 was the first workout of the 3º.
    const first = block(ids.oct20);
    expect(first.getByText('primeira vez nesta posição')).toBeOnTheScreen();
    expect(first.getByText('primeira vez nesta posição')).toHaveStyle({ color: colors.textMuted });
    expect(first.queryByTestId('diff-down')).not.toBeOnTheScreen();
    expect(block(ids.sep29).getByText('primeiro treino do período')).toBeOnTheScreen();
  });

  it('highlights a block whose position changed and says from where', async () => {
    const { db, exerciseId, ids } = benchHistory();
    await renderNumbers(db, exerciseId);

    const changed = block(ids.nov26);
    expect(changed.getByText('mudou de 3º para 1º')).toHaveStyle({ color: colors.accent });
    expect(screen.getByTestId(`number-block-${ids.nov26}`)).toHaveStyle({
      backgroundColor: colors.accentSurface,
    });
    expect(block(ids.nov18).getByText('mudou de 1º para 3º')).toBeOnTheScreen();
    // 11/11 followed a workout in the same position.
    expect(block(ids.nov11).queryByText(/mudou/)).not.toBeOnTheScreen();
    expect(screen.getByTestId(`number-block-${ids.nov11}`)).not.toHaveStyle({
      backgroundColor: colors.accentSurface,
    });
    // Rows of one table: no gap between them, a hairline above each, and the last closes the card.
    expect(screen.queryByTestId('evolution-gap')).not.toBeOnTheScreen();
    expect(screen.getByTestId(`number-block-${ids.nov11}`)).toHaveStyle({
      borderTopWidth: 1,
      borderColor: colors.line1,
    });
    expect(screen.getByTestId(`number-block-${ids.nov11}`)).not.toHaveStyle({
      borderBottomWidth: 1,
    });
    expect(screen.getByTestId(`number-block-${ids.sep29}`)).toHaveStyle({
      borderBottomWidth: 1,
      borderBottomLeftRadius: 14,
    });
  });

  it('shows the summary per position only when there is more than one', async () => {
    const { db, exerciseId } = benchHistory();
    await renderNumbers(db, exerciseId);

    // The thin border of the other cards (mockup 163, D27).
    expect(screen.getByTestId('position-card-1')).toHaveStyle({
      borderWidth: 1,
      borderColor: colors.line1,
    });
    const usual = within(screen.getByTestId('position-card-1'));
    expect(usual.getByText('1º do treino')).toBeOnTheScreen();
    expect(usual.getByText('6 treinos')).toBeOnTheScreen();
    for (const header of ['carga média', 'reps médias', 'trabalho médio']) {
      expect(usual.getByText(header)).toBeOnTheScreen();
    }
    expect(usual.getByText('72,5')).toBeOnTheScreen();
    expect(usual.getByText('7,7')).toBeOnTheScreen();
    expect(usual.getByText('1.238')).toBeOnTheScreen();
    // The position of always is what the others are compared with.
    expect(usual.queryByTestId('diff-down')).not.toBeOnTheScreen();

    const third = within(screen.getByTestId('position-card-3'));
    expect(third.getByText('3º do treino')).toBeOnTheScreen();
    expect(third.getByText('2 treinos')).toBeOnTheScreen();
    expect(third.getByText('68,8')).toBeOnTheScreen();
    expect(third.getByText('3,7 kg')).toBeOnTheScreen();
    expect(third.getAllByTestId('diff-down')).toHaveLength(3);
    expect(
      screen.getByText('Diferenças do 3º em relação ao 1º, a posição de sempre.'),
    ).toBeOnTheScreen();
  });

  it('has no summary when every workout was in the same position', async () => {
    const { db, routineId, exerciseId, name } = evolutionDb();
    doExercise(db, routineId, name, new Date(2026, 10, 11, 18), repSets([70, 10]));
    doExercise(db, routineId, name, new Date(2026, 10, 26, 18), repSets([75, 8]));

    await renderNumbers(db, exerciseId);

    expect(screen.queryByTestId(/^position-card-/)).not.toBeOnTheScreen();
    expect(screen.queryByText(/a posição de sempre/)).not.toBeOnTheScreen();
    expect(screen.getAllByTestId(/^number-block-/)).toHaveLength(2);
    expect(screen.getByText('Comparar com')).toBeOnTheScreen();
  });

  it('says only "primeiro treino do período" for a period with a single workout', async () => {
    const { db, routineId, exerciseId, name } = evolutionDb();
    const only = doExercise(db, routineId, name, new Date(2026, 10, 26, 18), repSets([75, 8]));

    await renderNumbers(db, exerciseId);

    expect(screen.getAllByTestId(/^number-block-/)).toHaveLength(1);
    expect(block(only).getByText('primeiro treino do período')).toBeOnTheScreen();
    expect(block(only).getByText('75')).toBeOnTheScreen();
    expect(screen.queryByTestId('diff-up')).not.toBeOnTheScreen();
    expect(screen.queryByTestId('diff-down')).not.toBeOnTheScreen();
    expect(screen.queryByText('=')).not.toBeOnTheScreen();
    expect(screen.queryByTestId(/^position-card-/)).not.toBeOnTheScreen();
    // Same sentence with the other comparison.
    await fireEvent.press(screen.getByRole('radio', { name: 'mesma posição' }));
    expect(block(only).getByText('primeiro treino do período')).toBeOnTheScreen();
  });

  it('shows a bodyweight exercise with 0 kg and "=" where nothing changed', async () => {
    const { db, routineId, exerciseId, name } = evolutionDb();
    const older = doExercise(
      db,
      routineId,
      name,
      new Date(2026, 10, 11, 18),
      repSets([0, 10], [0, 10]),
    );
    const newer = doExercise(
      db,
      routineId,
      name,
      new Date(2026, 10, 26, 18),
      repSets([0, 10], [0, 10]),
    );

    await renderNumbers(db, exerciseId);

    const latest = block(newer);
    // The load and the work are 0 kg; the reps are the 10 of the set.
    expect(latest.getAllByText('0')).toHaveLength(2);
    expect(latest.getByText('10')).toBeOnTheScreen();
    expect(latest.getAllByText('kg')).toHaveLength(2);
    expect(latest.getAllByText('=')).toHaveLength(3);
    expect(latest.queryByTestId('diff-up')).not.toBeOnTheScreen();
    expect(block(older).getByText('primeiro treino do período')).toBeOnTheScreen();
  });

  it('shows the timed columns and the sentence about timed sets for a plank', async () => {
    const { db, routineId, exerciseId, name } = evolutionDb('time');
    const older = doExercise(db, routineId, name, new Date(2026, 10, 11, 18), timeSets(40, 45));
    const newer = doExercise(db, routineId, name, new Date(2026, 10, 26, 18), timeSets(45, 70));

    await renderNumbers(db, exerciseId);

    // No workout of the period had a load: the "carga" column is not there.
    for (const header of ['MAIOR TEMPO', 'TEMPO TOTAL']) {
      expect(screen.getByText(header)).toBeOnTheScreen();
    }
    expect(screen.queryByText('CARGA')).not.toBeOnTheScreen();
    expect(screen.queryByText('MAIOR CARGA')).not.toBeOnTheScreen();
    expect(
      screen.getByText('Séries por tempo não entram no trabalho (carga × repetições).'),
    ).toBeOnTheScreen();
    const latest = block(newer);
    expect(latest.getByText('1:10')).toBeOnTheScreen();
    expect(latest.getByText('1:55')).toBeOnTheScreen();
    expect(latest.queryByText('0')).not.toBeOnTheScreen();
    // 70 s against 45 s of the longest set, 115 s against 85 s in all.
    expect(latest.getByText('0:25')).toBeOnTheScreen();
    expect(latest.getByText('0:30')).toBeOnTheScreen();
    expect(latest.queryByText('=')).not.toBeOnTheScreen();
    expect(block(older).getByText('primeiro treino do período')).toBeOnTheScreen();
  });

  it('keeps the "carga" column of a plank when a workout of the period had a load', async () => {
    const { db, routineId, exerciseId, name } = evolutionDb('time');
    const older = doExercise(db, routineId, name, new Date(2026, 10, 11, 18), [
      { kind: 'work', measure: 'time', loadGrams: 10_000, seconds: 45 },
    ]);
    const newer = doExercise(db, routineId, name, new Date(2026, 10, 26, 18), timeSets(45, 70));

    await renderNumbers(db, exerciseId);

    for (const header of ['MAIOR TEMPO', 'CARGA', 'TEMPO TOTAL']) {
      expect(screen.getByText(header)).toBeOnTheScreen();
    }
    expect(block(older).getByText('10')).toBeOnTheScreen();
    expect(block(newer).getByText('0')).toBeOnTheScreen();
  });

  it('leaves "carga média" out of the summary per position of a plank with no load', async () => {
    const { db, routineId, exerciseId, name } = evolutionDb('time');
    doExercise(db, routineId, name, new Date(2026, 10, 11, 18), timeSets(40));
    doExercise(db, routineId, name, new Date(2026, 10, 18, 18), timeSets(35), true);
    doExercise(db, routineId, name, new Date(2026, 10, 26, 18), timeSets(50));

    await renderNumbers(db, exerciseId);

    const third = within(screen.getByTestId('position-card-3'));
    expect(third.getByText('tempo médio')).toBeOnTheScreen();
    expect(third.getByText('total médio')).toBeOnTheScreen();
    expect(screen.queryByText('carga média')).not.toBeOnTheScreen();
    expect(third.queryByText('kg')).not.toBeOnTheScreen();
    expect(third.getAllByTestId('diff-down')).toHaveLength(2);
    expect(screen.getByTestId('position-card-3')).toHaveAccessibleName(
      '3º do treino, 1 treino. tempo médio 35 s, 10 segundos a menos. total médio 35 s, 10 segundos a menos',
    );
  });

  it('does not read the "carga" of a plank with no load to the screen reader', async () => {
    const { db, routineId, exerciseId, name } = evolutionDb('time');
    doExercise(db, routineId, name, new Date(2026, 10, 11, 18), timeSets(40, 45));
    const newer = doExercise(db, routineId, name, new Date(2026, 10, 26, 18), timeSets(45, 70));

    await renderNumbers(db, exerciseId);

    const label = String(screen.getByTestId(`number-block-${newer}`).props.accessibilityLabel);
    expect(label).toContain('maior tempo 1 min 10 s');
    expect(label).toContain('tempo total 1 min 55 s');
    expect(label).not.toContain('carga');
  });

  it('does not say anything about timed sets for an exercise by repetitions', async () => {
    const { db, exerciseId } = benchHistory();

    await renderNumbers(db, exerciseId);

    expect(screen.queryByText(/Séries por tempo/)).not.toBeOnTheScreen();
  });

  it('reads a block as one stop: date, position, each value with its difference, and the change', async () => {
    const { db, exerciseId, ids } = benchHistory();
    await renderNumbers(db, exerciseId);

    expect(screen.getByTestId(`number-block-${ids.nov26}`)).toHaveAccessibleName(
      '26/11, 1º exercício. maior carga 75 kg, 5 kg a mais. reps 8, 2 repetições a mais. trabalho 1.300 kg, 230 kg a mais. mudou de 3º para 1º',
    );
    expect(screen.getByTestId(`number-block-${ids.sep29}`)).toHaveAccessibleName(
      '29/09, 1º exercício. maior carga 70 kg. reps 8. trabalho 1.210 kg. primeiro treino do período',
    );
    expect(screen.getByTestId(`number-block-${ids.oct06}`)).toHaveAccessibleName(
      '06/10, 1º exercício. maior carga 70 kg, igual. reps 9, 1 repetição a mais. trabalho 1.280 kg, 70 kg a mais',
    );
  });

  it('keeps each number on one line, shrinking to fit, with 8 dp before it (mockup 221)', async () => {
    const { db, exerciseId } = benchHistory();
    await renderNumbers(db, exerciseId);
    const [cell] = screen.getAllByTestId('number-cell');
    expect(StyleSheet.flatten(cell?.props.style).paddingLeft).toBeGreaterThanOrEqual(8);
    const [value] = screen.getAllByTestId('number-value');
    expect(value).toHaveProp('numberOfLines', 1);
    expect(value).toHaveProp('adjustsFontSizeToFit', true);
  });
});
