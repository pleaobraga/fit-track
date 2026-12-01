import { eq } from 'drizzle-orm';

import { workoutSets } from '@/db/schema';
import { finishTestWorkout } from '@/testing/analysisFixtures';
import { seededDb, saveTestRoutine } from '@/testing/routineFixtures';
import { launchTestPastWorkout, startTestWorkout } from '@/testing/workoutFixtures';

import { getWorkoutAnalysis } from './analysisQueries';
import { completeSet, getWorkout } from './workouts';

const LEG_PRESS = 'Leg press 45°';
const ROSCA = 'Rosca direta com barra';
const at = (day: number) => new Date(2026, 10, day, 18);

/** Launches a workout for a past day with the clock fixed on 2026-12-01 at noon. */
function launchPast(db: ReturnType<typeof seededDb>, routineId: string, date: string): string {
  const spy = jest.spyOn(Date, 'now').mockReturnValue(new Date(2026, 11, 1, 12).getTime());
  try {
    return launchTestPastWorkout(db, { routineId, date, today: '2026-12-01' });
  } finally {
    spy.mockRestore();
  }
}

describe('getWorkoutAnalysis', () => {
  it('analyses a workout: the total, per exercise in the order done and per group', () => {
    const db = seededDb();
    const id = finishTestWorkout(db, {
      start: at(24),
      done: [
        {
          exercise: ROSCA,
          sets: [
            { kind: 'warmup', loadGrams: 20_000, reps: 12 },
            { kind: 'work', loadGrams: 30_000, reps: 10 },
            { kind: 'work', loadGrams: 30_000, reps: 8 },
          ],
        },
        {
          exercise: LEG_PRESS,
          sets: [
            { kind: 'warmup', loadGrams: 40_000, reps: 12 },
            { kind: 'work', loadGrams: 100_000, reps: 10 },
            { kind: 'work', loadGrams: 100_000, reps: 10 },
            { kind: 'work', loadGrams: 100_000, reps: 8 },
          ],
        },
      ],
    });

    const analysis = getWorkoutAnalysis(db, id);

    expect(analysis?.workout.id).toBe(id);
    expect(analysis?.work).toBe(540_000 + 2_800_000);
    expect(analysis?.byExercise.map((item) => [item.name, item.work])).toEqual([
      ['Rosca direta com barra', 540_000],
      ['Leg press 45°', 2_800_000],
      ['Remada curvada com barra', 0],
      ['Puxada alta pela frente', 0],
    ]);
    expect(analysis?.byGroup).toEqual([
      { group: 'Bíceps', work: 540_000 },
      { group: 'Quadríceps', work: 2_800_000 },
      { group: 'Costas', work: 0 },
    ]);
    expect(analysis?.hasTimedSets).toBe(false);
  });

  it('compares with the previous workout of the same routine and variation only', () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    const other = saveTestRoutine(db, { name: 'Ficha B' });
    const set = (loadGrams: number) => [{ kind: 'work' as const, loadGrams, reps: 10 }];
    const make = (
      day: number,
      load: number,
      opts: { routineId: string; variationIndex?: number },
    ) =>
      finishTestWorkout(db, {
        ...opts,
        start: at(day),
        done: [
          {
            exercise: opts.variationIndex === 1 ? 'Agachamento livre' : LEG_PRESS,
            sets: set(load),
          },
        ],
      });
    make(20, 100_000, { routineId });
    make(21, 300_000, { routineId, variationIndex: 1 });
    make(23, 500_000, { routineId: other });
    const current = make(24, 80_000, { routineId });
    const later = make(28, 120_000, { routineId });

    expect(getWorkoutAnalysis(db, current)?.previousWork).toBe(1_000_000);
    expect(getWorkoutAnalysis(db, later)?.previousWork).toBe(800_000);

    // A workout launched afterwards for 2026-11-22 sits before 2026-11-24 by its date.
    const launched = launchPast(db, routineId, '2026-11-22');
    expect(getWorkoutAnalysis(db, current)?.previousWork).toBe(0);
    expect(getWorkoutAnalysis(db, launched)?.previousWork).toBe(1_000_000);
  });

  it('has no previous work the first time a variation is done', () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    finishTestWorkout(db, {
      routineId,
      start: at(20),
      done: [{ exercise: LEG_PRESS, sets: [{ kind: 'work', loadGrams: 100_000, reps: 10 }] }],
    });
    const first = finishTestWorkout(db, {
      routineId,
      variationIndex: 1,
      start: at(24),
      done: [
        { exercise: 'Agachamento livre', sets: [{ kind: 'work', loadGrams: 80_000, reps: 10 }] },
      ],
    });

    expect(getWorkoutAnalysis(db, first)?.previousWork).toBeNull();
  });

  it('keeps the list order for a past-day workout whose sets were done afterwards', () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    const id = launchPast(db, routineId, '2026-11-24');
    const exercises = getWorkout(db, id)?.exercises ?? [];
    const byName = (name: string) => exercises.find((item) => item.exerciseName === name);
    // Ticked in the opposite order of the list, and with stored times that would reorder them.
    const rosca = byName(ROSCA)?.sets ?? [];
    const legPress = byName(LEG_PRESS)?.sets ?? [];
    rosca.forEach((set) =>
      completeSet(db, set.id, { kind: set.kind, loadGrams: 10_000, reps: 10 }, at(1).getTime()),
    );
    legPress.forEach((set) =>
      completeSet(db, set.id, { kind: set.kind, loadGrams: 10_000, reps: 10 }, at(2).getTime()),
    );
    rosca.forEach((set, index) =>
      db
        .update(workoutSets)
        .set({ completedAt: 5_000 - index })
        .where(eq(workoutSets.id, set.id))
        .run(),
    );

    const analysis = getWorkoutAnalysis(db, id);

    expect(analysis?.workout).toMatchObject({ pastEntry: true, timesKnown: false });
    expect(analysis?.byExercise.map((item) => item.name)).toEqual([
      LEG_PRESS,
      ROSCA,
      'Remada curvada com barra',
      'Puxada alta pela frente',
    ]);
  });

  it('returns null for a missing workout and for the one in progress', () => {
    const db = seededDb();
    const routineId = saveTestRoutine(db);
    const running = startTestWorkout(db, { routineId, now: at(26).getTime() });

    expect(getWorkoutAnalysis(db, 'missing')).toBeNull();
    expect(getWorkoutAnalysis(db, running)).toBeNull();
  });
});
