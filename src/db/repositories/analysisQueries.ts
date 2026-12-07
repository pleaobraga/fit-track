import {
  and,
  asc,
  countDistinct,
  desc,
  eq,
  gte,
  inArray,
  isNotNull,
  lte,
  ne,
  sql,
} from 'drizzle-orm';

import type { ExerciseSession, SessionSet } from '@/domain/analysis/evolution';
import { exercisePositions, exerciseStartedAt } from '@/domain/analysis/position';
import { workoutBreakdown, type WorkoutBreakdown } from '@/domain/analysis/workoutBreakdown';
import type { WeekWorkSet } from '@/domain/analysis/weekVolume';
import type { LoadType } from '@/domain/loadType';
import { isPastEntry } from '@/domain/workouts/pastEntry';
import { workoutTitle, workoutTitleParts } from '@/domain/workouts/titles';
import type { Workout } from '@/domain/workouts/types';

import { exercises, muscleGroups, workoutExercises, workouts, workoutSets } from '../schema';
import type { Db } from '../types';
import { placeNames } from './places';
import { atPlace, placedBefore, workOfWorkouts } from './workoutQueries';
import { getWorkout } from './workouts';

export type WorkoutAnalysis = WorkoutBreakdown & {
  workout: Workout;
  /**
   * The work of the previous ended workout of the same routine and variation AT THE SAME PLACE (for
   * a workout without place, the previous one without place); null if none.
   */
  previousWork: number | null;
  /**
   * `previousWork` is the previous time of the variation AT THE SAME PLACE. When there is none but the
   * variation was ended before at another place: 'place' (this workout has a place) or 'none' (it has
   * none); null otherwise (there is a previous time here, or none anywhere). Passed as is to compareWorkText.
   */
  firstWhere: 'place' | 'none' | null;
};

/**
 * The id of the ended workout of the same routine and variation that comes just before, at the
 * same place (for a workout without place, the previous one without place). With `anyPlace`, at
 * any place.
 */
function previousWorkoutId(db: Db, workout: Workout, anyPlace: boolean): string | null {
  const previous = db
    .select({ id: workouts.id })
    .from(workouts)
    .where(
      and(
        eq(workouts.routineId, workout.routineId),
        eq(workouts.variationIndex, workout.variationIndex),
        ne(workouts.id, workout.id),
        inArray(workouts.status, ['completed', 'incomplete']),
        placedBefore(workout),
        anyPlace ? undefined : atPlace(workout.placeId),
      ),
    )
    .orderBy(desc(workouts.date), desc(workouts.startedAt))
    .limit(1)
    .get();
  return previous?.id ?? null;
}

/** Null for a missing workout and for the one in progress. */
export function getWorkoutAnalysis(db: Db, id: string): WorkoutAnalysis | null {
  const workout = getWorkout(db, id);
  if (!workout || workout.status === 'in_progress') return null;
  const previousId = previousWorkoutId(db, workout, false);
  return {
    ...workoutBreakdown(workout),
    workout,
    previousWork:
      previousId === null ? null : (workOfWorkouts(db, [previousId]).get(previousId) ?? 0),
    firstWhere:
      previousId !== null || previousWorkoutId(db, workout, true) === null
        ? null
        : workout.placeId === null
          ? 'none'
          : 'place',
  };
}

const ENDED = ['completed', 'incomplete'] as const;

/**
 * The ids of the ended workouts with a done work set of the exercise (a warm-up alone does not
 * make it done), as a subquery: the other reads
 * filter on it instead of binding a list of ids, which has no limit to reach however many
 * workouts there are over the years.
 */
function workoutsWithDoneSetOf(db: Db, exerciseId: string) {
  return db
    .select({ id: workoutExercises.workoutId })
    .from(workoutExercises)
    .innerJoin(workoutSets, eq(workoutSets.workoutExerciseId, workoutExercises.id))
    .innerJoin(workouts, eq(workouts.id, workoutExercises.workoutId))
    .where(
      and(
        eq(workoutExercises.exerciseId, exerciseId),
        eq(workoutSets.kind, 'work'),
        isNotNull(workoutSets.completedAt),
        inArray(workouts.status, ENDED),
      ),
    );
}

/**
 * Oldest first: every ended workout with at least one done work set of the exercise. The done
 * warm-up sets of those workouts come along in `sets`, with their kind.
 */
export function listExerciseSessions(db: Db, exerciseId: string): ExerciseSession[] {
  const matching = workoutsWithDoneSetOf(db, exerciseId);
  const workoutRows = db
    .select()
    .from(workouts)
    .where(inArray(workouts.id, matching))
    .orderBy(asc(workouts.date), asc(workouts.startedAt))
    .all();
  if (workoutRows.length === 0) return [];

  // Every row of those workouts: the position depends on the other exercises done.
  const rows = db
    .select({
      id: workoutExercises.id,
      workoutId: workoutExercises.workoutId,
      exerciseId: workoutExercises.exerciseId,
      position: workoutExercises.position,
    })
    .from(workoutExercises)
    .where(inArray(workoutExercises.workoutId, matching))
    .orderBy(asc(workoutExercises.position))
    .all();

  const doneSets = db
    .select({
      workoutExerciseId: workoutSets.workoutExerciseId,
      kind: workoutSets.kind,
      measure: workoutSets.measure,
      loadGrams: workoutSets.loadGrams,
      reps: workoutSets.reps,
      seconds: workoutSets.seconds,
      completedAt: workoutSets.completedAt,
      loadType: workoutSets.loadType,
    })
    .from(workoutSets)
    .innerJoin(workoutExercises, eq(workoutSets.workoutExerciseId, workoutExercises.id))
    .where(and(inArray(workoutExercises.workoutId, matching), isNotNull(workoutSets.completedAt)))
    .orderBy(asc(workoutSets.position))
    .all();

  const setsByRow = new Map<string, SessionSet[]>();
  for (const { workoutExerciseId, completedAt, loadGrams, ...set } of doneSets) {
    if (completedAt === null) continue;
    const sets = setsByRow.get(workoutExerciseId) ?? [];
    sets.push({ ...set, loadGrams: loadGrams ?? 0, completedAt });
    setsByRow.set(workoutExerciseId, sets);
  }
  const rowsByWorkout = new Map<string, typeof rows>();
  for (const row of rows) {
    rowsByWorkout.set(row.workoutId, [...(rowsByWorkout.get(row.workoutId) ?? []), row]);
  }

  const names = placeNames(
    db,
    workoutRows.map((workout) => workout.placeId),
  );
  const sessions: ExerciseSession[] = [];
  for (const workout of workoutRows) {
    const workoutRowsOf = rowsByWorkout.get(workout.id) ?? [];
    const positions = exercisePositions(
      workoutRowsOf.map((row) => ({
        key: row.id,
        listPosition: row.position,
        firstDoneAt: exerciseStartedAt(setsByRow.get(row.id) ?? []),
      })),
      isPastEntry(workout),
    );
    // The same exercise twice in a workout is one session, at the first of its positions.
    const own = workoutRowsOf.filter((row) => row.exerciseId === exerciseId);
    const position = Math.min(...own.map((row) => positions.get(row.id) ?? Infinity));
    if (!Number.isFinite(position)) continue;
    sessions.push({
      workoutId: workout.id,
      date: workout.date,
      startedAt: workout.startedAt,
      title: workoutTitle(workout),
      titleParts: workoutTitleParts(workout),
      placeId: workout.placeId,
      placeName: workout.placeId === null ? null : (names.get(workout.placeId) ?? null),
      routineName: workout.routineName,
      variationLabel: workout.variationLabel,
      position,
      sets: own.flatMap((row) => setsByRow.get(row.id) ?? []),
    });
  }
  return sessions;
}

export type AnalysisExerciseItem = {
  id: string;
  name: string;
  groupId: string;
  groupName: string;
  workoutCount: number; // ended workouts with a done work set of it
  lastDate: string; // yyyy-mm-dd of the latest of them
  /** The heaviest done work set of all those workouts, as a total (per side doubled); 0 when none had a load. */
  maxLoadGrams: number;
};

/** Exercises with at least one such workout, archived ones too, by normalized name, then id. */
export function listAnalysisExercises(db: Db): AnalysisExerciseItem[] {
  return db
    .select({
      id: exercises.id,
      name: exercises.name,
      groupId: muscleGroups.id,
      groupName: muscleGroups.name,
      workoutCount: countDistinct(workouts.id),
      lastDate: sql<string>`max(${workouts.date})`,
      maxLoadGrams:
        sql<number>`coalesce(max(case when ${workoutSets.loadType} = 'per_side' then ${workoutSets.loadGrams} * 2 else ${workoutSets.loadGrams} end), 0)`.mapWith(
          Number,
        ),
    })
    .from(workoutSets)
    .innerJoin(workoutExercises, eq(workoutSets.workoutExerciseId, workoutExercises.id))
    .innerJoin(workouts, eq(workoutExercises.workoutId, workouts.id))
    .innerJoin(exercises, eq(workoutExercises.exerciseId, exercises.id))
    .innerJoin(muscleGroups, eq(exercises.muscleGroupId, muscleGroups.id))
    .where(
      and(
        eq(workoutSets.kind, 'work'),
        isNotNull(workoutSets.completedAt),
        inArray(workouts.status, ENDED),
      ),
    )
    .groupBy(exercises.id)
    .orderBy(asc(exercises.nameNormalized), asc(exercises.id))
    .all();
}

/** The done work sets by reps of the latest session that has any; null when there is none. */
export function getLastRepsSession(
  db: Db,
  exerciseId: string,
): { date: string; sets: { loadGrams: number; reps: number; loadType: LoadType }[] } | null {
  const sessions = listExerciseSessions(db, exerciseId);
  for (let index = sessions.length - 1; index >= 0; index -= 1) {
    const session = sessions[index];
    const sets = (session?.sets ?? []).flatMap((set) =>
      set.kind === 'work' && set.measure === 'reps' && set.reps !== null
        ? [{ loadGrams: set.loadGrams, reps: set.reps, loadType: set.loadType }]
        : [],
    );
    if (session && sets.length > 0) return { date: session.date, sets };
  }
  return null;
}

/**
 * The done work sets of the ended workouts (concluded or not) whose date is from `from` to `to`, both
 * included (yyyy-mm-dd), each with its workout and the muscle group its exercise is in now. One
 * statement; warm-ups, pending sets and the workout in progress stay out.
 */
export function listWorkSetsBetween(db: Db, from: string, to: string): WeekWorkSet[] {
  const rows: WeekWorkSet[] = db
    .select({
      workoutId: workouts.id,
      groupId: muscleGroups.id,
      groupName: muscleGroups.name,
      kind: workoutSets.kind,
      measure: workoutSets.measure,
      loadGrams: workoutSets.loadGrams,
      reps: workoutSets.reps,
      seconds: workoutSets.seconds,
      completedAt: workoutSets.completedAt,
      loadType: workoutSets.loadType,
    })
    .from(workoutSets)
    .innerJoin(workoutExercises, eq(workoutSets.workoutExerciseId, workoutExercises.id))
    .innerJoin(workouts, eq(workoutExercises.workoutId, workouts.id))
    .innerJoin(exercises, eq(workoutExercises.exerciseId, exercises.id))
    .innerJoin(muscleGroups, eq(exercises.muscleGroupId, muscleGroups.id))
    .where(
      and(
        eq(workoutSets.kind, 'work'),
        isNotNull(workoutSets.completedAt),
        inArray(workouts.status, ENDED),
        gte(workouts.date, from),
        lte(workouts.date, to),
      ),
    )
    .all();
  return rows;
}
