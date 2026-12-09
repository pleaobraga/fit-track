import { fireEvent, screen, within } from '@testing-library/react-native';

import * as analysisQueries from '@/db/repositories/analysisQueries';
import type { Db } from '@/db/types';
import type { SliceWorkout } from '@/domain/analysis/slices';
import { renderWithProviders } from '@/testing/renderWithProviders';
import { exerciseDraft, saveTestRoutine, seededDb } from '@/testing/routineFixtures';
import {
  BAIXA,
  CURVADA,
  FICHA_B,
  FICHA_B_AT_CENTRO,
  MARTELO,
  PUXADA,
  ROSCA_W,
} from '@/testing/stackedFixtures';

import RoutineEvolutionScreen from './RoutineEvolutionScreen';
import { measureLines } from '@/testing/cutText';

const mockPush = jest.fn();
const mockBack = jest.fn();
let mockParams: Record<string, string> = {};
jest.mock('expo-router', () => {
  const { useEffect } = jest.requireActual<typeof import('react')>('react');
  return {
    useRouter: () => ({ push: mockPush, back: mockBack }),
    useLocalSearchParams: () => mockParams,
    useFocusEffect: (effect: () => void) => useEffect(effect, [effect]),
  };
});

beforeEach(() => {
  mockPush.mockReset();
  mockBack.mockReset();
  // Tuesday, 01/12/2026: three months back is 01/09.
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

function fichaB(db: Db): string {
  return saveTestRoutine(db, {
    name: 'Ficha B',
    variations: [
      {
        exercises: [PUXADA, CURVADA, BAIXA, ROSCA_W, MARTELO, 'Abdominal supra'].map((name) =>
          exerciseDraft(db, name),
        ),
      },
    ],
  });
}

async function open(
  sessions: SliceWorkout[] = [FICHA_B_AT_CENTRO, ...FICHA_B],
  makeRoutine: (db: Db) => string = fichaB,
) {
  const db = seededDb();
  const id = makeRoutine(db);
  jest.spyOn(analysisQueries, 'listRoutineWorkSets').mockReturnValue(sessions);
  mockParams = { id, variation: '0', place: 'none', from: 'w-2026-11-24' };
  await renderWithProviders(<RoutineEvolutionScreen />, { db });
  return id;
}

describe('RoutineEvolutionScreen', () => {
  it('heads the screen with the routine, its groups, the period and the places (mockup 199)', async () => {
    const id = await open();
    expect(analysisQueries.listRoutineWorkSets).toHaveBeenCalledWith(expect.anything(), id, 0);
    expect(screen.getByText('Evolução')).toBeOnTheScreen();
    expect(screen.getByText('Ficha B')).toBeOnTheScreen();
    const tags = within(screen.getByTestId('routine-groups'));
    expect(tags.getByText('Costas')).toBeOnTheScreen();
    expect(tags.getByText('Bíceps')).toBeOnTheScreen();
    expect(tags.getByText('Abdômen')).toBeOnTheScreen();
    expect(screen.getByRole('radio', { name: '3 meses' })).toBeChecked();
    const places = within(screen.getByTestId('place-filter'));
    expect(places.getByText('Sem local')).toBeOnTheScreen();
    expect(places.getByText('Academia Centro')).toBeOnTheScreen();
    expect(places.getByText('Todos')).toBeOnTheScreen();
    // No export and no switch between charts and numbers.
    expect(screen.queryByRole('button', { name: 'Exportar dados' })).toBeNull();
    expect(screen.queryByRole('radiogroup', { name: /Gráficos|Números/ })).toBeNull();
    expect(screen.queryByRole('radio', { name: 'Números' })).toBeNull();
  });

  it('shows the work of the workout it came from, the difference as the triangle and the legend below', async () => {
    await open();
    const card = within(screen.getByTestId('stacked-card'));
    expect(card.getByText('Trabalho por treino')).toBeOnTheScreen();
    expect(card.getByText('5.512 kg')).toBeOnTheScreen();
    expect(card.getByText('167 kg')).toBeOnTheScreen();
    expect(card.getByTestId('diff-down', { includeHiddenElements: true })).toBeTruthy();
    expect(screen.queryByText(/[−+]\d/)).toBeNull();
    const legend = within(screen.getByTestId('stacked-legend'));
    expect(legend.getByLabelText('Costas, 4.405 kg')).toBeOnTheScreen();
    expect(legend.getByLabelText('Bíceps, 1.107 kg')).toBeOnTheScreen();
    expect(screen.getByTestId('bar-slice-3-0')).toBeTruthy();
    expect(screen.getByTestId('bar-slice-3-1')).toBeTruthy();
  });

  it('shows another workout when its bar is tapped', async () => {
    await open();
    await fireEvent.press(screen.getByTestId('bar-mark-2'));
    const card = within(screen.getByTestId('stacked-card'));
    expect(card.getByText('5.679 kg')).toBeOnTheScreen();
    expect(card.getByText('247 kg')).toBeOnTheScreen();
    expect(card.getByTestId('diff-up', { includeHiddenElements: true })).toBeTruthy();
    expect(
      within(screen.getByTestId('stacked-legend')).getByLabelText('Costas, 4.490 kg'),
    ).toBeOnTheScreen();
  });

  it('lists the workouts of the routine, newest first, each opening its analysis', async () => {
    await open();
    expect(screen.getByText('TREINOS DESTA FICHA')).toBeOnTheScreen();
    const rows = screen.getAllByTestId(/^routine-row-/);
    expect(rows.map((row) => row.props.testID)).toEqual([
      'routine-row-w-2026-11-24',
      'routine-row-w-2026-11-18',
      'routine-row-w-2026-11-10',
      'routine-row-w-2026-11-03',
    ]);
    const newest = within(rows[0]!);
    expect(newest.getByText('24')).toBeOnTheScreen();
    expect(newest.getByText('NOV')).toBeOnTheScreen();
    expect(newest.getByText('49 min')).toBeOnTheScreen();
    expect(newest.getByText('Sem local')).toBeOnTheScreen();
    expect(newest.getByText('5.512')).toBeOnTheScreen();
    // The unit is a text of its own beside the figure: inside the figure's line its "g" was cut.
    expect(newest.getByText('kg')).toBeOnTheScreen();
    expect(newest.getByText('167 kg')).toBeOnTheScreen();
    expect(newest.getByTestId('diff-down', { includeHiddenElements: true })).toBeTruthy();
    expect(within(rows[3]!).getByText('primeira vez')).toBeOnTheScreen();
    await fireEvent.press(rows[0]!);
    expect(mockPush).toHaveBeenCalledWith('/analysis/workout/w-2026-11-24');
  });

  it('draws a dash for the minutes of a workout without times', async () => {
    const sessions = FICHA_B.map((item, index) =>
      index === 3 ? { ...item, timesKnown: false } : item,
    );
    await open(sessions);
    const newest = within(screen.getByTestId('routine-row-w-2026-11-24'));
    expect(newest.getByText('–')).toBeOnTheScreen();
    expect(newest.queryByText('49 min')).toBeNull();
  });

  it('shows the variation next to the name of a routine with several', async () => {
    await open(FICHA_B, (db) => saveTestRoutine(db));
    expect(screen.getByText('Ficha A')).toBeOnTheScreen();
    expect(screen.getByText('A1')).toBeOnTheScreen();
  });

  it('says so when the period has no workout', async () => {
    await open([]);
    expect(screen.getByText('Nenhum treino neste período')).toBeOnTheScreen();
    expect(screen.queryByTestId('stacked-card')).toBeNull();
  });

  it('goes back once for a routine that no longer exists', async () => {
    const db = seededDb();
    jest.spyOn(analysisQueries, 'listRoutineWorkSets').mockReturnValue(FICHA_B);
    mockParams = { id: 'gone', variation: '0' };
    await renderWithProviders(<RoutineEvolutionScreen />, { db });
    expect(mockBack).toHaveBeenCalledTimes(1);
    expect(screen.queryByText('Evolução')).toBeNull();
  });

  it('cuts each legend label at one line inside the card (mockup 221)', async () => {
    await open();
    const legend = within(screen.getByTestId('stacked-legend'));
    expect(legend.getByText('Costas')).toHaveProp('numberOfLines', 1);
  });

  it('opens the whole name on a tap of the cut title (mockup 223)', async () => {
    await open();
    await measureLines(`routine-evolution-title-measure`, 3);
    await fireEvent.press(screen.getByText('Ficha B'));
    expect(screen.getByText('FICHA')).toBeOnTheScreen();
  });

  it('does nothing on a tap of a whole title (mockup 223)', async () => {
    await open();
    await measureLines(`routine-evolution-title-measure`, 1);
    await fireEvent.press(screen.getByText('Ficha B'));
    expect(screen.queryByText('FICHA')).not.toBeOnTheScreen();
  });
});
