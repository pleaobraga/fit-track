import { alias } from 'drizzle-orm/sqlite-core';
import { and, asc, count, desc, eq, inArray, ne } from 'drizzle-orm';

import { todayIsoDate } from '@/domain/dates';
import { variationLabel } from '@/domain/routines/recurrence';
import type { SetDraft } from '@/domain/routines/types';
import { estimateSeconds } from '@/domain/workouts/estimate';
import { startTiming } from '@/domain/workouts/timing';
import type { Workout, WorkoutExercise, WorkoutSet } from '@/domain/workouts/types';

import { newId } from '../ids';
import {
  exercises,
  muscleGroups,
  routines,
  routineVariations,
  workoutExercises,
  workouts,
  workoutSets,
} from '../schema';
import { ValidationError, type Db } from '../types';
import { getSettings } from './settings';

export type StartExercise = {
  exerciseId: string;
  originalExerciseId: string | null;
  sets: SetDraft[];
};

export type StartWorkoutInput = {
  routineId: string;
  variationIndex: number;
  exercises: StartExercise[];
};

/**
 * The variation after the one of the routine's most recent finished workout (completed or
 * incomplete, by start time), wrapping to the first; 0 when the routine was never done.
 * The workout in progress does not count.
 */
export function nextVariationIndex(db: Db, routineId: string, variationCount: number): number {
  const last = db
    .select({ variationIndex: workouts.variationIndex })
    .from(workouts)
    .where(and(eq(workouts.routineId, routineId), ne(workouts.status, 'in_progress')))
    .orderBy(desc(workouts.startedAt))
    .limit(1)
    .get();
  if (!last || variationCount <= 0) return 0;
  return (last.variationIndex + 1) % variationCount;
}

/**
 * Starts a workout from a routine variation, all or nothing: copies the routine data into the
 * workout so later edits to the routine do not change it. Throws `ValidationError` for an
 * empty exercise list, a workout already in progress or a missing or archived routine.
 */
export function startWorkout(
  db: Db,
  input: StartWorkoutInput,
  now: number = Date.now(),
): { id: string } {
  if (input.exercises.length === 0) {
    throw new ValidationError('exercises', 'O treino precisa de pelo menos um exercício.');
  }

  return db.transaction((tx) => {
    if (getActiveWorkout(tx)) {
      throw new ValidationError('workout', 'Já existe um treino em andamento.');
    }
    const routine = tx.select().from(routines).where(eq(routines.id, input.routineId)).get();
    if (!routine || routine.archivedAt !== null) {
      throw new ValidationError('routine', 'Esta ficha não está disponível.');
    }
    const variationCount =
      tx
        .select({ total: count() })
        .from(routineVariations)
        .where(eq(routineVariations.routineId, routine.id))
        .get()?.total ?? 0;
    const settings = getSettings(tx);

    const restSeconds = routine.restSeconds ?? settings.defaultRestSeconds;
    const setCount = input.exercises.reduce((total, item) => total + item.sets.length, 0);
    const id = newId();
    tx.insert(workouts)
      .values({
        id,
        createdAt: now,
        updatedAt: now,
        routineId: routine.id,
        routineName: routine.name,
        routineVersion: routine.currentVersion,
        variationIndex: input.variationIndex,
        variationLabel: variationLabel(routine.name, input.variationIndex, variationCount),
        variationCount,
        restSeconds,
        estimatedSeconds: estimateSeconds(setCount, settings.secondsPerSet, restSeconds),
        status: 'in_progress',
        date: todayIsoDate(new Date(now)),
        currentPosition: 0,
        ...startTiming(now),
      })
      .run();

    input.exercises.forEach((item, position) => {
      const workoutExerciseId = newId();
      tx.insert(workoutExercises)
        .values({
          id: workoutExerciseId,
          workoutId: id,
          exerciseId: item.exerciseId,
          originalExerciseId: item.originalExerciseId,
          position,
          createdAt: now,
          updatedAt: now,
        })
        .run();
      item.sets.forEach((set, setPosition) => {
        tx.insert(workoutSets)
          .values({
            id: newId(),
            workoutExerciseId,
            kind: set.kind,
            position: setPosition,
            planned: true,
            plannedLoadGrams: set.loadGrams,
            plannedReps: set.reps,
            createdAt: now,
            updatedAt: now,
          })
          .run();
      });
    });
    return { id };
  });
}

/** The whole workout, exercises and sets in order, with the exercises' current names. */
export function getWorkout(db: Db, id: string): Workout | null {
  const row = db.select().from(workouts).where(eq(workouts.id, id)).get();
  return row ? readWorkout(db, row) : null;
}

/** The workout in progress, if there is one. */
export function getActiveWorkout(db: Db): Workout | null {
  const row = db
    .select()
    .from(workouts)
    .where(eq(workouts.status, 'in_progress'))
    .orderBy(desc(workouts.startedAt))
    .limit(1)
    .get();
  return row ? readWorkout(db, row) : null;
}

function readWorkout(db: Db, row: typeof workouts.$inferSelect): Workout {
  const original = alias(exercises, 'original_exercises');
  const exerciseRows = db
    .select({
      id: workoutExercises.id,
      exerciseId: workoutExercises.exerciseId,
      exerciseName: exercises.name,
      groupName: muscleGroups.name,
      originalExerciseName: original.name,
      skipped: workoutExercises.skipped,
    })
    .from(workoutExercises)
    .innerJoin(exercises, eq(workoutExercises.exerciseId, exercises.id))
    .innerJoin(muscleGroups, eq(exercises.muscleGroupId, muscleGroups.id))
    .leftJoin(original, eq(workoutExercises.originalExerciseId, original.id))
    .where(eq(workoutExercises.workoutId, row.id))
    .orderBy(asc(workoutExercises.position))
    .all();

  const exerciseRowIds = exerciseRows.map((item) => item.id);
  const setRows =
    exerciseRowIds.length === 0
      ? []
      : db
          .select()
          .from(workoutSets)
          .where(inArray(workoutSets.workoutExerciseId, exerciseRowIds))
          .orderBy(asc(workoutSets.position))
          .all();

  return {
    id: row.id,
    routineId: row.routineId,
    routineName: row.routineName,
    routineVersion: row.routineVersion,
    variationIndex: row.variationIndex,
    variationLabel: row.variationLabel,
    variationCount: row.variationCount,
    restSeconds: row.restSeconds,
    estimatedSeconds: row.estimatedSeconds,
    status: row.status,
    date: row.date,
    currentPosition: row.currentPosition,
    startedAt: row.startedAt,
    endedAt: row.endedAt,
    pausedAt: row.pausedAt,
    segmentStartedAt: row.segmentStartedAt,
    elapsedMs: row.elapsedMs,
    lastSetAt: row.lastSetAt,
    elapsedAtLastSetMs: row.elapsedAtLastSetMs,
    exercises: exerciseRows.map((item): WorkoutExercise => ({
      id: item.id,
      exerciseId: item.exerciseId,
      exerciseName: item.exerciseName,
      groupName: item.groupName,
      originalExerciseName: item.originalExerciseName,
      skipped: item.skipped,
      sets: setRows
        .filter((set) => set.workoutExerciseId === item.id)
        .map((set): WorkoutSet => ({
          id: set.id,
          kind: set.kind,
          planned: set.planned,
          plannedLoadGrams: set.plannedLoadGrams,
          plannedReps: set.plannedReps,
          loadGrams: set.loadGrams,
          reps: set.reps,
          completedAt: set.completedAt,
        })),
    })),
  };
}
