import { fireEvent, screen, within } from '@testing-library/react-native';

import type { LinkedActivity, WatchActivity } from '@/domain/garmin/workoutNumbers';
import { renderWithProviders } from '@/testing/renderWithProviders';

import { WorkoutsSection } from './WorkoutsSection';

const mockPush = jest.fn();
jest.mock('expo-router', () => ({ useRouter: () => ({ push: mockPush }) }));

beforeEach(() => mockPush.mockReset());

function activity(index: number, routine: 'a' | 'b' | null): WatchActivity {
  const startedAt = new Date(2026, 11, index, 7, 0).getTime();
  return {
    id: `act-${index}`,
    startedAt,
    endedAt: startedAt + 61 * 60_000,
    durationSeconds: 61 * 60,
    calories: 2300 + index,
    averageHr: 100 + index,
    maxHr: 158,
    zone1Seconds: 360,
    zone2Seconds: 840,
    zone3Seconds: 1320,
    zone4Seconds: 900,
    zone5Seconds: 240,
    workout:
      routine === null
        ? null
        : {
            id: `w-${index}`,
            routineId: routine,
            routineName: routine === 'a' ? 'Ficha A' : 'Ficha B',
            variationIndex: 0,
            variationLabel: routine === 'a' ? 'A' : 'B',
            variationCount: 1,
            date: `2026-12-${String(index).padStart(2, '0')}`,
          },
  };
}

const list = [activity(8, 'b'), activity(7, 'a'), activity(6, null), activity(5, 'b')];
const last = list[0] as LinkedActivity;

describe('WorkoutsSection', () => {
  it('shows the last workout with the watch, its zones and the history', async () => {
    await renderWithProviders(
      <WorkoutsSection activities={list} last={last} noWatch={null} onlyOnWatch={[]} />,
    );
    expect(screen.getByText('BATIMENTO E CALORIAS DOS TREINOS')).toBeOnTheScreen();
    expect(screen.getAllByText('Ficha B')).toHaveLength(2);
    expect(screen.getByText('ter, 08/12 · 61 min')).toBeOnTheScreen();
    expect(screen.getByText('2.308')).toBeOnTheScreen();
    expect(screen.getByText('108')).toBeOnTheScreen();
    expect(screen.getByText('máx. 158')).toBeOnTheScreen();
    expect(screen.getByText('6′')).toBeOnTheScreen();
    expect(screen.getByText('22′')).toBeOnTheScreen();
    expect(within(screen.getByTestId('workouts-chips')).getByText('Todas')).toBeOnTheScreen();
    expect(within(screen.getByTestId('workouts-chips')).getByText('Ficha A')).toBeOnTheScreen();
    // The activity only on the watch is out of the chart.
    expect(screen.queryByTestId('history-act-6')).toBeNull();
    expect(screen.getByTestId('history-w-5')).toBeOnTheScreen();
  });

  it('opens the analysis of the last workout and of a workout in the chart', async () => {
    await renderWithProviders(
      <WorkoutsSection activities={list} last={last} noWatch={null} onlyOnWatch={[]} />,
    );
    await fireEvent.press(screen.getByText('Ver a análise deste treino'));
    expect(mockPush).toHaveBeenLastCalledWith('/analysis/workout/w-8');
    await fireEvent.press(screen.getByTestId('history-w-7'));
    expect(mockPush).toHaveBeenLastCalledWith('/analysis/workout/w-7');
  });

  it('keeps the chart to the chosen routine', async () => {
    await renderWithProviders(
      <WorkoutsSection activities={list} last={last} noWatch={null} onlyOnWatch={[]} />,
    );
    await fireEvent.press(within(screen.getByTestId('workouts-chips')).getByText('Ficha A'));
    expect(screen.getByTestId('history-w-7')).toBeOnTheScreen();
    expect(screen.queryByTestId('history-w-8')).toBeNull();
  });

  it('says when the last workout has no activity, and lists what is only on the watch', async () => {
    await renderWithProviders(
      <WorkoutsSection
        activities={list}
        last={last}
        noWatch="O treino de hoje, Ficha A (07:10 – 08:05), não tem atividade no relógio. Os números dele ficam de fora."
        onlyOnWatch={[list[2]!]}
      />,
    );
    expect(screen.getByTestId('no-watch')).toBeOnTheScreen();
    expect(screen.getByText('Só no relógio')).toBeOnTheScreen();
    expect(screen.getByText('Musculação · dom, 06/12')).toBeOnTheScreen();
    expect(screen.getByText('2.306')).toBeOnTheScreen();
  });

  it('hides with no workout with the watch at all', async () => {
    await renderWithProviders(
      <WorkoutsSection
        activities={[activity(6, null)]}
        last={null}
        noWatch={null}
        onlyOnWatch={[]}
      />,
    );
    expect(screen.queryByText('BATIMENTO E CALORIAS DOS TREINOS')).toBeNull();
  });
});
