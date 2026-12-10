import { eq } from 'drizzle-orm';

import { parseIsoDate, todayIsoDate } from '@/domain/dates';

import { workouts } from '../schema';
import { ValidationError, type Db } from '../types';
import { relink } from './garmin';
import { undoAbsence } from './planning';
import { hasWorkoutOn, insertWorkoutCopy, type StartWorkoutInput } from './workouts';

/** The longest a workout can last when its times are set by hand. */
const MAX_WORKOUT_MS = 24 * 60 * 60 * 1000;

/** Midday of a `yyyy-mm-dd` day in local time: where a workout without known times sits. */
function middayOf(date: string): number {
  const day = parseIsoDate(date);
  return new Date(day.getFullYear(), day.getMonth(), day.getDate(), 12).getTime();
}

/**
 * Logs a workout done on a past day, without the phone at hand: copied from the routine like
 * `startWorkout`, but already ended and `incomplete`, with every set pending and its times
 * unknown (start and end sit at midday, only to order it). A workout in progress does not get in
 * the way. The absence of that day, if any, is undone. Throws `ValidationError` for today or a
 * future day, an empty exercise list, a day that already has a workout and a missing or
 * archived routine.
 */
export function createPastWorkout(
  db: Db,
  input: StartWorkoutInput & { date: string },
  today: string,
): { id: string } {
  if (input.date >= today) {
    throw new ValidationError('date', 'Escolha um dia que já passou.');
  }
  if (input.exercises.length === 0) {
    throw new ValidationError('exercises', 'O treino precisa de pelo menos um exercício.');
  }

  return db.transaction((tx) => {
    if (hasWorkoutOn(tx, input.date)) {
      throw new ValidationError('date', 'Já existe um treino neste dia.');
    }
    const midday = middayOf(input.date);
    const id = insertWorkoutCopy(tx, input, {
      now: Date.now(),
      date: input.date,
      status: 'incomplete',
      timesKnown: false,
      timing: {
        startedAt: midday,
        endedAt: midday,
        pausedAt: null,
        segmentStartedAt: midday,
        elapsedMs: 0,
        lastSetAt: null,
        elapsedAtLastSetMs: 0,
      },
    });
    undoAbsence(tx, input.date);
    return { id };
  });
}

/**
 * Sets when an ended workout started and ended, and marks its times as known: its duration
 * becomes the interval between them, and the last set counts as done at the end. The time of
 * each set is not touched. Throws
 * `ValidationError` for a workout in progress, an end that is not after the start, a start
 * outside the workout's day and an interval longer than 24 hours.
 */
export function setWorkoutTimes(
  db: Db,
  id: string,
  times: { startedAt: number; endedAt: number },
): void {
  const { startedAt, endedAt } = times;
  db.transaction((tx) => {
    const row = tx.select().from(workouts).where(eq(workouts.id, id)).get();
    if (!row) throw new Error(`Workout not found: ${id}`);
    if (row.status === 'in_progress') {
      throw new ValidationError('workout', 'Termine o treino antes de ajustar o horário.');
    }
    if (
      !Number.isFinite(startedAt) ||
      !Number.isFinite(endedAt) ||
      endedAt <= startedAt ||
      endedAt - startedAt > MAX_WORKOUT_MS ||
      todayIsoDate(new Date(startedAt)) !== row.date
    ) {
      throw new ValidationError('times', 'Horário inválido.');
    }
    const duration = endedAt - startedAt;
    tx.update(workouts)
      .set({
        startedAt,
        endedAt,
        timesKnown: true,
        elapsedMs: duration,
        elapsedAtLastSetMs: duration,
        // The end a reopened workout would fall back to: never before the start set here.
        lastSetAt: endedAt,
        updatedAt: Date.now(),
      })
      .where(eq(workouts.id, id))
      .run();
    relink(tx);
  });
}
