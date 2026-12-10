import { screen, waitFor } from '@testing-library/react-native';

import { upsertActivities, writeLinks } from '@/db/repositories/garmin';
import { getWorkout } from '@/db/repositories/workouts';
import type { Db } from '@/db/types';
import { activityRow } from '@/db/testing/garmin';
import { saveKey } from '@/garmin/keyStore';
import { resetGarminConnectedForTests } from '@/garmin/useGarminState';
import { finishTestWorkout } from '@/testing/analysisFixtures';
import { renderWithProviders } from '@/testing/renderWithProviders';
import { saveTestRoutine, seededDb } from '@/testing/routineFixtures';
import { clearSecureStore } from '@/testing/secureStore';

import WorkoutAnalysisScreen from './WorkoutAnalysisScreen';

let mockParams: { id?: string; at?: string } = {};
jest.mock('expo-router', () => {
  const { useEffect } = jest.requireActual<typeof import('react')>('react');
  return {
    useRouter: () => ({ push: jest.fn(), back: jest.fn() }),
    useLocalSearchParams: () => mockParams,
    useFocusEffect: (effect: () => void) => useEffect(effect, [effect]),
  };
});
const mockFetch = jest.fn();
jest.mock('expo/fetch', () => ({ fetch: (...args: unknown[]) => mockFetch(...args) }));

beforeEach(() => {
  clearSecureStore();
  resetGarminConnectedForTests();
  mockFetch.mockReset();
});

const threeSets = [
  { kind: 'work' as const, loadGrams: 100_000, reps: 10 },
  { kind: 'work' as const, loadGrams: 100_000, reps: 10 },
];

/** A finished workout and, unless told not to, its activity on the watch. */
function workoutWithWatch(db: Db, withActivity = true): string {
  const routineId = saveTestRoutine(db);
  const id = finishTestWorkout(db, {
    routineId,
    start: new Date(2026, 11, 8, 10, 5),
    done: [{ exercise: 'Leg press 45°', sets: threeSets }],
  });
  if (withActivity) {
    const workout = getWorkout(db, id)!;
    upsertActivities(db, [
      {
        ...activityRow('act-1', workout.startedAt, workout.endedAt ?? workout.startedAt),
        calories: 2345,
        averageHr: 111,
        maxHr: 158,
        zone1Seconds: 360,
        zone2Seconds: 840,
        zone3Seconds: 1320,
        zone4Seconds: 900,
        zone5Seconds: 240,
      },
    ]);
    writeLinks(db, new Map([['act-1', id]]));
  }
  return id;
}

describe('Do relógio in Análise do treino', () => {
  it('sits between the summary card and the comparison, with calories, heart rate and zones', async () => {
    await saveKey('invented-key');
    const db = seededDb();
    mockParams = { id: workoutWithWatch(db) };
    await renderWithProviders(<WorkoutAnalysisScreen />, { db });
    await waitFor(() => expect(screen.getByText('Do relógio')).toBeOnTheScreen());
    expect(screen.getByText('2.345')).toBeOnTheScreen();
    expect(screen.getByText('111')).toBeOnTheScreen();
    expect(screen.getByText('máx. 158')).toBeOnTheScreen();
    expect(screen.getByText('22′')).toBeOnTheScreen();
    const order = screen
      .getAllByText(/^(Ver as séries deste treino|Do relógio|Trabalho por exercício)$/)
      .map((node) => node.props.children);
    expect(order).toEqual(['Ver as séries deste treino', 'Do relógio', 'Trabalho por exercício']);
    // Off until the recovery time is checked against the watch.
    expect(screen.queryByTestId('watch-recovery')).toBeNull();
    expect(mockFetch).not.toHaveBeenCalled();
  });

  it('is not there for a workout with no activity', async () => {
    await saveKey('invented-key');
    const db = seededDb();
    mockParams = { id: workoutWithWatch(db, false) };
    await renderWithProviders(<WorkoutAnalysisScreen />, { db });
    expect(screen.getByText('Trabalho por exercício')).toBeOnTheScreen();
    expect(screen.queryByText('Do relógio')).toBeNull();
  });

  it('is not there on a phone with no key, and nothing is asked', async () => {
    const db = seededDb();
    mockParams = { id: workoutWithWatch(db) };
    await renderWithProviders(<WorkoutAnalysisScreen />, { db });
    await waitFor(() => expect(screen.getByText('Trabalho por exercício')).toBeOnTheScreen());
    expect(screen.queryByTestId('watch-section')).toBeNull();
    expect(mockFetch).not.toHaveBeenCalled();
  });
});
