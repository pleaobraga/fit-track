import { and, asc, desc, eq, inArray, isNotNull, lt, ne, or } from 'drizzle-orm';
import type { SQL } from 'drizzle-orm';

import { variationLabel } from '@/domain/routines/recurrence';
import { estimateSeconds } from '@/domain/workouts/estimate';
import type { LastTime, PastSet } from '@/domain/workouts/prefill';
import { workoutShortTitle, workoutTitle } from '@/domain/workouts/titles';
import type { WorkoutStatus } from '@/domain/workouts/types';

import { exercises, muscleGroups, workoutExercises, workouts, workoutSets } from '../schema';
import type { Db } from '../types';
import { getRoutineDraft, listRoutines } from './routines';
import { getSettings } from './settings';
import { nextVariationIndex } from './workouts';

export type StartOption = {
  routineId: string;
  routineName: string;
  variationCount: number;
  variationIndex: number; // the next one
  variationLabel: string;
  title: string; // workoutTitle
  groups: string[]; // of the next variation, no repeats, in order
  exerciseCount: number;
  estimatedSeconds: number;
};

export type WorkoutListItem = {
  id: string;
  title: string;
  shortTitle: string;
  status: WorkoutStatus;
  date: string;
  startedAt: number;
  endedAt: number | null;
  durationMs: number;
  estimatedSeconds: number;
  /** False for a workout launched afterwards for a past day, whose start and end are placeholders. */
  timesKnown: boolean;
  groups: string[];
};

function unique(values: string[]): string[] {
  return [...new Set(values)];
}

/**
 * One option per active routine, in the order of the routines list: the variation that comes
 * next, with the estimate from the current settings.
 */
export function listStartOptions(db: Db): StartOption[] {
  const { secondsPerSet, defaultRestSeconds } = getSettings(db);
  const options: StartOption[] = [];
  for (const routine of listRoutines(db)) {
    const stored = getRoutineDraft(db, routine.id);
    if (!stored) continue;
    const { draft } = stored;
    const variationCount = draft.variations.length;
    const variationIndex = nextVariationIndex(db, routine.id, variationCount);
    const variation = draft.variations[variationIndex];
    if (!variation) continue;

    const label = variationLabel(
      draft.name,
      variationIndex,
      variationCount,
      variation.name ?? null,
    );
    const setCount = variation.exercises.reduce((total, item) => total + item.sets.length, 0);
    options.push({
      routineId: routine.id,
      routineName: draft.name,
      variationCount,
      variationIndex,
      variationLabel: label,
      title: workoutTitle({
        routineName: draft.name,
        variationIndex,
        variationLabel: label,
        variationCount,
      }),
      groups: unique(variation.exercises.map((item) => item.groupName)),
      exerciseCount: variation.exercises.length,
      estimatedSeconds: estimateSeconds(
        setCount,
        secondsPerSet,
        draft.restSeconds ?? defaultRestSeconds,
      ),
    });
  }
  return options;
}

type WorkoutRow = typeof workouts.$inferSelect;

/** List items for the rows, in their order; groups are those of the exercises in the workout. */
function toListItems(db: Db, rows: WorkoutRow[]): WorkoutListItem[] {
  if (rows.length === 0) return [];
  const groupRows = db
    .select({ workoutId: workoutExercises.workoutId, groupName: muscleGroups.name })
    .from(workoutExercises)
    .innerJoin(exercises, eq(workoutExercises.exerciseId, exercises.id))
    .innerJoin(muscleGroups, eq(exercises.muscleGroupId, muscleGroups.id))
    .where(
      inArray(
        workoutExercises.workoutId,
        rows.map((row) => row.id),
      ),
    )
    .orderBy(asc(workoutExercises.position))
    .all();

  return rows.map((row) => ({
    id: row.id,
    title: workoutTitle(row),
    shortTitle: workoutShortTitle(row),
    status: row.status,
    date: row.date,
    startedAt: row.startedAt,
    endedAt: row.endedAt,
    durationMs: row.elapsedMs,
    estimatedSeconds: row.estimatedSeconds,
    timesKnown: row.timesKnown,
    groups: unique(
      groupRows.filter((item) => item.workoutId === row.id).map((item) => item.groupName),
    ),
  }));
}

/** Workouts ended without being completed, newest first. */
export function listIncompleteWorkouts(db: Db): WorkoutListItem[] {
  return toListItems(
    db,
    db
      .select()
      .from(workouts)
      .where(eq(workouts.status, 'incomplete'))
      .orderBy(desc(workouts.startedAt))
      .all(),
  );
}

/** Workouts ended (completed or not) that started on the local day `isoDate`, oldest first. */
export function listFinishedWorkoutsOn(db: Db, isoDate: string): WorkoutListItem[] {
  return toListItems(
    db,
    db
      .select()
      .from(workouts)
      .where(and(eq(workouts.date, isoDate), ne(workouts.status, 'in_progress')))
      .orderBy(asc(workouts.startedAt))
      .all(),
  );
}

/**
 * Where a workout sits in time: its local day first, then when it started. The day comes first
 * because a workout launched afterwards for a past day is created later but dated (and started,
 * at midday) on that day; `startedAt` only orders two workouts of the same day.
 */
export type WorkoutPlace = { date: string; startedAt: number };

/** The exercise in the most recent ended workout that matches `filter` and has a done set of it. */
function findLastTime(
  db: Db,
  exerciseId: string,
  excludeWorkoutId: string,
  before: WorkoutPlace | undefined,
  filter: SQL | undefined,
): LastTime | null {
  const found = db
    .select({ workoutExerciseId: workoutExercises.id, startedAt: workouts.startedAt })
    .from(workoutExercises)
    .innerJoin(workouts, eq(workoutExercises.workoutId, workouts.id))
    .where(
      and(
        eq(workoutExercises.exerciseId, exerciseId),
        ne(workouts.id, excludeWorkoutId),
        inArray(workouts.status, ['completed', 'incomplete']),
        filter,
        before &&
          or(
            lt(workouts.date, before.date),
            and(eq(workouts.date, before.date), lt(workouts.startedAt, before.startedAt)),
          ),
        inArray(
          workoutExercises.id,
          db
            .select({ id: workoutSets.workoutExerciseId })
            .from(workoutSets)
            .where(isNotNull(workoutSets.completedAt)),
        ),
      ),
    )
    .orderBy(desc(workouts.date), desc(workouts.startedAt))
    .limit(1)
    .get();
  if (!found) return null;

  const sets = db
    .select()
    .from(workoutSets)
    .where(eq(workoutSets.workoutExerciseId, found.workoutExerciseId))
    .orderBy(asc(workoutSets.position))
    .all()
    .map((set): PastSet => ({
      kind: set.kind,
      measure: set.measure,
      done: set.completedAt !== null,
      loadGrams: set.loadGrams,
      reps: set.reps,
      seconds: set.seconds,
      plannedLoadGrams: set.plannedLoadGrams,
      plannedReps: set.plannedReps,
      plannedSeconds: set.plannedSeconds,
    }));
  return { startedAt: found.startedAt, sets };
}

/**
 * The exercise in the latest earlier workout of the same routine and variation, and in the
 * latest earlier workout of any routine. Only ended workouts where it had a done set count.
 * With `before`, only workouts that come before that place in time count: a finished workout
 * opened to be corrected does not take a newer one for its last time. Without it, every other
 * ended workout counts (the one in progress is the latest).
 */
export function getLastTimes(
  db: Db,
  query: {
    exerciseId: string;
    routineId: string;
    variationIndex: number;
    excludeWorkoutId: string;
    before?: WorkoutPlace;
  },
): { sameVariation: LastTime | null; anywhere: LastTime | null } {
  const { exerciseId, routineId, variationIndex, excludeWorkoutId, before } = query;
  return {
    sameVariation: findLastTime(
      db,
      exerciseId,
      excludeWorkoutId,
      before,
      and(eq(workouts.routineId, routineId), eq(workouts.variationIndex, variationIndex)),
    ),
    anywhere: findLastTime(db, exerciseId, excludeWorkoutId, before, undefined),
  };
}
