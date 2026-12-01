import { getWorkout } from '@/db/repositories/workouts';

import { finishTestWorkout } from './analysisFixtures';
import { seededDb } from './routineFixtures';

afterEach(() => jest.useRealTimers());

it('ends the workout at its last done set, whatever the real clock says', () => {
  jest.useFakeTimers();
  jest.setSystemTime(new Date(2031, 0, 5, 3, 0));
  const db = seededDb();
  const sets = [
    { kind: 'work' as const, loadGrams: 50_000, reps: 10 },
    { kind: 'work' as const, loadGrams: 50_000, reps: 10 },
    { kind: 'work' as const, loadGrams: 50_000, reps: 10 },
  ];
  const id = finishTestWorkout(db, {
    start: new Date(2026, 10, 26, 18, 20),
    done: [{ exercise: 'Leg press 45°', sets }],
  });
  const workout = getWorkout(db, id);
  expect(workout?.startedAt).toBe(new Date(2026, 10, 26, 18, 20).getTime());
  expect(workout?.endedAt).toBe(new Date(2026, 10, 26, 18, 22).getTime());
  expect(workout?.elapsedMs).toBe(2 * 60_000);
});
