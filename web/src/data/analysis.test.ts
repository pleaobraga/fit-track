import { describe, expect, it } from 'vitest';

import { finishTestWorkout } from '@/testing/analysisFixtures';
import { saveTestRoutine } from '@/testing/routineFixtures';

import { createAppDatabase } from '../../test/appDatabase';
import {
  exercisesView,
  exerciseView,
  loadDiff,
  routinesView,
  routineView,
  summaryView,
} from './analysis';
import { periodOf } from './period';
import { calendarMonth, exerciseCard, routinesCatalog } from './catalog';

const leg = (loadGrams: number, reps = 10) => ({
  exercise: 'Leg press 45°',
  sets: [{ kind: 'work' as const, loadGrams, reps }],
});

/** Ficha A on Thursday 26/11, Thursday 3/12 and Wednesday 9/12/2026; today is Saturday 12/12. */
function threeWorkouts() {
  const { db } = createAppDatabase();
  const routineId = saveTestRoutine(db);
  const ids = [
    finishTestWorkout(db, { routineId, start: new Date(2026, 10, 26, 18), done: [leg(90000)] }),
    finishTestWorkout(db, { routineId, start: new Date(2026, 11, 3, 18), done: [leg(100000)] }),
    finishTestWorkout(db, { routineId, start: new Date(2026, 11, 9, 18), done: [leg(120000)] }),
  ];
  return { db, routineId, ids };
}

describe('summaryView', () => {
  it('sums the month, one bar a day, against the month before', () => {
    const { db } = threeWorkouts();
    const view = summaryView(db, periodOf('month', '2026-12-12'), '2026-12-12');
    expect(view.workouts.map((item) => item.date)).toEqual(['2026-12-09', '2026-12-03']);
    expect(view.volume.work).toBe(2200000);
    expect(view.volume.diff?.direction).toBe('up');
    expect(view.buckets).toHaveLength(31);
    expect(view.buckets.find((bucket) => bucket.from === '2026-12-09')?.work).toBe(1200000);
  });

  it('has no bars for a day, and twelve for a year', () => {
    const { db } = threeWorkouts();
    expect(summaryView(db, periodOf('day', '2026-12-09'), '2026-12-12').buckets).toEqual([]);
    const year = summaryView(db, periodOf('year', '2026-12-12'), '2026-12-12');
    expect(year.buckets).toHaveLength(12);
    expect(year.buckets[10]?.work).toBe(900000);
  });
});

describe('the exercises of a period', () => {
  it('lists the exercises done, with the best load and its change', () => {
    const { db } = threeWorkouts();
    const [item] = exercisesView(db, periodOf('month', '2026-12-12'));
    expect(item?.name).toBe('Leg press 45°');
    expect(item?.sessions).toBe(2);
    expect(item?.best).toBe(120000);
    expect(item?.change).toEqual({ direction: 'up', text: '20 kg', spoken: '20 kg a mais' });
  });

  it('shows the points of the period and keeps every point for the record', () => {
    const { db } = threeWorkouts();
    const id = exercisesView(db, periodOf('all', '2026-12-12'))[0]?.id ?? '';
    const view = exerciseView(db, id, periodOf('month', '2026-12-12'), null);
    expect(view?.points).toHaveLength(2);
    expect(view?.allPoints).toHaveLength(3);
    expect(view?.measure).toBe('reps');
  });

  it('says nothing for a change under 0,1 kg', () => {
    expect(loadDiff(50)).toBeNull();
    expect(loadDiff(-2500)).toEqual({
      direction: 'down',
      text: '2,5 kg',
      spoken: '2,5 kg a menos',
    });
  });
});

describe('the routines', () => {
  it('lists the routines with workouts and the work of each, by muscle group', () => {
    const { db } = threeWorkouts();
    const [routine] = routinesView(db);
    expect(routine?.workoutCount).toBe(3);
    const view = routine ? routineView(db, routine, 0, periodOf('all', '2026-12-12')) : null;
    expect(view?.points.map((point) => point.total)).toEqual([900000, 1000000, 1200000]);
  });

  it('reads each routine with its content', () => {
    const { db, routineId } = threeWorkouts();
    const [card] = routinesCatalog(db);
    expect(card?.id).toBe(routineId);
    expect(card?.draft?.variations[0]?.exercises[0]?.exerciseName).toBe('Leg press 45°');
  });
});

describe('the catalog', () => {
  it('lays a month out by weeks, with the workouts done in it', () => {
    const { db, ids } = threeWorkouts();
    const view = calendarMonth(db, 2026, 12, '2026-12-12');
    expect(view.weeks[0]?.[0]).toBe('2026-11-30');
    const ninth = view.days.get('2026-12-09')?.entries ?? [];
    expect(ninth.some((entry) => entry.kind === 'workout' && entry.workoutId === ids[2])).toBe(
      true,
    );
  });

  it('reads an exercise with its last sessions, newest first', () => {
    const { db } = threeWorkouts();
    const id = exercisesView(db, periodOf('all', '2026-12-12'))[0]?.id ?? '';
    const card = exerciseCard(db, id);
    expect(card?.detail.workoutCount).toBe(3);
    expect(card?.sessions.map((session) => session.date)).toEqual([
      '2026-12-09',
      '2026-12-03',
      '2026-11-26',
    ]);
    expect(card?.settings).toEqual([]);
  });
});
