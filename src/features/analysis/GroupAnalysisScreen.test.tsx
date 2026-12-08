import { fireEvent, screen, within } from '@testing-library/react-native';
import { eq } from 'drizzle-orm';

import * as analysisQueries from '@/db/repositories/analysisQueries';
import { muscleGroups } from '@/db/schema';
import type { Db } from '@/db/types';
import type { SliceWorkout } from '@/domain/analysis/slices';
import { renderWithProviders } from '@/testing/renderWithProviders';
import { seededDb } from '@/testing/routineFixtures';
import { BAIXA, CURVADA, FICHA_B, FICHA_B_AT_CENTRO, PUXADA } from '@/testing/stackedFixtures';

import GroupAnalysisScreen from './GroupAnalysisScreen';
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

const costasOnly = (sessions: SliceWorkout[]) =>
  sessions.map((item) => ({
    ...item,
    sets: item.sets.filter((set) => set.groupName === 'Costas'),
  }));

function costasId(db: Db): string {
  const row = db.select().from(muscleGroups).where(eq(muscleGroups.name, 'Costas')).get();
  if (!row) throw new Error('no Costas');
  return row.id;
}

async function open(sessions: SliceWorkout[] = costasOnly([FICHA_B_AT_CENTRO, ...FICHA_B])) {
  const db = seededDb();
  const id = costasId(db);
  jest.spyOn(analysisQueries, 'listGroupWorkSets').mockReturnValue(sessions);
  mockParams = { id, place: 'none' };
  await renderWithProviders(<GroupAnalysisScreen />, { db });
  return id;
}

/** Ficha B renamed: the same workouts in another routine. */
const inRoutine = (sessions: SliceWorkout[], routineId: string, routineName: string) =>
  sessions.map((item) => ({ ...item, routineId, routineName }));

describe('GroupAnalysisScreen', () => {
  it('heads the screen with the group and the routine it was done in (mockup 200, option 2)', async () => {
    const id = await open();
    expect(analysisQueries.listGroupWorkSets).toHaveBeenCalledWith(expect.anything(), id);
    expect(screen.getByText('Evolução')).toBeOnTheScreen();
    expect(screen.getByText('Costas')).toBeOnTheScreen();
    expect(screen.getByText('Grupo muscular · na Ficha B')).toBeOnTheScreen();
    expect(screen.getByRole('radio', { name: '3 meses' })).toBeChecked();
    const places = within(screen.getByTestId('place-filter'));
    expect(places.getByText('Sem local')).toBeOnTheScreen();
    expect(places.getByText('Academia Centro')).toBeOnTheScreen();
  });

  it('names two routines, and counts three or more', async () => {
    const [a, b, c, d] = costasOnly(FICHA_B);
    await open([...inRoutine([a!, b!], 'r-a', 'Ficha A'), c!, d!]);
    expect(screen.getByText('Grupo muscular · na Ficha A e na Ficha B')).toBeOnTheScreen();
  });

  it('counts three routines or more', async () => {
    const [a, b, c, d] = costasOnly(FICHA_B);
    await open([
      ...inRoutine([a!], 'r-a', 'Ficha A'),
      ...inRoutine([b!], 'r-c', 'Ficha C'),
      c!,
      d!,
    ]);
    expect(screen.getByText('Grupo muscular · em 3 fichas')).toBeOnTheScreen();
  });

  it('splits the work of each workout by exercise, the legend below', async () => {
    await open();
    const card = within(screen.getByTestId('stacked-card'));
    expect(card.getByText('Trabalho por treino')).toBeOnTheScreen();
    expect(card.getByText('4.405 kg')).toBeOnTheScreen();
    expect(card.getByText('85 kg')).toBeOnTheScreen();
    expect(card.getByTestId('diff-down', { includeHiddenElements: true })).toBeTruthy();
    const legend = within(screen.getByTestId('stacked-legend'));
    expect(legend.getByLabelText(`${PUXADA}, 1.875 kg`)).toBeOnTheScreen();
    expect(legend.getByLabelText(`${BAIXA}, 1.668 kg`)).toBeOnTheScreen();
    expect(legend.getByLabelText(`${CURVADA}, 863 kg`)).toBeOnTheScreen();
    expect(legend.getByText(PUXADA)).toBeOnTheScreen();
    expect(legend.getByText('1.875')).toBeOnTheScreen();
  });

  it('lists the exercises of the group with their last time and difference, each opening its evolution', async () => {
    await open();
    expect(screen.getByText('EXERCÍCIOS DE COSTAS')).toBeOnTheScreen();
    const rows = screen.getAllByTestId(/^group-exercise-/);
    // The newest first; on the same day, in the order of the workout.
    expect(rows.map((row) => row.props.testID)).toEqual([
      `group-exercise-ex-${PUXADA}`,
      `group-exercise-ex-${CURVADA}`,
      `group-exercise-ex-${BAIXA}`,
    ]);
    const puxada = within(rows[0]!);
    expect(puxada.getByText(PUXADA)).toBeOnTheScreen();
    expect(puxada.getByText('último em 24/11 · 1.875 kg')).toBeOnTheScreen();
    expect(puxada.getByText('135 kg')).toBeOnTheScreen();
    expect(puxada.getByTestId('diff-up', { includeHiddenElements: true })).toBeTruthy();
    const curvada = within(rows[1]!);
    expect(curvada.getByText('292 kg')).toBeOnTheScreen();
    expect(curvada.getByTestId('diff-down', { includeHiddenElements: true })).toBeTruthy();
    expect(screen.queryByText(/[−+]\d/)).toBeNull();
    await fireEvent.press(rows[0]!);
    expect(mockPush).toHaveBeenCalledWith(`/analysis/exercise/ex-${PUXADA}`);
  });

  it('says "primeira vez" for an exercise done once in the filter', async () => {
    await open(costasOnly(FICHA_B.slice(3)));
    expect(
      within(screen.getByTestId(`group-exercise-ex-${PUXADA}`)).getByText('primeira vez'),
    ).toBeOnTheScreen();
  });

  it('goes back once for a group that no longer exists', async () => {
    jest.spyOn(analysisQueries, 'listGroupWorkSets').mockReturnValue(FICHA_B);
    mockParams = { id: 'gone' };
    await renderWithProviders(<GroupAnalysisScreen />, { db: seededDb() });
    expect(mockBack).toHaveBeenCalledTimes(1);
    expect(screen.queryByText('Evolução')).toBeNull();
  });

  it('opens the whole name on a tap of the cut title (mockup 223)', async () => {
    await open();
    await measureLines(`group-analysis-name-measure`, 3);
    await fireEvent.press(screen.getByText('Costas'));
    expect(screen.getByText('GRUPO MUSCULAR')).toBeOnTheScreen();
  });

  it('does nothing on a tap of a whole title (mockup 223)', async () => {
    await open();
    await measureLines(`group-analysis-name-measure`, 1);
    await fireEvent.press(screen.getByText('Costas'));
    expect(screen.queryByText('GRUPO MUSCULAR')).not.toBeOnTheScreen();
  });

  it('opens an exercise name on a long press of its cut row (mockup 223)', async () => {
    await open();
    await measureLines(`group-name-ex-${PUXADA}-measure`, 3);
    await fireEvent(screen.getByTestId(`group-exercise-ex-${PUXADA}`), 'longPress');
    expect(screen.getByText('EXERCÍCIO')).toBeOnTheScreen();
  });

  it('does nothing on a long press of a row whose name is whole (mockup 223)', async () => {
    await open();
    await measureLines(`group-name-ex-${PUXADA}-measure`, 1);
    await fireEvent(screen.getByTestId(`group-exercise-ex-${PUXADA}`), 'longPress');
    expect(screen.queryByText('EXERCÍCIO')).not.toBeOnTheScreen();
  });
});
