import { and, asc, desc, eq, inArray, isNotNull, isNull, lt, ne, or } from 'drizzle-orm';
import type { SQL } from 'drizzle-orm';

import { setsWork, type WorkCandidate } from '@/domain/analysis/work';
import { variationLabel } from '@/domain/routines/recurrence';
import { techniqueField } from '@/domain/techniques/rows';
import { estimateWorkoutSeconds } from '@/domain/workouts/estimate';
import type { LastTime, PastSet } from '@/domain/workouts/prefill';
import {
  workoutShortTitle,
  workoutTitle,
  workoutTitleParts,
  type TitleParts,
} from '@/domain/workouts/titles';
import type { WorkoutStatus } from '@/domain/workouts/types';

import { exercises, muscleGroups, workoutExercises, workouts, workoutSets } from '../schema';
import type { Db } from '../types';
import { getRoutineDraftAt } from './placeRoutines';
import { lastUsedPlace, placeNames } from './places';
import { listRoutines } from './routines';
import { getSettings, pauseDefaults } from './settings';
import { nextVariationIndex } from './workouts';
import { withTechnique } from './techniqueColumn';

export type StartOption = {
  routineId: string;
  routineName: string;
  variationCount: number;
  variationIndex: number; // the next one
  variationLabel: string;
  title: string; // workoutTitle
  /** The same title as the name and the variation tag, for the screens that draw the tag. */
  titleParts: TitleParts;
  groups: string[]; // of the next variation, no repeats, in order
  exerciseCount: number;
  estimatedSeconds: number;
};

export type WorkoutListItem = {
  id: string;
  title: string;
  /** The same title as the name and the variation tag, for the screens that draw the tag. */
  titleParts: TitleParts;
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
  /** The place's name now; null for "sem local". */
  placeName: string | null;
};

function unique(values: string[]): string[] {
  return [...new Set(values)];
}

/**
 * One option per active routine, in the order of the routines list: the variation that comes
 * next, with the estimate from the current settings.
 */
export function listStartOptions(db: Db): StartOption[] {
  const settings = getSettings(db);
  const { secondsPerSet, defaultRestSeconds } = settings;
  // The workout starts at the last place: each option counts its list there.
  const placeId = lastUsedPlace(db)?.id ?? null;
  const options: StartOption[] = [];
  for (const routine of listRoutines(db)) {
    const stored = getRoutineDraftAt(db, routine.id, placeId);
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
      titleParts: workoutTitleParts({
        routineName: draft.name,
        variationIndex,
        variationLabel: label,
        variationCount,
      }),
      groups: unique(variation.exercises.map((item) => item.groupName)),
      exerciseCount: variation.exercises.length,
      estimatedSeconds: estimateWorkoutSeconds(variation.exercises, {
        secondsPerSet,
        restSeconds: draft.restSeconds ?? defaultRestSeconds,
        pauses: pauseDefaults(settings),
      }),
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
  const names = placeNames(
    db,
    rows.map((row) => row.placeId),
  );

  return rows.map((row) => ({
    id: row.id,
    title: workoutTitle(row),
    titleParts: workoutTitleParts(row),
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
    placeName: row.placeId === null ? null : (names.get(row.placeId) ?? null),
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

/** Workouts that sit before `place` in time, for `where`. */
export function placedBefore(place: WorkoutPlace): SQL | undefined {
  return or(
    lt(workouts.date, place.date),
    and(eq(workouts.date, place.date), lt(workouts.startedAt, place.startedAt)),
  );
}

/** Workouts at that place, for `where`: `isNull(workouts.placeId)` for null ("sem local"). */
export function atPlace(placeId: string | null): SQL {
  return placeId === null ? isNull(workouts.placeId) : eq(workouts.placeId, placeId);
}

/**
 * The work of each workout, by `setsWork` over the sets of all of them read in one query. A
 * workout without sets is not in the map.
 */
export function workOfWorkouts(db: Db, workoutIds: string[]): Map<string, number> {
  if (workoutIds.length === 0) return new Map();
  const rows = db
    .select({
      workoutId: workoutExercises.workoutId,
      kind: workoutSets.kind,
      measure: workoutSets.measure,
      loadGrams: workoutSets.loadGrams,
      reps: workoutSets.reps,
      completedAt: workoutSets.completedAt,
      loadType: workoutSets.loadType,
      technique: workoutSets.technique,
    })
    .from(workoutSets)
    .innerJoin(workoutExercises, eq(workoutSets.workoutExerciseId, workoutExercises.id))
    .where(inArray(workoutExercises.workoutId, workoutIds))
    .all()
    .map(withTechnique);
  const setsByWorkout = new Map<string, WorkCandidate[]>();
  for (const { workoutId, ...set } of rows) {
    const sets = setsByWorkout.get(workoutId) ?? [];
    sets.push(set);
    setsByWorkout.set(workoutId, sets);
  }
  return new Map([...setsByWorkout].map(([workoutId, sets]) => [workoutId, setsWork(sets)]));
}

export type HistoryFilter = 'all' | 'completed' | 'incomplete';
export type HistoryItem = WorkoutListItem & { work: number };

/** Ended workouts, newest first (by date, then start). The one in progress never appears. */
export function listWorkoutHistory(db: Db, filter: HistoryFilter): HistoryItem[] {
  const items = toListItems(
    db,
    db
      .select()
      .from(workouts)
      .where(
        filter === 'all'
          ? inArray(workouts.status, ['completed', 'incomplete'])
          : eq(workouts.status, filter),
      )
      .orderBy(desc(workouts.date), desc(workouts.startedAt))
      .all(),
  );
  const work = workOfWorkouts(
    db,
    items.map((item) => item.id),
  );
  return items.map((item) => ({ ...item, work: work.get(item.id) ?? 0 }));
}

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
        before && placedBefore(before),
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
      loadType: set.loadType,
      reps: set.reps,
      seconds: set.seconds,
      plannedLoadGrams: set.plannedLoadGrams,
      plannedReps: set.plannedReps,
      plannedSeconds: set.plannedSeconds,
      ...techniqueField(set.technique),
    }));
  return { startedAt: found.startedAt, sets };
}

/**
 * The exercise in the latest earlier workout of the same routine and variation, and in the
 * latest earlier workout of any routine, both at the place of the workout (or both without place);
 * and, only when there is none at that place, in the latest earlier workout of any routine at any
 * place. Only ended workouts where it had a done set count.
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
    /** The place of the workout: only workouts there count. Absent or null: only the workouts without place. */
    placeId?: string | null;
  },
): {
  sameVariation: LastTime | null; // same routine and variation, same place
  anywhere: LastTime | null; // any routine, same place
  /** Any routine, any place, read only when `anywhere` is null: the first time of the exercise at this place. */
  elsewhere: LastTime | null;
} {
  const { exerciseId, routineId, variationIndex, excludeWorkoutId, before } = query;
  const here = atPlace(query.placeId ?? null);
  const anywhere = findLastTime(db, exerciseId, excludeWorkoutId, before, here);
  return {
    sameVariation: findLastTime(
      db,
      exerciseId,
      excludeWorkoutId,
      before,
      and(here, eq(workouts.routineId, routineId), eq(workouts.variationIndex, variationIndex)),
    ),
    anywhere,
    elsewhere:
      anywhere === null ? findLastTime(db, exerciseId, excludeWorkoutId, before, undefined) : null,
  };
}
