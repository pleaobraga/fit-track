import { fireEvent, screen, within } from '@testing-library/react-native';

import { saveActivityFile, upsertActivities, writeLinks } from '@/db/repositories/garmin';
import { activityOfWorkout } from '@/db/repositories/garminQueries';
import { getWorkout } from '@/db/repositories/workouts';
import type { Db } from '@/db/types';
import { activityRow } from '@/db/testing/garmin';
import { encodeSamples } from '@/domain/garmin/heartRate';
import type { Reading } from '@/domain/garmin/types';
import { finishTestWorkout } from '@/testing/analysisFixtures';
import { renderWithProviders } from '@/testing/renderWithProviders';
import { saveTestRoutine, seededDb } from '@/testing/routineFixtures';

import { chipLabel, WorkoutHeartRateCard } from './WorkoutHeartRateCard';

const MINUTE = 60_000;

/** A workout of two exercises (a warm-up and two work sets each, one a minute) and its activity. */
function setUp(db: Db, withHeartRate = true) {
  const routineId = saveTestRoutine(db);
  const id = finishTestWorkout(db, {
    routineId,
    start: new Date(2026, 11, 8, 10, 5),
    done: [
      {
        exercise: 'Leg press 45°',
        sets: [
          { kind: 'warmup', loadGrams: 50_000, reps: 12 },
          { kind: 'work', loadGrams: 100_000, reps: 10 },
          { kind: 'work', loadGrams: 100_000, reps: 10 },
        ],
      },
      {
        exercise: 'Remada curvada com barra',
        sets: [
          { kind: 'warmup', loadGrams: 20_000, reps: 12 },
          { kind: 'work', loadGrams: 40_000, reps: 10 },
        ],
      },
    ],
  });
  const workout = getWorkout(db, id)!;
  const start = workout.startedAt - 2 * MINUTE;
  const end = (workout.endedAt ?? workout.startedAt) + 2 * MINUTE;
  upsertActivities(db, [{ ...activityRow('act-1', start, end), averageHr: 111, maxHr: 158 }]);
  writeLinks(db, new Map([['act-1', id]]));
  // One reading a second: 100, rising to a peak at the end of each set.
  const sets = workout.exercises.flatMap((exercise) =>
    exercise.sets.map((set) => set.completedAt ?? 0),
  );
  const readings: Reading[] = [];
  for (let at = start; at < end; at += 1000) {
    const peak = sets.some((done) => at <= done && at > done - 20_000) ? 140 + (at % 7) : 100;
    readings.push([at, peak]);
  }
  saveActivityFile(db, 'act-1', {
    hrStartedAt: withHeartRate ? start : null,
    hrSamples: withHeartRate ? encodeSamples(readings, start, 1) : null,
    // No marks: the bands come from the app's times.
    setMarks: [],
    recoveryMinutes: null,
  });
  return activityOfWorkout(db, id)!;
}

async function lay(testID: string) {
  await fireEvent(screen.getByTestId(testID), 'layout', {
    nativeEvent: { layout: { x: 0, y: 0, width: 290, height: 110 } },
  });
}

describe('WorkoutHeartRateCard', () => {
  it('shows the average and the maximum, and a chip per exercise done', async () => {
    const db = seededDb();
    await renderWithProviders(<WorkoutHeartRateCard activity={setUp(db)} />, { db });
    expect(screen.getByText('Batimento no treino')).toBeOnTheScreen();
    expect(screen.getByText('111')).toBeOnTheScreen();
    expect(screen.getByText('158')).toBeOnTheScreen();
    const chips = within(screen.getByTestId('heart-rate-chips'));
    expect(chips.getByText('Treino inteiro')).toBeOnTheScreen();
    expect(chips.getByText('Leg press 45°')).toBeOnTheScreen();
    expect(chips.getByText('Remada curvada co…')).toBeOnTheScreen();
    expect(chipLabel('Remada curvada com barra')).toBe('Remada curvada co…');
  });

  it('opens the chart of an exercise with its sets labelled, and closes it on Treino inteiro', async () => {
    const db = seededDb();
    await renderWithProviders(<WorkoutHeartRateCard activity={setUp(db)} />, { db });
    await fireEvent.press(
      within(screen.getByTestId('heart-rate-chips')).getByText('Leg press 45°'),
    );
    expect(screen.getByTestId('heart-rate-exercise')).toBeOnTheScreen();
    await lay('heart-rate-exercise-chart-area');
    const chart = within(screen.getByTestId('heart-rate-exercise'));
    expect(chart.getByText('A1')).toBeOnTheScreen();
    expect(chart.getByText('T1')).toBeOnTheScreen();
    expect(chart.getByText('T2')).toBeOnTheScreen();
    expect(chart.queryByText('A2')).toBeNull();

    await fireEvent.press(
      within(screen.getByTestId('heart-rate-chips')).getByText('Treino inteiro'),
    );
    expect(screen.queryByTestId('heart-rate-exercise')).toBeNull();
  });

  it('is not there when the file had no heart rate', async () => {
    const db = seededDb();
    await renderWithProviders(<WorkoutHeartRateCard activity={setUp(db, false)} />, { db });
    expect(screen.queryByTestId('heart-rate-card')).toBeNull();
  });
});
