import { describe, expect, it } from 'vitest';

import { finishTestWorkout } from '@/testing/analysisFixtures';
import { saveTestRoutine } from '@/testing/routineFixtures';

import { createAppDatabase } from '../../test/appDatabase';
import { CHART_WEEKS, homeView, workoutDetail, workoutsView } from './views';

const leg = (loadGrams: number, reps = 10) => ({
  exercise: 'Leg press 45°',
  sets: [{ kind: 'work' as const, loadGrams, reps }],
});

/** Two workouts of Ficha A: Thursday 3/12 and Wednesday 9/12/2026; today is Saturday 12/12. */
function twoWorkouts() {
  const { db } = createAppDatabase();
  const routineId = saveTestRoutine(db);
  const first = finishTestWorkout(db, {
    routineId,
    start: new Date(2026, 11, 3, 18),
    done: [leg(100000)],
  });
  const second = finishTestWorkout(db, {
    routineId,
    start: new Date(2026, 11, 9, 18),
    done: [leg(120000)],
  });
  return { db, first, second };
}

describe('homeView', () => {
  it('sums this week against the week before up to the same weekday', () => {
    const { db } = twoWorkouts();
    const view = homeView(db, '2026-12-12');
    expect(view.week.monday).toBe('2026-12-07');
    expect(view.week.sameWeekday).toBe(true);
    expect(view.week.volume.work).toBe(1200000);
    expect(view.week.volume.workoutCount).toBe(1);
    expect(view.week.volume.diff?.direction).toBe('up');
  });

  it('gives the work of the last weeks, this one last', () => {
    const { db } = twoWorkouts();
    const { weeks } = homeView(db, '2026-12-12');
    expect(weeks).toHaveLength(CHART_WEEKS);
    expect(weeks.at(-1)).toEqual({ monday: '2026-12-07', work: 1200000 });
    expect(weeks.at(-2)).toEqual({ monday: '2026-11-30', work: 1000000 });
    expect(weeks.at(0)?.work).toBe(0);
  });

  it('lists the latest workouts, newest first', () => {
    const { db, first, second } = twoWorkouts();
    const view = homeView(db, '2026-12-12');
    expect(view.last?.id).toBe(second);
    expect(view.recent.map((item) => item.id)).toEqual([second, first]);
  });
});

describe('workoutsView', () => {
  it('filters as the app does', () => {
    const { db } = twoWorkouts();
    expect(workoutsView(db, 'all')).toHaveLength(2);
    expect(workoutsView(db, 'completed')).toHaveLength(0);
    expect(workoutsView(db, 'incomplete')).toHaveLength(2);
  });
});

describe('workoutDetail', () => {
  it('compares each exercise with the time before', () => {
    const { db, second } = twoWorkouts();
    const detail = workoutDetail(db, second);
    expect(detail?.previousWork).toBe(1000000);
    const leg = detail?.workout.exercises.find((item) => item.exerciseName === 'Leg press 45°');
    expect(detail?.exerciseDiffs.get(leg!.id)).toMatchObject({ direction: 'up', text: '200 kg' });
    expect(detail?.activity).toBeNull();
  });

  it('is null for a missing workout', () => {
    expect(workoutDetail(twoWorkouts().db, 'nope')).toBeNull();
  });
});
