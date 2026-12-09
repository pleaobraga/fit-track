import { fireEvent, screen, within } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import * as analysisQueries from '@/db/repositories/analysisQueries';
import type { Db } from '@/db/types';
import { saveExercise, setExerciseLoadType } from '@/db/repositories/exercises';
import { createPlace, setWorkoutPlace } from '@/db/repositories/places';
import { listErrors } from '@/errors/errorLog';
import { finishTestWorkout } from '@/testing/analysisFixtures';
import {
  benchWorkouts,
  doExercise,
  evolutionDb,
  repSets,
  timeSets,
} from '@/testing/evolutionFixtures';
import { renderWithProviders } from '@/testing/renderWithProviders';
import {
  exerciseDraft,
  exerciseId,
  saveTestRoutine,
  seededDb,
  workSet,
} from '@/testing/routineFixtures';
import { colors } from '@/theme/tokens';

import { paint, propOf, svgText } from './charts/chartTestHelpers';
import ExerciseEvolutionScreen from './ExerciseEvolutionScreen';
import { shareCsv } from './shareCsv';
import { measureLines } from '@/testing/cutText';

const mockPush = jest.fn();
const mockBack = jest.fn();
let mockParams: { id?: string } = {};
jest.mock('expo-router', () => {
  const { useEffect } = jest.requireActual<typeof import('react')>('react');
  return {
    useRouter: () => ({ push: mockPush, back: mockBack }),
    useLocalSearchParams: () => mockParams,
    useFocusEffect: (effect: () => void) => useEffect(effect, [effect]),
  };
});

jest.mock('./shareCsv', () => ({ shareCsv: jest.fn() }));
const mockShareCsv = jest.mocked(shareCsv);

beforeEach(() => {
  mockShareCsv.mockReset().mockResolvedValue(undefined);
  mockPush.mockReset();
  mockBack.mockReset();
  mockParams = {};
  // Tuesday, 01/12/2026: three months back is 01/09 and a month back is 01/11.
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

const TIMED_LINE = 'Séries por tempo não entram no trabalho (carga × repetições).';
const LEGEND = 'fora do 1º, a posição de sempre';

/** Opens the "Cargas" of a workout of the list under the charts. */
async function openLoads(workoutId: string) {
  await fireEvent.press(
    within(screen.getByTestId(`evolution-card-${workoutId}`)).getByRole('button', {
      name: 'Cargas',
    }),
  );
}

async function renderEvolution(db: Db, id: string) {
  mockParams = { id };
  return renderWithProviders(<ExerciseEvolutionScreen />, { db });
}

/** The workout ids of the rows of the list, in the order drawn. */
function rowIds(): string[] {
  return screen
    .getAllByTestId(/^evolution-row-/)
    .map((row) => String(row.props.testID).replace('evolution-row-', ''));
}

/**
 * 11/11: 40 kg × 12 recorded as the total; then the exercise becomes "each side" and 18/11 has
 * 22,5 kg × 10 a side, recorded per side by default.
 */
function totalThenPerSide() {
  const bench = evolutionDb('reps');
  const { db, routineId, name } = bench;
  const nov11 = doExercise(db, routineId, name, new Date(2026, 10, 11, 18), repSets([40, 12]));
  setExerciseLoadType(db, bench.exerciseId, 'per_side');
  const nov18 = doExercise(db, routineId, name, new Date(2026, 10, 18, 18), repSets([22.5, 10]));
  return { ...bench, nov11, nov18 };
}

describe('ExerciseEvolutionScreen', () => {
  it('shows the name, the group tag, the view switch and the export button, and no pencil', async () => {
    const { db, exerciseId } = benchWorkouts();

    await renderEvolution(db, exerciseId);

    expect(screen.getByText('Evolução')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Voltar' })).toBeOnTheScreen();
    expect(screen.getByText('Supino reto')).toBeOnTheScreen();
    expect(screen.getByText('Peito')).toBeOnTheScreen();
    expect(screen.getByRole('radio', { name: 'Gráficos' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'Números' })).not.toBeChecked();
    expect(screen.getByRole('button', { name: 'Exportar dados' })).toBeEnabled();
    expect(screen.queryByRole('button', { name: /Editar/ })).not.toBeOnTheScreen();
    // The period opens on three months, and the choice of measure is not offered.
    expect(screen.getByRole('radio', { name: '3 meses' })).toBeChecked();
    expect(screen.getByRole('radio', { name: '1 mês' })).not.toBeChecked();
    expect(screen.queryByRole('radio', { name: 'Repetições' })).not.toBeOnTheScreen();
  });

  it('has no line about the load type under the name, whatever the type of the exercise', async () => {
    const { db, exerciseId } = totalThenPerSide();
    await renderEvolution(db, exerciseId);

    expect(screen.queryByText(/carga de cada lado/u)).not.toBeOnTheScreen();
    expect(screen.queryByText(/o trabalho conta os dois lados/u)).not.toBeOnTheScreen();
    expect(screen.getByText('Peito')).toBeOnTheScreen();
  });

  it('shows the totals of a per-side exercise: the max, the change and the chart point', async () => {
    const { db, exerciseId } = totalThenPerSide();
    await renderEvolution(db, exerciseId);

    // 11/11: 40 kg total; 18/11: 22,5 kg a side, 45 kg in total.
    expect(screen.getByText('45 kg')).toBeOnTheScreen();
    expect(screen.getByText('5 kg a mais em 3 meses')).toBeOnTheScreen();
    expect(svgText('line-label')).toBe('18/11: 45 kg');
  });

  it('shows the numbers of a per-side exercise as totals', async () => {
    const { db, exerciseId, nov11, nov18 } = totalThenPerSide();
    await renderEvolution(db, exerciseId);
    await fireEvent.press(screen.getByRole('radio', { name: 'Números' }));

    const newest = within(screen.getByTestId(`number-block-${nov18}`));
    expect(newest.getByText('45')).toBeOnTheScreen();
    expect(newest.getByText('5 kg')).toBeOnTheScreen();
    expect(newest.getByLabelText(/5 kg a mais/u)).toBeOnTheScreen();
    const older = within(screen.getByTestId(`number-block-${nov11}`));
    expect(older.getByText('40')).toBeOnTheScreen();
  });

  it('opens the sets of each workout as totals, a per-side set doubled, with no mark', async () => {
    const { db, exerciseId, nov11, nov18 } = totalThenPerSide();
    await renderEvolution(db, exerciseId);
    await openLoads(nov11);
    await openLoads(nov18);

    expect(
      within(screen.getByTestId(`evolution-row-${nov11}`)).getByLabelText('trabalho 480 kg'),
    ).toBeOnTheScreen();
    // The unit is a text of its own beside the figure: inside the figure's line its "g" was cut.
    const total = within(screen.getByTestId(`evolution-row-${nov11}`));
    expect(total.getByText('480')).toBeOnTheScreen();
    expect(total.getByText('kg')).toBeOnTheScreen();
    expect(screen.getByTestId(`evolution-loads-${nov11}`)).toHaveAccessibleName('40 × 12');
    expect(
      within(screen.getByTestId(`evolution-plates-${nov11}`)).getByText('40'),
    ).toBeOnTheScreen();
    expect(
      within(screen.getByTestId(`evolution-row-${nov18}`)).getByLabelText('trabalho 450 kg'),
    ).toBeOnTheScreen();
    expect(screen.getByTestId(`evolution-loads-${nov18}`)).toHaveAccessibleName('45 × 10');
    expect(
      within(screen.getByTestId(`evolution-plates-${nov18}`)).getByText('45'),
    ).toBeOnTheScreen();
    expect(screen.queryByText(/peso total/u)).not.toBeOnTheScreen();
  });

  it('shows a total exercise with a set recorded per side as that set doubled', async () => {
    const bench = evolutionDb('reps');
    const { db, routineId, name } = bench;
    // The exercise is "each side" while this one is done, then goes back to the total.
    setExerciseLoadType(db, bench.exerciseId, 'per_side');
    const day = doExercise(db, routineId, name, new Date(2026, 10, 11, 18), repSets([14, 10]));
    setExerciseLoadType(db, bench.exerciseId, 'total');
    await renderEvolution(db, bench.exerciseId);

    expect(screen.getByText('28 kg')).toBeOnTheScreen();
    await openLoads(day);
    expect(screen.getByTestId(`evolution-loads-${day}`)).toHaveAccessibleName('28 × 10');
    expect(within(screen.getByTestId(`evolution-plates-${day}`)).getByText('28')).toBeOnTheScreen();
  });

  it('keeps a long name to two lines', async () => {
    const db = seededDb();
    // The longest name of the exercises the app starts with.
    await renderEvolution(db, exerciseId(db, 'Elevação lateral na máquina articulada'));

    const name = screen.getByText('Elevação lateral na máquina articulada');
    expect(name).toHaveProp('numberOfLines', 2);
    expect(screen.getByText('Ombros')).toBeOnTheScreen();
  });

  it('shows the heaviest load and the work of the latest workout, and how the load changed', async () => {
    const { db, exerciseId } = benchWorkouts();

    await renderEvolution(db, exerciseId);

    expect(screen.getByText('Maior carga por treino')).toBeOnTheScreen();
    expect(screen.getByText('75 kg')).toBeOnTheScreen();
    expect(screen.getByText('5 kg a mais em 3 meses')).toBeOnTheScreen();
    expect(screen.getByText('Trabalho por treino')).toBeOnTheScreen();
    // The chart's figure, and the newest card of the list (mockup 181 · Option 1), its unit apart.
    expect(screen.getAllByText('1.300 kg')).toHaveLength(1);
    expect(screen.getAllByText('1.300')).toHaveLength(1);
    expect(screen.queryByText(TIMED_LINE)).not.toBeOnTheScreen();
    // One mark per workout in each chart.
    expect(screen.getAllByTestId(/^line-mark-/)).toHaveLength(3);
    expect(screen.getAllByTestId(/^bar-mark-/)).toHaveLength(3);
  });

  it('draws a hollow mark and the legend for a workout outside the usual position', async () => {
    const { db, exerciseId } = benchWorkouts();

    await renderEvolution(db, exerciseId);

    // The 18/11 was the 3º; the 1º is the usual one.
    expect(propOf('line-point-0', 'fill')).toEqual(paint(colors.text));
    expect(propOf('line-point-1', 'fill')).toEqual(paint(colors.surface1));
    expect(propOf('line-point-2', 'fill')).toEqual(paint(colors.text));
    expect(propOf('bar-shape-0', 'fill')).toEqual(paint(colors.accent));
    expect(propOf('bar-shape-1', 'stroke')).toEqual(paint(colors.accent));
    expect(propOf('bar-shape-1', 'fill')).not.toEqual(paint(colors.accent));
    // The legend sits under each chart.
    expect(screen.getAllByText(LEGEND)).toHaveLength(2);
    expect(
      screen.getByRole('button', {
        name: 'Maior carga por treino, 18/11: 70 kg, feito em 3º, fora da posição de sempre',
      }),
    ).toBeOnTheScreen();
  });

  it('has no legend when every workout was in the same position', async () => {
    const { db, routineId, exerciseId, name } = evolutionDb();
    doExercise(db, routineId, name, new Date(2026, 10, 11, 18), repSets([70, 10]));
    doExercise(db, routineId, name, new Date(2026, 10, 26, 18), repSets([75, 8]));

    await renderEvolution(db, exerciseId);

    expect(screen.queryByText(LEGEND)).not.toBeOnTheScreen();
    expect(propOf('line-point-0', 'fill')).toEqual(paint(colors.text));
    expect(propOf('bar-shape-0', 'fill')).toEqual(paint(colors.accent));
  });

  it('selects the same workout in both charts', async () => {
    const { db, exerciseId } = benchWorkouts();
    await renderEvolution(db, exerciseId);
    // The latest workout is selected at first.
    expect(screen.getByTestId('line-mark-2')).toBeSelected();
    expect(screen.getByTestId('bar-mark-2')).toBeSelected();
    expect(svgText('line-label')).toBe('26/11: 75 kg');
    expect(svgText('bar-label')).toBe('26/11: 1.300 kg');

    await fireEvent.press(screen.getByTestId('line-mark-0'));

    expect(screen.getByTestId('line-mark-0')).toBeSelected();
    expect(screen.getByTestId('bar-mark-0')).toBeSelected();
    expect(screen.getByTestId('line-mark-2')).not.toBeSelected();
    expect(screen.getByTestId('bar-mark-2')).not.toBeSelected();
    expect(svgText('bar-label')).toBe('11/11: 1.190 kg');

    // The second press on it clears the selection in both.
    await fireEvent.press(screen.getByTestId('bar-mark-0'));
    expect(screen.queryByTestId('line-label')).not.toBeOnTheScreen();
    expect(screen.queryByTestId('bar-label')).not.toBeOnTheScreen();
  });

  it('gives each chart a spoken title for the screen reader', async () => {
    const { db, exerciseId } = benchWorkouts();

    await renderEvolution(db, exerciseId);

    expect(screen.getByRole('header', { name: 'Maior carga por treino' })).toBeOnTheScreen();
    expect(screen.getByRole('header', { name: 'Trabalho por treino' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Maior carga por treino, 26/11: 75 kg' })).toBe(
      screen.getByTestId('line-mark-2'),
    );
    expect(screen.getByRole('button', { name: 'Trabalho por treino, 26/11: 1.300 kg' })).toBe(
      screen.getByTestId('bar-mark-2'),
    );
  });

  it('writes the scales without the unit, short enough for the axis column', async () => {
    const { db, exerciseId } = benchWorkouts();

    await renderEvolution(db, exerciseId);

    const ticks = (prefix: string) => [0, 1, 2].map((index) => svgText(`${prefix}-tick-${index}`));
    expect(ticks('line')).toEqual(['60', '70', '80']);
    expect(ticks('bar')).toEqual(['0', '700', '1.400']);
    // The column is 28 points wide: five characters of 10 pt text are the most it holds.
    for (const tick of [...ticks('line'), ...ticks('bar')]) {
      expect(tick?.length).toBeLessThanOrEqual(5);
    }
  });

  it('shortens the scale of a work of ten thousand kilograms or more to fit the axis', async () => {
    const { db, routineId, exerciseId, name } = evolutionDb();
    // 250 kg × 12 × 4 sets: 12.000 kg.
    doExercise(
      db,
      routineId,
      name,
      new Date(2026, 10, 26, 18),
      repSets([250, 12], [250, 12], [250, 12], [250, 12]),
    );

    await renderEvolution(db, exerciseId);

    // The chart's figure, and the card of the list, its unit apart.
    expect(screen.getAllByText('12.000 kg')).toHaveLength(1);
    expect(screen.getAllByText('12.000')).toHaveLength(1);
    expect([0, 1, 2].map((index) => svgText(`bar-tick-${index}`))).toEqual(['0', '6k', '12k']);
    // The number of the workout keeps every digit.
    expect(screen.getByRole('button', { name: 'Trabalho por treino, 26/11: 12.000 kg' })).toBe(
      screen.getByTestId('bar-mark-0'),
    );
  });

  it('keeps the sets behind "Cargas", opens them in place and closes them with "Ocultar" (D35)', async () => {
    const { db, exerciseId, nov26 } = benchWorkouts();

    await renderEvolution(db, exerciseId);

    // The card has the work and the button, no line of sets; the title keeps a third of the row.
    expect(screen.queryByText(/70 × 10/)).not.toBeOnTheScreen();
    expect(screen.queryByTestId(`evolution-loads-${nov26}`)).not.toBeOnTheScreen();
    expect(screen.getByTestId(`evolution-text-${nov26}`)).toHaveStyle({ minWidth: '35%' });

    await openLoads(nov26);
    const loads = screen.getByTestId(`evolution-loads-${nov26}`);
    expect(loads).toHaveAccessibleName('70 × 10, 75 × 8');
    expect(loads).toHaveStyle({ backgroundColor: colors.surface0 });
    expect(mockPush).not.toHaveBeenCalled();

    const card = within(screen.getByTestId(`evolution-card-${nov26}`));
    const hide = card.getByRole('button', { name: 'Ocultar cargas' });
    // The recessed foot of the card (mockup 181 · Option 1), in the accent colour while open.
    expect(within(hide).getByText('Ocultar cargas')).toHaveStyle({ color: colors.accent });
    expect(hide).toHaveStyle({ backgroundColor: colors.surface0 });
    await fireEvent.press(hide);
    expect(screen.queryByTestId(`evolution-loads-${nov26}`)).not.toBeOnTheScreen();
  });

  it('opens the sets of a timed exercise with their loads, one plate each', async () => {
    const { db, routineId, exerciseId, name } = evolutionDb('time');
    const loaded = Array.from({ length: 3 }, () => ({
      kind: 'work' as const,
      measure: 'time' as const,
      loadGrams: 10_000,
      seconds: 45,
    }));
    const workout = doExercise(db, routineId, name, new Date(2026, 10, 26, 18), loaded);

    await renderEvolution(db, exerciseId);
    await openLoads(workout);

    expect(screen.getByTestId(`evolution-loads-${workout}`)).toHaveAccessibleName(
      '10 kg por 45 s, 10 kg por 45 s, 10 kg por 45 s',
    );
  });

  it('lists the workouts newest first with position chip, sets and work, and says when the position changed', async () => {
    const { db, exerciseId, nov11, nov18, nov26 } = benchWorkouts();

    await renderEvolution(db, exerciseId);

    expect(screen.getByText('TREINOS COM ESTE EXERCÍCIO')).toBeOnTheScreen();
    expect(rowIds()).toEqual([nov26, nov18, nov11]);

    const latest = within(screen.getByTestId(`evolution-row-${nov26}`));
    // Where the exercise was in the workout, under the routine; the day in a square (mockup 181).
    expect(latest.getByText('1º exercício do treino')).toBeOnTheScreen();
    expect(screen.queryByTestId('position-chip')).not.toBeOnTheScreen();
    expect(latest.getByLabelText('26/11')).toBeOnTheScreen();
    expect(latest.getByText('26')).toBeOnTheScreen();
    expect(latest.getByText('NOV')).toBeOnTheScreen();
    // The variation is a tag beside the routine name (mockup 140, C3), never after a comma.
    expect(latest.getByText('Ficha A')).toBeOnTheScreen();
    expect(latest.getByText('Foco peito')).toBeOnTheScreen();
    expect(latest.queryByText('Ficha A, Foco peito')).not.toBeOnTheScreen();
    expect(latest.getByText('mudou de 3º para 1º')).toBeOnTheScreen();
    expect(latest.getByLabelText('trabalho 1.300 kg')).toBeOnTheScreen();
    expect(latest.getByText('mudou de 3º para 1º')).toHaveStyle({ color: colors.accent });

    const middle = within(screen.getByTestId(`evolution-row-${nov18}`));
    expect(middle.getByText('3º exercício do treino')).toBeOnTheScreen();
    expect(middle.getByText('mudou de 1º para 3º')).toBeOnTheScreen();
    expect(middle.getByLabelText('trabalho 1.070 kg')).toBeOnTheScreen();
    // The warm-up is not a work set.
    await openLoads(nov26);
    expect(screen.getByTestId(`evolution-loads-${nov26}`)).toHaveAccessibleName('70 × 10, 75 × 8');

    // The first one has nothing to change from.
    const first = within(screen.getByTestId(`evolution-row-${nov11}`));
    expect(first.getByText('1º exercício do treino')).toBeOnTheScreen();
    expect(first.queryByText(/mudou/)).not.toBeOnTheScreen();
  });

  it('highlights the rows whose position changed, each in a block of its own with a gap after it', async () => {
    const { db, exerciseId, nov11, nov18, nov26 } = benchWorkouts();

    await renderEvolution(db, exerciseId);

    const card = (id: string) => screen.getByTestId(`evolution-card-${id}`);
    expect(card(nov26)).toHaveStyle({ backgroundColor: colors.accentSurface, borderRadius: 14 });
    expect(card(nov18)).toHaveStyle({ backgroundColor: colors.accentSurface, borderRadius: 14 });
    expect(card(nov11)).not.toHaveStyle({ backgroundColor: colors.accentSurface });
    // Ten points between one block and the next.
    expect(screen.getAllByTestId('evolution-gap')).toHaveLength(2);
    expect(screen.getAllByTestId('evolution-gap')[0]).toHaveStyle({ height: 10 });
  });

  describe('horizontal geometry of the list', () => {
    const flat = (style: unknown) => StyleSheet.flatten(style as never) as Record<string, number>;

    /** How far from the screen's margin the content of the list starts: list, content, then the block. */
    function offsets(rowId: string) {
      const list = screen.getByTestId('evolution-list');
      const listStyle = flat(list.props.style);
      const contentStyle = flat(list.props.contentContainerStyle);
      const row = flat(screen.getByTestId(rowId).props.style);
      const toText =
        (listStyle.marginLeft ?? listStyle.marginHorizontal ?? 0) +
        (contentStyle.paddingLeft ?? contentStyle.paddingHorizontal ?? 0);
      return {
        header: toText,
        text:
          toText +
          (row.marginLeft ?? row.marginHorizontal ?? 0) +
          (row.paddingLeft ?? row.paddingHorizontal ?? 0),
        tint: toText + (row.marginLeft ?? row.marginHorizontal ?? 0),
      };
    }

    it('lines the card of a row up with the screen margin, as wide as the chart cards, with its content 12 inside', async () => {
      const { db, exerciseId, nov26 } = benchWorkouts();
      await renderEvolution(db, exerciseId);

      const { header, text, tint } = offsets(`evolution-row-${nov26}`);

      // The name, the tag and the chart cards start at the margin, and so does the card of a row
      // (mockup 98: every row is a bordered card; it no longer reaches past the margin).
      expect(header).toBe(0);
      expect(tint).toBe(0);
      expect(text).toBe(12);
      const row = flat(screen.getByTestId(`evolution-row-${nov26}`).props.style);
      expect(row.paddingHorizontal).toBe(12);
      expect(row.marginHorizontal).toBeUndefined();
    });

    it('keeps the table of the numbers view as wide as the chart cards, with the column titles over the numbers', async () => {
      const { db, exerciseId, nov26 } = benchWorkouts();
      await renderEvolution(db, exerciseId);
      await fireEvent.press(screen.getByRole('radio', { name: 'Números' }));

      const block = flat(screen.getByTestId(`number-block-${nov26}`).props.style);
      expect(block.marginHorizontal).toBeUndefined();
      // The titles sit as far in as the numbers: both have the 1 dp side border and 12 dp inside.
      expect(block.paddingHorizontal).toBe(12);
      expect(screen.getByTestId('numbers-headers')).toHaveStyle({ paddingHorizontal: 12 });
      const { text, tint } = offsets(`number-block-${nov26}`);
      expect(tint).toBe(0);
      expect(text).toBe(12);
    });

    it('leaves no gap between the rows of the numbers table (mockup 162)', async () => {
      const { db, exerciseId } = benchWorkouts();
      await renderEvolution(db, exerciseId);
      await fireEvent.press(screen.getByRole('radio', { name: 'Números' }));

      expect(screen.queryByTestId('evolution-gap')).not.toBeOnTheScreen();
    });
  });

  it('opens the analysis of a workout from the list', async () => {
    const { db, exerciseId, nov18 } = benchWorkouts();
    await renderEvolution(db, exerciseId);

    await fireEvent.press(screen.getByTestId(`evolution-row-${nov18}`));

    expect(mockPush).toHaveBeenCalledTimes(1);
    expect(mockPush).toHaveBeenCalledWith(`/analysis/workout/${nov18}`);
  });

  it('renders only the first rows of a long list', async () => {
    const { db, routineId, exerciseId, name } = evolutionDb();
    for (let day = 0; day < 40; day += 1) {
      doExercise(db, routineId, name, new Date(2026, 9, 1 + day, 18), repSets([70, 10]));
    }

    await renderEvolution(db, exerciseId);

    expect(screen.getAllByTestId(/^line-mark-/)).toHaveLength(40);
    const rows = screen.getAllByTestId(/^evolution-row-/);
    expect(rows.length).toBeGreaterThan(0);
    expect(rows.length).toBeLessThan(40);
  });

  it('changes the period of both charts and of the delta', async () => {
    const { db, routineId, exerciseId, name } = benchWorkouts();
    // Before the three months: only "Tudo" reaches it.
    doExercise(db, routineId, name, new Date(2026, 7, 15, 18), repSets([80, 10]));
    await renderEvolution(db, exerciseId);
    expect(screen.getAllByTestId(/^line-mark-/)).toHaveLength(3);

    await fireEvent.press(screen.getByRole('radio', { name: 'Tudo' }));

    expect(screen.getByRole('radio', { name: 'Tudo' })).toBeChecked();
    expect(screen.getAllByTestId(/^line-mark-/)).toHaveLength(4);
    expect(screen.getAllByTestId(/^bar-mark-/)).toHaveLength(4);
    expect(screen.getAllByTestId(/^evolution-row-/)).toHaveLength(4);
    expect(screen.getByText('5 kg a menos desde o início')).toBeOnTheScreen();
    // Back on the latest workout.
    expect(screen.getByTestId('line-mark-3')).toBeSelected();
  });

  it('shows the time charts and the line about timed sets for a plank', async () => {
    const { db, routineId, exerciseId, name } = evolutionDb('time');
    doExercise(db, routineId, name, new Date(2026, 10, 11, 18), timeSets(45));
    doExercise(db, routineId, name, new Date(2026, 10, 18, 18), timeSets(40, 40));
    const last = doExercise(db, routineId, name, new Date(2026, 10, 26, 18), timeSets(60, 50));

    await renderEvolution(db, exerciseId);

    expect(screen.getByText('Prancha')).toBeOnTheScreen();
    expect(screen.getByText('Maior tempo por treino')).toBeOnTheScreen();
    expect(screen.getByText('1:00')).toBeOnTheScreen();
    expect(screen.getByText('0:15 a mais em 3 meses')).toBeOnTheScreen();
    expect(screen.getByText('Tempo total por treino')).toBeOnTheScreen();
    // The value of the chart, and the total of the newest card under it.
    expect(screen.getAllByText('1:50')).toHaveLength(2);
    expect(screen.getByText(TIMED_LINE)).toBeOnTheScreen();
    // The scales are clocks, without the unit.
    expect([0, 1, 2].map((index) => svgText(`line-tick-${index}`))).toEqual([
      '0:30',
      '1:00',
      '1:30',
    ]);
    expect([0, 1, 2].map((index) => svgText(`bar-tick-${index}`))).toEqual([
      '0:00',
      '1:00',
      '2:00',
    ]);
    const row = within(screen.getByTestId(`evolution-row-${last}`));
    expect(row.getByText('1:50')).toBeOnTheScreen();
    expect(row.getByText('total')).toBeOnTheScreen();
  });

  it('gives the times of a plank to a screen reader in words, not as a clock', async () => {
    const { db, routineId, exerciseId, name } = evolutionDb('time');
    doExercise(db, routineId, name, new Date(2026, 10, 11, 18), timeSets(45));
    doExercise(db, routineId, name, new Date(2026, 10, 18, 18), timeSets(40, 40));
    const last = doExercise(db, routineId, name, new Date(2026, 10, 26, 18), timeSets(60, 50));

    await renderEvolution(db, exerciseId);

    expect(screen.getByLabelText('1 min')).toBeOnTheScreen();
    expect(screen.getByLabelText('15 s a mais em 3 meses')).toBeOnTheScreen();
    expect(screen.getByLabelText('1 min 50 s')).toBeOnTheScreen();
    const row = within(screen.getByTestId(`evolution-row-${last}`));
    expect(row.getByLabelText('total 1 min 50 s')).toBeOnTheScreen();
    await openLoads(last);
    expect(screen.getByTestId(`evolution-loads-${last}`)).toHaveAccessibleName('1 min, 50 s');
  });

  it('offers the measure only for an exercise with sets of both, and shows the one chosen', async () => {
    const { db, routineId, exerciseId, name } = evolutionDb();
    doExercise(db, routineId, name, new Date(2026, 10, 11, 18), repSets([70, 10]));
    doExercise(db, routineId, name, new Date(2026, 10, 26, 18), timeSets(45));
    await renderEvolution(db, exerciseId);

    expect(screen.getByRole('radio', { name: 'Repetições' })).toBeChecked();
    expect(screen.getByText('Maior carga por treino')).toBeOnTheScreen();
    expect(screen.getByText('70 kg')).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('radio', { name: 'Tempo' }));

    expect(screen.getByRole('radio', { name: 'Tempo' })).toBeChecked();
    expect(screen.getByText('Maior tempo por treino')).toBeOnTheScreen();
    // The latest value of each chart and the set in the list, all as a clock.
    expect(screen.getAllByText('0:45')).toHaveLength(3);
    expect(screen.getByText(TIMED_LINE)).toBeOnTheScreen();
    expect(screen.getAllByTestId(/^line-mark-/)).toHaveLength(1);
  });

  it('shows one point and "primeiro registro" for an exercise done once', async () => {
    const { db, routineId, exerciseId, name } = evolutionDb();
    const only = doExercise(db, routineId, name, new Date(2026, 10, 26, 18), repSets([70, 10]));

    await renderEvolution(db, exerciseId);

    expect(screen.getByText('primeiro registro')).toBeOnTheScreen();
    expect(screen.getAllByTestId(/^line-mark-/)).toHaveLength(1);
    expect(screen.getAllByTestId(/^bar-mark-/)).toHaveLength(1);
    expect(propOf('line-point-0', 'fill')).toEqual(paint(colors.text));
    expect(screen.getByTestId('bar-shape-0')).toBeOnTheScreen();
    expect(screen.queryByText(LEGEND)).not.toBeOnTheScreen();
    expect(rowIds()).toEqual([only]);
    expect(screen.getByTestId('line-mark-0')).toBeSelected();
  });

  it('says there is no workout in the period when there are older ones', async () => {
    const { db, routineId, exerciseId, name } = evolutionDb();
    doExercise(db, routineId, name, new Date(2026, 7, 15, 18), repSets([70, 10]));

    await renderEvolution(db, exerciseId);

    expect(screen.getByText('Nenhum treino neste período')).toBeOnTheScreen();
    expect(screen.queryByText('Maior carga por treino')).not.toBeOnTheScreen();
    expect(screen.queryByText('Treinos com este exercício')).not.toBeOnTheScreen();
    expect(screen.queryByText('Este exercício ainda não foi feito')).not.toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Exportar dados' })).toBeEnabled();

    // The period still works, and a wider one has the workout.
    await fireEvent.press(screen.getByRole('radio', { name: 'Tudo' }));
    expect(screen.queryByText('Nenhum treino neste período')).not.toBeOnTheScreen();
    expect(screen.getAllByTestId(/^line-mark-/)).toHaveLength(1);
  });

  it('treats an exercise with only a warm-up done as never done, for every period', async () => {
    const { db, routineId, exerciseId, name } = evolutionDb();
    doExercise(db, routineId, name, new Date(2026, 10, 26, 18), [
      { kind: 'warmup', loadGrams: 20_000, reps: 12 },
    ]);
    await renderEvolution(db, exerciseId);

    expect(screen.getByText('Este exercício ainda não foi feito')).toBeOnTheScreen();
    expect(screen.queryByText('Nenhum treino neste período')).not.toBeOnTheScreen();
    expect(screen.queryByText('Maior carga por treino')).not.toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Exportar dados' })).toBeDisabled();
  });

  it('shows the empty state and a disabled export for an exercise never done', async () => {
    const { db, exerciseId } = evolutionDb();

    await renderEvolution(db, exerciseId);

    expect(screen.getByText('Este exercício ainda não foi feito')).toBeOnTheScreen();
    expect(
      screen.getByText('Os gráficos aparecem depois do primeiro treino com ele.'),
    ).toBeOnTheScreen();
    expect(screen.queryByText('Maior carga por treino')).not.toBeOnTheScreen();
    expect(screen.queryByText('Treinos com este exercício')).not.toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Exportar dados' })).toBeDisabled();
    // The period is dimmed and takes no touch.
    const period = (name: string) => screen.getByRole('radio', { name, hidden: true });
    expect(period('3 meses')).toBeChecked();
    expect(screen.queryByRole('radio', { name: '3 meses' })).not.toBeOnTheScreen();
    await fireEvent.press(period('1 mês'));
    expect(period('3 meses')).toBeChecked();
    expect(period('1 mês')).not.toBeChecked();
  });

  it('shows "0 kg" and empty bars for a bodyweight exercise', async () => {
    const { db, routineId, exerciseId, name } = evolutionDb();
    doExercise(db, routineId, name, new Date(2026, 10, 11, 18), repSets([0, 10], [0, 8]));
    const last = doExercise(db, routineId, name, new Date(2026, 10, 26, 18), repSets([0, 12]));

    await renderEvolution(db, exerciseId);

    // The two chart figures, and the work of the two cards of the list, its unit apart.
    expect(screen.getAllByText('0 kg')).toHaveLength(2);
    expect(screen.getAllByText('0')).toHaveLength(2);
    expect(screen.getAllByTestId(/^bar-mark-/)).toHaveLength(2);
    expect(screen.queryByTestId('bar-shape-0')).not.toBeOnTheScreen();
    expect(screen.queryByTestId('bar-shape-1')).not.toBeOnTheScreen();
    expect(screen.getByText('mesma carga em 3 meses')).toBeOnTheScreen();
    expect(
      within(screen.getByTestId(`evolution-row-${last}`)).getByLabelText('trabalho 0 kg'),
    ).toBeOnTheScreen();
  });

  it('switches from the charts view to the numbers view and back', async () => {
    const { db, exerciseId, nov11, nov18, nov26 } = benchWorkouts();
    await renderEvolution(db, exerciseId);

    await fireEvent.press(screen.getByRole('radio', { name: 'Números' }));

    expect(screen.getByRole('radio', { name: 'Números' })).toBeChecked();
    // The name, the group and the period stay; the charts and their list go.
    expect(screen.getByText('Supino reto')).toBeOnTheScreen();
    expect(screen.getByRole('radio', { name: '3 meses' })).toBeOnTheScreen();
    expect(screen.queryByText('Maior carga por treino')).not.toBeOnTheScreen();
    expect(screen.queryByText('Treinos com este exercício')).not.toBeOnTheScreen();
    expect(screen.queryByTestId(/^evolution-row-/)).not.toBeOnTheScreen();
    expect(screen.queryByTestId(/^line-mark-/)).not.toBeOnTheScreen();
    // The numbers: the comparison, the columns and a block per workout, newest first, in the one list.
    expect(screen.getByText('Comparar com')).toBeOnTheScreen();
    expect(screen.getByText('MAIOR CARGA')).toBeOnTheScreen();
    expect(
      screen.getAllByTestId(/^number-block-/).map((item) => String(item.props.testID)),
    ).toEqual([nov26, nov18, nov11].map((id) => `number-block-${id}`));
    expect(screen.getAllByTestId('evolution-list')).toHaveLength(1);
    expect(screen.getByText('5 kg', { exact: true })).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('radio', { name: 'Gráficos' }));

    expect(screen.getByRole('radio', { name: 'Gráficos' })).toBeChecked();
    expect(screen.getByText('Maior carga por treino')).toBeOnTheScreen();
    expect(screen.getAllByTestId(/^evolution-row-/)).toHaveLength(3);
    expect(screen.queryByTestId(/^number-block-/)).not.toBeOnTheScreen();
    expect(screen.queryByText('Comparar com')).not.toBeOnTheScreen();
  });

  it('keeps the comparison chosen when the view or the period changes', async () => {
    const { db, exerciseId, nov18 } = benchWorkouts();
    await renderEvolution(db, exerciseId);
    await fireEvent.press(screen.getByRole('radio', { name: 'Números' }));
    await fireEvent.press(screen.getByRole('radio', { name: 'mesma posição' }));
    // The 18/11 was the first time in the 3º.
    expect(
      within(screen.getByTestId(`number-block-${nov18}`)).getByText('primeira vez nesta posição'),
    ).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('radio', { name: 'Gráficos' }));
    await fireEvent.press(screen.getByRole('radio', { name: 'Números' }));
    expect(screen.getByRole('radio', { name: 'mesma posição' })).toBeChecked();
    expect(
      within(screen.getByTestId(`number-block-${nov18}`)).getByText('primeira vez nesta posição'),
    ).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('radio', { name: '1 mês' }));
    expect(screen.getByRole('radio', { name: 'mesma posição' })).toBeChecked();
    await fireEvent.press(screen.getByRole('radio', { name: 'Tudo' }));
    expect(screen.getByRole('radio', { name: 'mesma posição' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'vez anterior' })).not.toBeChecked();
  });

  it('follows the period and the measure in the numbers view', async () => {
    const { db, routineId, exerciseId, name } = benchWorkouts();
    // A timed set of the same exercise, in the period.
    doExercise(db, routineId, name, new Date(2026, 10, 27, 18), timeSets(60));
    await renderEvolution(db, exerciseId);
    await fireEvent.press(screen.getByRole('radio', { name: 'Números' }));
    expect(screen.getAllByTestId(/^number-block-/)).toHaveLength(3);
    expect(screen.getByText('MAIOR CARGA')).toBeOnTheScreen();

    // The month back from 01/12 starts on 01/11: the same three workouts; 11/11 is the first.
    await fireEvent.press(screen.getByRole('radio', { name: '1 mês' }));
    expect(screen.getAllByTestId(/^number-block-/)).toHaveLength(3);

    await fireEvent.press(screen.getByRole('radio', { name: 'Tempo' }));
    expect(screen.getAllByTestId(/^number-block-/)).toHaveLength(1);
    expect(screen.getByText('MAIOR TEMPO')).toBeOnTheScreen();
    expect(screen.getByText(TIMED_LINE)).toBeOnTheScreen();
    // The longest set and the total of the one workout: 1 min each.
    expect(screen.getAllByText('1:00')).toHaveLength(2);
  });

  it('renders only the first blocks of a long numbers view, in the same list', async () => {
    const { db, routineId, exerciseId, name } = evolutionDb();
    for (let day = 0; day < 40; day += 1) {
      doExercise(db, routineId, name, new Date(2026, 9, 1 + day, 18), repSets([70, 10]));
    }
    await renderEvolution(db, exerciseId);

    await fireEvent.press(screen.getByRole('radio', { name: 'Números' }));

    const blocks = screen.getAllByTestId(/^number-block-/);
    expect(blocks.length).toBeGreaterThan(0);
    expect(blocks.length).toBeLessThan(40);
    expect(screen.getByText('Comparar com')).toBeOnTheScreen();
  });

  it('draws two columns in the numbers view of a plank with no load, also in the long list', async () => {
    const { db, routineId, exerciseId, name } = evolutionDb('time');
    for (let day = 0; day < 40; day += 1) {
      doExercise(db, routineId, name, new Date(2026, 9, 1 + day, 18), timeSets(60));
    }
    await renderEvolution(db, exerciseId);

    await fireEvent.press(screen.getByRole('radio', { name: 'Números' }));

    expect(screen.getByText('MAIOR TEMPO')).toBeOnTheScreen();
    expect(screen.getByText('TEMPO TOTAL')).toBeOnTheScreen();
    expect(screen.queryByText('CARGA')).not.toBeOnTheScreen();
    const blocks = screen.getAllByTestId(/^number-block-/);
    expect(blocks.length).toBeGreaterThan(0);
    expect(blocks.length).toBeLessThan(40);
    // Each block draws the longest set and the total (1 min each): no "0 kg" of a third column.
    expect(screen.getAllByText('1:00')).toHaveLength(2 * blocks.length);
    expect(screen.queryByText('0')).not.toBeOnTheScreen();
    expect(screen.queryByText('kg')).not.toBeOnTheScreen();
  });

  it('says there is no workout in the period in the numbers view too, without an empty table', async () => {
    const { db, routineId, exerciseId, name } = evolutionDb();
    doExercise(db, routineId, name, new Date(2026, 7, 15, 18), repSets([70, 10]));
    await renderEvolution(db, exerciseId);

    await fireEvent.press(screen.getByRole('radio', { name: 'Números' }));

    expect(screen.getByText('Nenhum treino neste período')).toBeOnTheScreen();
    expect(screen.queryByText('Comparar com')).not.toBeOnTheScreen();
    expect(screen.queryByText('MAIOR CARGA')).not.toBeOnTheScreen();
    expect(screen.queryByTestId(/^number-block-/)).not.toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('radio', { name: 'Tudo' }));
    expect(screen.getAllByTestId(/^number-block-/)).toHaveLength(1);
  });

  it('shows the empty state of an exercise never done in the numbers view, too', async () => {
    const { db, exerciseId } = evolutionDb();
    await renderEvolution(db, exerciseId);

    await fireEvent.press(screen.getByRole('radio', { name: 'Números' }));

    expect(screen.getByText('Este exercício ainda não foi feito')).toBeOnTheScreen();
    expect(screen.queryByText('Comparar com')).not.toBeOnTheScreen();
    expect(screen.queryByTestId(/^number-block-/)).not.toBeOnTheScreen();
  });

  it('goes back, once, when the exercise does not exist, and draws nothing', async () => {
    await renderEvolution(seededDb(), 'nobody');

    expect(mockBack).toHaveBeenCalledTimes(1);
    expect(screen.queryByText('Evolução')).not.toBeOnTheScreen();
    expect(screen.queryByRole('radio')).not.toBeOnTheScreen();
  });

  it('goes back with the back button', async () => {
    const { db, exerciseId } = benchWorkouts();
    await renderEvolution(db, exerciseId);

    await fireEvent.press(screen.getByRole('button', { name: 'Voltar' }));

    expect(mockBack).toHaveBeenCalledTimes(1);
  });

  it('reports a failed read once and keeps the top bar with the back button', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => undefined);
    jest.spyOn(analysisQueries, 'listExerciseSessions').mockImplementation(() => {
      throw new Error('disk full');
    });
    const { db, exerciseId } = benchWorkouts();

    await renderEvolution(db, exerciseId);

    expect(await screen.findByText('Aconteceu um erro')).toBeOnTheScreen();
    expect(listErrors(db)).toHaveLength(1);
    expect(listErrors(db)[0]).toMatchObject({
      message: 'disk full',
      screen: 'Evolução',
      action: 'carregar evolução',
    });
    expect(screen.getByText('Evolução')).toBeOnTheScreen();
    expect(mockBack).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByRole('button', { name: 'Voltar' }));
    expect(mockBack).toHaveBeenCalledTimes(1);
    expect(screen.queryByText('Supino reto')).not.toBeOnTheScreen();
  });
  describe('export', () => {
    const BOM_AND_HEADER =
      '﻿data;ficha;variacao;local;posicao_no_treino;exercicio;serie;tipo;carga_kg;tipo_carga;repeticoes;tempo_s;tecnica;parte;extra\r\n';

    /** The bench workouts plus one on 10/05, which is out of the 3 months and the 6 months. */
    function benchWithOldWorkout() {
      const bench = benchWorkouts();
      doExercise(
        bench.db,
        bench.routineId,
        bench.name,
        new Date(2026, 4, 10, 18),
        repSets([60, 12]),
      );
      return bench;
    }

    async function openSheet() {
      await fireEvent.press(screen.getByRole('button', { name: 'Exportar dados' }));
    }

    async function pressExport() {
      await fireEvent.press(screen.getByRole('button', { name: 'Exportar' }));
    }

    /** A workout of "Ficha A" with an exercise whose name and routine name are typed text. */
    function workoutWithNames(exerciseName: string, routineName: string) {
      const db = seededDb();
      const { id } = saveExercise(db, {
        name: exerciseName,
        group: { newName: 'Peito' },
        measure: 'reps',
      });
      const routineId = saveTestRoutine(db, {
        name: routineName,
        variations: [{ name: 'Foco', exercises: [exerciseDraft(db, exerciseName, [workSet])] }],
      });
      finishTestWorkout(db, {
        routineId,
        start: new Date(2026, 10, 26, 18),
        done: [{ exercise: exerciseName, sets: repSets([70, 10]) }],
      });
      return { db, id };
    }

    it('exports the sets of the period of the screen, named after the exercise and the day', async () => {
      const { db, exerciseId } = benchWithOldWorkout();
      await renderEvolution(db, exerciseId);

      await openSheet();
      expect(screen.getByText('Exportar Supino reto')).toBeOnTheScreen();
      expect(screen.getByRole('radio', { name: 'O período da tela (3 meses)' })).toBeChecked();
      await pressExport();

      expect(mockShareCsv).toHaveBeenCalledTimes(1);
      const [fileName, content] = mockShareCsv.mock.calls[0] ?? [];
      expect(fileName).toBe('supino-reto-2026-12-01.csv');
      expect(content).toEqual(expect.stringContaining(BOM_AND_HEADER));
      expect(String(content).startsWith(BOM_AND_HEADER)).toBe(true);
      // Newest first: 26/11 (a warm-up and two work sets), then 18/11 and 11/11, two sets each.
      const lines = String(content).split('\r\n');
      expect(lines[1]).toBe(
        '26/11/2026;Ficha A;Foco peito;sem local;1;Supino reto;1;aquecimento;40;total;12;;;;',
      );
      expect(lines.filter((line) => line.includes('10/05/2026'))).toEqual([]);
      expect(lines).toHaveLength(1 + 3 + 2 + 2 + 1);
      expect(screen.queryByText('Exportar Supino reto')).not.toBeOnTheScreen();
    });

    it('leaves a workout with only a warm-up of the exercise out of the charts and the file', async () => {
      const { db, routineId, name, exerciseId } = benchWithOldWorkout();
      doExercise(db, routineId, name, new Date(2026, 10, 30, 18), [
        { kind: 'warmup', loadGrams: 20_000, reps: 12 },
      ]);
      await renderEvolution(db, exerciseId);

      expect(screen.getAllByTestId(/^line-mark-/)).toHaveLength(3);
      await openSheet();
      await pressExport();

      const lines = String(mockShareCsv.mock.calls[0]?.[1]).split('\r\n');
      expect(lines.filter((line) => line.startsWith('30/11/2026'))).toEqual([]);
      expect(lines).toHaveLength(1 + 3 + 2 + 2 + 1);
    });

    it('exports the load as recorded with its type', async () => {
      const { db, exerciseId } = totalThenPerSide();
      await renderEvolution(db, exerciseId);

      await openSheet();
      await pressExport();

      const lines = String(mockShareCsv.mock.calls[0]?.[1]).split('\r\n');
      expect(lines[1]).toBe(
        '18/11/2026;Ficha A;Foco peito;sem local;1;Supino reto;1;trabalho;22,5;cada_lado;10;;;;',
      );
      expect(lines[2]).toBe(
        '11/11/2026;Ficha A;Foco peito;sem local;1;Supino reto;1;trabalho;40;total;12;;;;',
      );
    });

    it('exports the whole history when chosen', async () => {
      const { db, exerciseId } = benchWithOldWorkout();
      await renderEvolution(db, exerciseId);

      await openSheet();
      await fireEvent.press(screen.getByRole('radio', { name: 'Todo o histórico' }));
      await pressExport();

      const [fileName, content] = mockShareCsv.mock.calls[0] ?? [];
      expect(fileName).toBe('supino-reto-2026-12-01.csv');
      const lines = String(content).split('\r\n');
      expect(lines).toHaveLength(1 + 3 + 2 + 2 + 1 + 1);
      expect(lines.at(-2)).toBe(
        '10/05/2026;Ficha A;Foco peito;sem local;1;Supino reto;1;trabalho;60;total;12;;;;',
      );
    });

    it('exports the period the screen shows after it is changed', async () => {
      const { db, exerciseId } = benchWithOldWorkout();
      await renderEvolution(db, exerciseId);

      await fireEvent.press(screen.getByRole('radio', { name: '1 mês' }));
      await openSheet();
      expect(screen.getByRole('radio', { name: 'O período da tela (1 mês)' })).toBeChecked();
      await pressExport();

      // 01/11 to 01/12: all three workouts of November.
      expect(String(mockShareCsv.mock.calls[0]?.[1]).split('\r\n')).toHaveLength(1 + 3 + 2 + 2 + 1);
    });

    it('offers only the whole history when the screen shows everything', async () => {
      const { db, exerciseId } = benchWithOldWorkout();
      await renderEvolution(db, exerciseId);

      await fireEvent.press(screen.getByRole('radio', { name: 'Tudo' }));
      await openSheet();

      expect(screen.queryByRole('radio', { name: /O período da tela/u })).not.toBeOnTheScreen();
      expect(screen.getByRole('radio', { name: 'Todo o histórico' })).toBeChecked();
      await pressExport();
      expect(String(mockShareCsv.mock.calls[0]?.[1]).split('\r\n')).toHaveLength(
        1 + 3 + 2 + 2 + 1 + 1,
      );
    });

    it('starts on the whole history when the period has no sets', async () => {
      const bench = evolutionDb('reps');
      doExercise(
        bench.db,
        bench.routineId,
        bench.name,
        new Date(2026, 4, 10, 18),
        repSets([60, 12]),
      );
      await renderEvolution(bench.db, bench.exerciseId);

      await openSheet();

      expect(screen.getByRole('radio', { name: 'O período da tela (3 meses)' })).toBeDisabled();
      expect(screen.getByRole('radio', { name: 'Todo o histórico' })).toBeChecked();
      await pressExport();
      expect(String(mockShareCsv.mock.calls[0]?.[1]).split('\r\n')).toHaveLength(1 + 1 + 1);
    });

    it('does not open the sheet for an exercise never done', async () => {
      const { db, exerciseId } = evolutionDb('reps');
      await renderEvolution(db, exerciseId);

      await fireEvent.press(screen.getByRole('button', { name: 'Exportar dados' }));

      expect(screen.queryByText('Exportar Supino reto')).not.toBeOnTheScreen();
    });

    it('exports a name with a semicolon and quotes as quoted fields', async () => {
      const { db, id } = workoutWithNames('Supino reto', 'Ficha "A"; nova');
      await renderEvolution(db, id);

      await openSheet();
      await pressExport();

      const content = String(mockShareCsv.mock.calls[0]?.[1]);
      expect(content.split('\r\n')[1]).toBe(
        '26/11/2026;"Ficha ""A""; nova";Foco;sem local;1;Supino reto;1;trabalho;70;total;10;;;;',
      );
    });

    it('names the file from the exercise name when it has characters a file name cannot hold', async () => {
      const { db, id } = workoutWithNames('Supino/Inclinado: "Reto" ç', 'Ficha A');
      await renderEvolution(db, id);

      await openSheet();
      await pressExport();

      expect(mockShareCsv.mock.calls[0]?.[0]).toBe('supino-inclinado-reto-c-2026-12-01.csv');
    });

    it('exports once for a double press, with no success toast', async () => {
      let finish: () => void = () => undefined;
      mockShareCsv.mockReturnValue(new Promise<void>((resolve) => (finish = resolve)));
      const { db, exerciseId } = benchWorkouts();
      await renderEvolution(db, exerciseId);

      await openSheet();
      await pressExport();
      // The share panel is still open: a second press, even reopening the sheet, does nothing.
      await openSheet();
      await pressExport();
      expect(mockShareCsv).toHaveBeenCalledTimes(1);

      finish();
      await openSheet();
      await pressExport();
      expect(mockShareCsv).toHaveBeenCalledTimes(2);
      expect(screen.queryByText(/exportad/iu)).not.toBeOnTheScreen();
      expect(screen.queryByText('Aconteceu um erro')).not.toBeOnTheScreen();
      expect(listErrors(db)).toHaveLength(0);
    });

    it('shows the error toast when the export fails, and lets a new export go', async () => {
      jest.spyOn(console, 'error').mockImplementation(() => undefined);
      mockShareCsv.mockRejectedValueOnce(new Error('Sharing is not available'));
      const { db, exerciseId } = benchWorkouts();
      await renderEvolution(db, exerciseId);

      await openSheet();
      await pressExport();

      expect(await screen.findByText('Aconteceu um erro')).toBeOnTheScreen();
      expect(listErrors(db)).toHaveLength(1);
      expect(listErrors(db)[0]).toMatchObject({
        message: 'Sharing is not available',
        screen: 'Evolução',
        action: 'exportar CSV',
      });
      // The file's content is not in the error.
      expect(JSON.stringify(listErrors(db))).not.toContain('Supino reto;');

      await openSheet();
      await pressExport();
      expect(mockShareCsv).toHaveBeenCalledTimes(2);
    });

    it('closes the sheet with "Cancelar" and exports nothing', async () => {
      const { db, exerciseId } = benchWorkouts();
      await renderEvolution(db, exerciseId);

      await openSheet();
      await fireEvent.press(screen.getByRole('button', { name: 'Cancelar' }));

      expect(screen.queryByText('Exportar Supino reto')).not.toBeOnTheScreen();
      expect(mockShareCsv).not.toHaveBeenCalled();
    });
  });
});

describe('ExerciseEvolutionScreen by place', () => {
  type Where = 'smart' | 'blue' | 'none';

  /** The workouts of the exercise: `[day, place, load in kg]`, each one set of 10 repetitions. */
  function placedWorkouts(specs: [Date, Where, number][]) {
    const bench = evolutionDb('reps');
    const { db, routineId, name } = bench;
    const ids = {
      smart: createPlace(db, 'Smart Fit Centro').id,
      blue: createPlace(db, 'Bluefit Savassi').id,
      none: null,
    };
    const workouts = specs.map(([day, where, load]) => {
      const id = doExercise(db, routineId, name, day, repSets([load, 10]));
      setWorkoutPlace(db, id, ids[where]);
      return id;
    });
    return { ...bench, workouts };
  }

  /** Bluefit on 10/11 at 100 kg, Smart Fit on 18/11 at 70 kg and on 26/11 at 75 kg: all in the three months. */
  function twoPlaces() {
    return placedWorkouts([
      [new Date(2026, 10, 10, 18), 'blue', 100],
      [new Date(2026, 10, 18, 18), 'smart', 70],
      [new Date(2026, 10, 26, 18), 'smart', 75],
    ]);
  }

  const strip = () => within(screen.getByTestId('place-filter'));
  const chipLabels = () =>
    strip()
      .getAllByRole('button')
      .map((chip) => within(chip).getByText(/./).props.children);

  it('shows the row of places under the period, with "Todos" last, only with more than one place in the period', async () => {
    const { db, exerciseId } = twoPlaces();
    await renderEvolution(db, exerciseId);

    expect(chipLabels()).toEqual(['Smart Fit Centro', 'Bluefit Savassi', 'Todos']);
    expect(strip().getByRole('button', { name: 'Smart Fit Centro' })).toBeSelected();
    expect(strip().getByRole('button', { name: 'Bluefit Savassi' })).not.toBeSelected();
  });

  it('has no row when the period has one place only, or when no workout has a place', async () => {
    const one = placedWorkouts([
      [new Date(2026, 7, 10, 18), 'blue', 100],
      [new Date(2026, 10, 18, 18), 'smart', 70],
      [new Date(2026, 10, 26, 18), 'smart', 75],
    ]);
    const view = await renderEvolution(one.db, one.exerciseId);
    expect(screen.queryByTestId('place-filter')).not.toBeOnTheScreen();
    expect(screen.getAllByTestId(/^evolution-row-/)).toHaveLength(2);

    await fireEvent.press(screen.getByRole('radio', { name: 'Tudo' }));
    expect(chipLabels()).toEqual(['Smart Fit Centro', 'Bluefit Savassi', 'Todos']);
    await view.unmount();

    const { db, exerciseId } = benchWorkouts();
    await renderEvolution(db, exerciseId);
    await fireEvent.press(screen.getByRole('radio', { name: 'Tudo' }));
    expect(screen.queryByTestId('place-filter')).not.toBeOnTheScreen();
    expect(screen.getAllByTestId(/^evolution-row-/)).toHaveLength(3);
    expect(screen.queryByText(/ · /)).not.toBeOnTheScreen();
    // No strip, so no "Todos": a list of workouts with no place does not repeat "Sem local".
    expect(screen.queryByText(/sem local/i)).not.toBeOnTheScreen();
    expect(screen.getByText('75 kg')).toBeOnTheScreen();
  });

  it('follows the place chosen in both charts, the numbers and the list', async () => {
    const { db, exerciseId, workouts } = twoPlaces();
    const [nov10, nov18, nov26] = workouts;
    await renderEvolution(db, exerciseId);
    expect(screen.getByText('75 kg')).toBeOnTheScreen();
    expect(screen.getAllByTestId(/^line-mark-/)).toHaveLength(2);
    expect(rowIds()).toEqual([nov26, nov18]);

    await fireEvent.press(strip().getByRole('button', { name: 'Bluefit Savassi' }));

    expect(strip().getByRole('button', { name: 'Bluefit Savassi' })).toBeSelected();
    expect(screen.getByText('100 kg')).toBeOnTheScreen();
    expect(screen.queryByText('75 kg')).not.toBeOnTheScreen();
    expect(screen.getAllByTestId(/^line-mark-/)).toHaveLength(1);
    expect(screen.getAllByTestId(/^bar-mark-/)).toHaveLength(1);
    expect(rowIds()).toEqual([nov10]);

    await fireEvent.press(strip().getByRole('button', { name: 'Todos' }));

    expect(screen.getAllByTestId(/^line-mark-/)).toHaveLength(3);
    expect(rowIds()).toEqual([nov26, nov18, nov10]);
  });

  it('follows the place chosen in the numbers view too', async () => {
    const { db, exerciseId, workouts } = twoPlaces();
    const [nov10] = workouts;
    await renderEvolution(db, exerciseId);
    await fireEvent.press(screen.getByRole('radio', { name: 'Números' }));

    await fireEvent.press(strip().getByRole('button', { name: 'Bluefit Savassi' }));

    expect(screen.getByTestId(`number-block-${nov10}`)).toBeOnTheScreen();
    expect(screen.getAllByTestId(/^number-block-/)).toHaveLength(1);
  });

  it('writes no place in the rows with one place chosen: they are all of it', async () => {
    const { db, exerciseId, workouts } = placedWorkouts([
      [new Date(2026, 10, 10, 18), 'none', 100],
      [new Date(2026, 10, 18, 18), 'smart', 70],
      [new Date(2026, 10, 26, 18), 'smart', 75],
    ]);
    const [nov10, nov18, nov26] = workouts;
    await renderEvolution(db, exerciseId);

    expect(rowIds()).toEqual([nov26, nov18]);
    for (const id of [nov26, nov18]) {
      const row = within(screen.getByTestId(`evolution-row-${id}`));
      expect(row.getByText('Ficha A')).toBeOnTheScreen();
      expect(row.getByText('Foco peito')).toBeOnTheScreen();
      expect(row.queryByText(/Smart Fit Centro/)).not.toBeOnTheScreen();
      expect(row.queryByText(/sem local/i)).not.toBeOnTheScreen();
      expect(screen.getByTestId(`evolution-row-${id}`)).not.toHaveAccessibleName(
        /Smart Fit Centro/,
      );
    }

    await fireEvent.press(strip().getByRole('button', { name: 'Sem local' }));

    expect(rowIds()).toEqual([nov10]);
    const row = within(screen.getByTestId(`evolution-row-${nov10}`));
    expect(row.getByText('Ficha A')).toBeOnTheScreen();
    expect(row.queryByText('Sem local')).not.toBeOnTheScreen();
  });

  it('writes the place on its own line under the routine name under "Todos", "Sem local" for a workout without one', async () => {
    const { db, exerciseId, workouts } = placedWorkouts([
      [new Date(2026, 10, 10, 18), 'none', 100],
      [new Date(2026, 10, 18, 18), 'smart', 70],
      [new Date(2026, 10, 26, 18), 'smart', 75],
    ]);
    const [nov10, nov18] = workouts;
    await renderEvolution(db, exerciseId);
    await fireEvent.press(strip().getByRole('button', { name: 'Todos' }));

    const placed = within(screen.getByTestId(`evolution-row-${nov18}`));
    expect(placed.getByText('Ficha A')).toBeOnTheScreen();
    const place = placed.getByText('Smart Fit Centro');
    expect(place).toHaveProp('numberOfLines', 1);
    expect(placed.getByText('Ficha A')).toHaveProp('numberOfLines', 1);
    // The tag goes to the line below when the name leaves no room for it.
    const title = screen.getByTestId(`evolution-title-${nov18}`);
    expect(StyleSheet.flatten(title.props.style).flexWrap).toBe('wrap');
    expect(screen.getByTestId(`evolution-row-${nov18}`)).toHaveAccessibleName(/Smart Fit Centro/);
    // The title, the position and the place are lines of the same column, in this order; the day
    // is in its square beside them (mockup 181 · Option 1).
    const texts = within(screen.getByTestId(`evolution-text-${nov18}`)).getAllByText(/./);
    expect(texts.map((text) => text.props.children)).toEqual([
      'Ficha A',
      'Foco peito',
      '1º exercício',
      'Smart Fit Centro',
    ]);

    const without = within(screen.getByTestId(`evolution-row-${nov10}`));
    expect(without.getByText('Ficha A')).toBeOnTheScreen();
    expect(without.getByText('Sem local')).toHaveProp('numberOfLines', 1);
  });

  it('puts "Sem local" in the row as one more place', async () => {
    const { db, exerciseId } = placedWorkouts([
      [new Date(2026, 10, 10, 18), 'none', 100],
      [new Date(2026, 10, 18, 18), 'smart', 70],
    ]);
    await renderEvolution(db, exerciseId);

    expect(chipLabels()).toEqual(['Smart Fit Centro', 'Sem local', 'Todos']);
    await fireEvent.press(strip().getByRole('button', { name: 'Sem local' }));
    expect(screen.getByText('100 kg')).toBeOnTheScreen();
  });

  it('exports only the workouts of the place chosen, with the column "local"', async () => {
    const { db, exerciseId } = placedWorkouts([
      [new Date(2026, 4, 10, 18), 'smart', 60],
      [new Date(2026, 10, 10, 18), 'blue', 100],
      [new Date(2026, 10, 18, 18), 'smart', 70],
      [new Date(2026, 10, 26, 18), 'smart', 75],
    ]);
    await renderEvolution(db, exerciseId);

    await fireEvent.press(screen.getByRole('button', { name: 'Exportar dados' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Exportar' }));

    const period = String(mockShareCsv.mock.calls[0]?.[1]).split('\r\n');
    expect(period[0]).toContain('variacao;local;posicao_no_treino');
    expect(period.slice(1, -1)).toEqual([
      '26/11/2026;Ficha A;Foco peito;Smart Fit Centro;1;Supino reto;1;trabalho;75;total;10;;;;',
      '18/11/2026;Ficha A;Foco peito;Smart Fit Centro;1;Supino reto;1;trabalho;70;total;10;;;;',
    ]);

    // The whole history is the history of the place too: the one of May, not the one at Bluefit.
    await fireEvent.press(screen.getByRole('button', { name: 'Exportar dados' }));
    await fireEvent.press(screen.getByRole('radio', { name: 'Todo o histórico' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Exportar' }));
    const everything = String(mockShareCsv.mock.calls[1]?.[1]).split('\r\n');
    expect(everything.slice(1, -1).map((line) => line.split(';')[0])).toEqual([
      '26/11/2026',
      '18/11/2026',
      '10/05/2026',
    ]);
  });

  it('exports every place under "Todos"', async () => {
    const { db, exerciseId } = twoPlaces();
    await renderEvolution(db, exerciseId);
    await fireEvent.press(strip().getByRole('button', { name: 'Todos' }));

    await fireEvent.press(screen.getByRole('button', { name: 'Exportar dados' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Exportar' }));

    const lines = String(mockShareCsv.mock.calls[0]?.[1]).split('\r\n');
    expect(lines.slice(1, -1).map((line) => line.split(';')[3])).toEqual([
      'Smart Fit Centro',
      'Smart Fit Centro',
      'Bluefit Savassi',
    ]);
  });

  it('opens the whole name on a tap of the cut title (mockup 223)', async () => {
    const { db, exerciseId } = benchWorkouts();
    await renderEvolution(db, exerciseId);
    await measureLines(`exercise-evolution-name-measure`, 3);
    await fireEvent.press(screen.getByText('Supino reto'));
    expect(screen.getByText('EXERCÍCIO')).toBeOnTheScreen();
  });

  it('does nothing on a tap of a whole title (mockup 223)', async () => {
    const { db, exerciseId } = benchWorkouts();
    await renderEvolution(db, exerciseId);
    await measureLines(`exercise-evolution-name-measure`, 1);
    await fireEvent.press(screen.getByText('Supino reto'));
    expect(screen.queryByText('EXERCÍCIO')).not.toBeOnTheScreen();
  });

  it('opens the whole name on a long press of a row whose name is cut, in the list of workouts (mockup 223)', async () => {
    const { db, exerciseId } = benchWorkouts();
    await renderEvolution(db, exerciseId);
    const [first] = rowIds();
    await measureLines(`evolution-title-${first}-measure`, 3);
    await fireEvent(screen.getByTestId(`evolution-row-${first}`), 'longPress');
    expect(screen.getByText('FICHA')).toBeOnTheScreen();
  });

  it('does nothing on a long press of a row whose name is whole, in the list of workouts (mockup 223)', async () => {
    const { db, exerciseId } = benchWorkouts();
    await renderEvolution(db, exerciseId);
    const [first] = rowIds();
    await measureLines(`evolution-title-${first}-measure`, 1);
    await fireEvent(screen.getByTestId(`evolution-row-${first}`), 'longPress');
    expect(screen.queryByText('FICHA')).not.toBeOnTheScreen();
  });
});
