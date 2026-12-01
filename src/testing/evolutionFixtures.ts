import { saveExercise } from '@/db/repositories/exercises';
import type { SetValues } from '@/db/repositories/workouts';
import type { Db } from '@/db/types';
import type { Measure } from '@/domain/measure';
import type { SetDraft } from '@/domain/routines/types';

import { finishTestWorkout } from './analysisFixtures';
import { exerciseDraft, saveTestRoutine, seededDb, workSet } from './routineFixtures';

const LEG_PRESS = 'Leg press 45°';
const REMADA = 'Remada curvada com barra';

const timedSet: SetDraft = { kind: 'work', loadGrams: null, reps: null, seconds: 45 };

const kg = (value: number) => value * 1000;

/** `count` work sets of the load in kg, each with the reps of the list. */
export function repSets(...pairs: [load: number, reps: number][]): SetValues[] {
  return pairs.map(([load, reps]) => ({ kind: 'work', loadGrams: kg(load), reps }));
}

/** Work sets by time, in seconds (no load). */
export function timeSets(...seconds: number[]): SetValues[] {
  return seconds.map((value) => ({
    kind: 'work',
    measure: 'time',
    loadGrams: 0,
    seconds: value,
  }));
}

/**
 * A database with an exercise of the given measure ("Supino reto" by reps, "Prancha" by time) in
 * the routine "Ficha A", whose only variation is called "Foco peito" and has, in the order of the
 * list, the Leg press, the Remada and the exercise. For tests only.
 */
export function evolutionDb(measure: Measure = 'reps'): {
  db: Db;
  routineId: string;
  exerciseId: string;
  name: string;
} {
  const db = seededDb();
  const name = measure === 'reps' ? 'Supino reto' : 'Prancha';
  const group = measure === 'reps' ? { newName: 'Peito' } : { newName: 'Abdômen' };
  const { id: exerciseId } = saveExercise(db, { name, group, measure });
  const routineId = saveTestRoutine(db, {
    variations: [
      {
        name: 'Foco peito',
        exercises: [
          exerciseDraft(db, LEG_PRESS, [workSet]),
          exerciseDraft(db, REMADA, [workSet]),
          exerciseDraft(db, name, [measure === 'reps' ? workSet : timedSet]),
        ],
      },
    ],
  });
  return { db, routineId, exerciseId, name };
}

/**
 * Ends a workout of the routine on the day, doing the exercise with `sets`. Done `third`, the Leg
 * press and the Remada come first (one set each), so the exercise is the 3º; else it is the 1º and
 * the Leg press comes after it. Gives the workout id. For tests only.
 */
export function doExercise(
  db: Db,
  routineId: string,
  name: string,
  day: Date,
  sets: SetValues[],
  third = false,
): string {
  const other = (exercise: string) => ({ exercise, sets: repSets([80, 10]) });
  return finishTestWorkout(db, {
    routineId,
    start: day,
    done: third
      ? [other(LEG_PRESS), other(REMADA), { exercise: name, sets }]
      : [{ exercise: name, sets }, other(LEG_PRESS)],
  });
}

/**
 * The three workouts of the drawing (mockup 29), all of "Ficha A, Foco peito": 11/11 the exercise
 * first (70 × 10, 70 × 7: 1.190 kg), 18/11 third (65 × 10, 70 × 6: 1.070 kg), 26/11 first again
 * (a warm-up and 70 × 10, 75 × 8: 1.300 kg). The usual position is the 1º. For tests only.
 */
export function benchWorkouts() {
  const bench = evolutionDb('reps');
  const { db, routineId, name } = bench;
  const nov11 = doExercise(
    db,
    routineId,
    name,
    new Date(2026, 10, 11, 18),
    repSets([70, 10], [70, 7]),
  );
  const nov18 = doExercise(
    db,
    routineId,
    name,
    new Date(2026, 10, 18, 18),
    repSets([65, 10], [70, 6]),
    true,
  );
  const nov26 = doExercise(db, routineId, name, new Date(2026, 10, 26, 18), [
    { kind: 'warmup', loadGrams: kg(40), reps: 12 },
    ...repSets([70, 10], [75, 8]),
  ]);
  return { ...bench, nov11, nov18, nov26 };
}
