import { eq, inArray } from 'drizzle-orm';

import { todayIsoDate } from '@/domain/dates';
import { isPastEntry } from '@/domain/workouts/pastEntry';
import { hasAnyDoneSet, isWorkoutComplete } from '@/domain/workouts/progress';
import {
  finishTiming,
  lastActivityAt,
  pauseTiming,
  reopenTiming,
  resumeTiming,
} from '@/domain/workouts/timing';

import { garminActivities, workoutExercises, workouts, workoutSets } from '../schema';
import { ValidationError, type Db } from '../types';
import { relink } from './garmin';
import { closeHalfDoneSets } from './workoutParts';
import { getActiveWorkout, getWorkout } from './workouts';

export type FinishOutcome = 'completed' | 'incomplete' | 'discarded';

type WorkoutRow = typeof workouts.$inferSelect;

function getWorkoutRow(tx: Db, id: string): WorkoutRow {
  const row = tx.select().from(workouts).where(eq(workouts.id, id)).get();
  if (!row) throw new Error(`Workout not found: ${id}`);
  return row;
}

/** Sets, exercises and the workout itself, in that order; its watch activity is unlinked and may go to another workout. */
function deleteWorkoutRows(tx: Db, id: string): void {
  const exerciseIds = tx
    .select({ id: workoutExercises.id })
    .from(workoutExercises)
    .where(eq(workoutExercises.workoutId, id))
    .all()
    .map((row) => row.id);
  if (exerciseIds.length > 0) {
    tx.delete(workoutSets).where(inArray(workoutSets.workoutExerciseId, exerciseIds)).run();
  }
  tx.delete(workoutExercises).where(eq(workoutExercises.workoutId, id)).run();
  // The watch activity stays, unlinked: it may belong to another workout once the links are
  // worked out again.
  tx.update(garminActivities)
    .set({ workoutId: null })
    .where(eq(garminActivities.workoutId, id))
    .run();
  tx.delete(workouts).where(eq(workouts.id, id)).run();
  relink(tx);
}

/** Stops the clock of a running workout. Pausing a paused (or ended) workout does nothing. */
export function pauseWorkout(db: Db, id: string, now: number = Date.now()): void {
  db.transaction((tx) => {
    const row = getWorkoutRow(tx, id);
    if (row.status !== 'in_progress' || row.pausedAt !== null) return;
    tx.update(workouts)
      .set({ ...pauseTiming(row, now), updatedAt: now })
      .where(eq(workouts.id, id))
      .run();
  });
}

/** Restarts the clock of a paused workout. Resuming a running (or ended) workout does nothing. */
export function resumeWorkout(db: Db, id: string, now: number = Date.now()): void {
  db.transaction((tx) => {
    const row = getWorkoutRow(tx, id);
    if (row.status !== 'in_progress' || row.pausedAt === null) return;
    tx.update(workouts)
      .set({ ...resumeTiming(row, now), updatedAt: now })
      .where(eq(workouts.id, id))
      .run();
  });
}

/**
 * Ends the workout in progress at its last set. Without any done set it is deleted instead;
 * otherwise it is `completed` when `isWorkoutComplete` and `incomplete` when not, or always
 * `incomplete` with `alwaysIncomplete`.
 */
function finishRow(tx: Db, id: string, alwaysIncomplete: boolean): FinishOutcome {
  const row = getWorkoutRow(tx, id);
  if (row.status !== 'in_progress') throw new Error(`Workout is not in progress: ${id}`);
  closeHalfDoneSets(tx, id);
  const exercises = getWorkout(tx, id)?.exercises ?? [];
  if (!hasAnyDoneSet(exercises)) {
    deleteWorkoutRows(tx, id);
    return 'discarded';
  }
  const status = !alwaysIncomplete && isWorkoutComplete(exercises) ? 'completed' : 'incomplete';
  tx.update(workouts)
    .set({ ...finishTiming(row), pausedAt: null, status, updatedAt: Date.now() })
    .where(eq(workouts.id, id))
    .run();
  relink(tx);
  return status;
}

/** Ends the workout in progress; see `finishRow`. Throws for a workout that is not in progress. */
export function finishWorkout(db: Db, id: string): FinishOutcome {
  return db.transaction((tx) => finishRow(tx, id, false));
}

/**
 * Takes an incomplete workout back to in progress, keeping the time already counted. Refused
 * while another workout is in progress, and for a workout launched afterwards for a past day
 * (it would be in progress on the wrong day), whatever its times. Throws for a workout that is
 * not incomplete.
 */
export function reopenWorkout(db: Db, id: string, now: number = Date.now()): void {
  db.transaction((tx) => {
    const row = getWorkoutRow(tx, id);
    if (row.status !== 'incomplete') throw new Error(`Workout is not incomplete: ${id}`);
    if (isPastEntry(row)) {
      throw new ValidationError(
        'workout',
        'Este treino foi lançado em outra data. Preencha as séries e marque como concluído.',
      );
    }
    if (getActiveWorkout(tx)) {
      throw new ValidationError('workout', 'Já existe um treino em andamento.');
    }
    tx.update(workouts)
      .set({ ...reopenTiming(row, now), status: 'in_progress', updatedAt: now })
      .where(eq(workouts.id, id))
      .run();
    relink(tx);
  });
}

/** An incomplete workout becomes completed; sets and times stay. Any other status is left alone. */
export function markWorkoutCompleted(db: Db, id: string): void {
  db.transaction((tx) => {
    const row = getWorkoutRow(tx, id);
    if (row.status !== 'incomplete') return;
    tx.update(workouts)
      .set({ status: 'completed', updatedAt: Date.now() })
      .where(eq(workouts.id, id))
      .run();
  });
}

/** Deletes the workout with its sets and exercises. */
export function deleteWorkout(db: Db, id: string): void {
  db.transaction((tx) => deleteWorkoutRows(tx, id));
}

/** How long a workout must have been quiet, on top of being from an earlier day, to count as forgotten. */
export const STALE_WORKOUT_QUIET_MS = 3 * 60 * 60 * 1000;

/**
 * Closes a workout left in progress and forgotten: its last activity is on an earlier local day
 * and at least `STALE_WORKOUT_QUIET_MS` ago. Like `finishWorkout`, but never `completed`, since
 * the user did not say so. 'none' when there was nothing to close.
 */
export function closeStaleWorkout(db: Db, now: number = Date.now()): FinishOutcome | 'none' {
  return db.transaction((tx) => {
    const active = getActiveWorkout(tx);
    if (!active) return 'none';
    const last = lastActivityAt(active);
    if (todayIsoDate(new Date(last)) >= todayIsoDate(new Date(now))) return 'none';
    if (now - last < STALE_WORKOUT_QUIET_MS) return 'none';
    return finishRow(tx, active.id, true);
  });
}
