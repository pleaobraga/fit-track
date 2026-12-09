import { and, asc, count, eq, inArray, max, ne } from 'drizzle-orm';

import { draftVariationLabels } from '@/domain/routines/recurrence';
import {
  hasListChange,
  listAfterWorkout,
  listChanges,
  sameExerciseList,
  type ListChanges,
} from '@/domain/routines/placeRoutine';
import type { RoutineDraft, RoutineExerciseDraft } from '@/domain/routines/types';
import { validateExerciseList } from '@/domain/routines/validate';

import { workoutExercises, workouts } from '../schema';
import { ValidationError, type Db } from '../types';
import { normalizeGroups } from '@/domain/routines/groups';
import { deletePlaceLists, placeListIds, readPlaceLists, writePlaceList } from './placeRoutineRows';
import { assertPlaceExists } from './places';
import { fitToMeasures, getRoutineDraft, listRoutines } from './routines';
import { getWorkout } from './workouts';

/** A routine as it is at a place: each variation the place changed has the place's own list. */
export type RoutineAtPlace = {
  draft: RoutineDraft;
  /** By variation: true where the list is the place's own; all false without place. */
  own: boolean[];
};

/** Null for an unknown routine. `placeId` null: the routine itself. Error for an unknown place. */
export function getRoutineDraftAt(
  db: Db,
  routineId: string,
  placeId: string | null,
): RoutineAtPlace | null {
  assertPlaceExists(db, placeId);
  const stored = getRoutineDraft(db, routineId);
  if (!stored) return null;
  const lists =
    placeId === null
      ? new Map<number, RoutineExerciseDraft[]>()
      : readPlaceLists(db, routineId, placeId);
  const draft: RoutineDraft = {
    ...stored.draft,
    variations: stored.draft.variations.map((variation, index) => {
      const own = lists.get(index);
      return own === undefined ? variation : { ...variation, exercises: own };
    }),
  };
  return {
    draft: fitToMeasures(draft, db),
    own: stored.draft.variations.map((_, index) => lists.has(index)),
  };
}

/** Whether the place has a list of its own for that variation; false without place. */
export function hasPlaceVariation(
  db: Db,
  input: { routineId: string; variationIndex: number; placeId: string | null },
): boolean {
  if (input.placeId === null) return false;
  return (
    placeListIds(db, {
      routineId: input.routineId,
      placeId: input.placeId,
      variationPosition: input.variationIndex,
    }).length > 0
  );
}

/**
 * Saves the list of one variation at a place, all or nothing, as the place's own (a whole copy). A list
 * equal to the routine's variation (sameExerciseList, after fitToMeasures) deletes the place's own
 * instead: the place follows the routine again. Says whether the place has its own list now.
 * ValidationError from validateExerciseList; Error for an unknown routine, variation or place.
 * Never touches the routine, its version or its history.
 */
export function savePlaceVariation(
  db: Db,
  input: {
    routineId: string;
    placeId: string;
    variationIndex: number;
    exercises: readonly RoutineExerciseDraft[];
  },
  now: number = Date.now(),
): { own: boolean } {
  return db.transaction((tx) => {
    assertPlaceExists(tx, input.placeId);
    const stored = getRoutineDraft(tx, input.routineId);
    if (!stored) throw new Error(`Routine not found: ${input.routineId}`);
    const routine = fitToMeasures(stored.draft, tx);
    const variation = routine.variations[input.variationIndex];
    if (!variation) {
      throw new Error(`Variation not found: ${input.routineId} ${input.variationIndex}`);
    }
    const label =
      routine.variations.length === 1
        ? null
        : (draftVariationLabels(routine)[input.variationIndex] ?? null);
    const [problem] = validateExerciseList(input.exercises, label);
    if (problem) throw new ValidationError(problem.field, problem.message);

    const fitted = normalizeGroups(
      fitToMeasures({ ...routine, variations: [{ exercises: [...input.exercises] }] }, tx)
        .variations[0]?.exercises ?? [],
    );
    const key = {
      routineId: input.routineId,
      placeId: input.placeId,
      variationPosition: input.variationIndex,
    };
    if (sameExerciseList(fitted, variation.exercises)) {
      deletePlaceLists(tx, placeListIds(tx, key));
      return { own: false };
    }
    writePlaceList(tx, { ...key, exercises: fitted }, now);
    return { own: true };
  });
}

/** "Voltar ao padrão": deletes the place's own list of that variation; nothing when it has none. */
export function resetPlaceVariation(
  db: Db,
  input: { routineId: string; placeId: string; variationIndex: number },
): void {
  db.transaction((tx) => {
    deletePlaceLists(
      tx,
      placeListIds(tx, {
        routineId: input.routineId,
        placeId: input.placeId,
        variationPosition: input.variationIndex,
      }),
    );
  });
}

export type PlaceRoutineItem = {
  routineId: string;
  routineName: string;
  /** Ended workouts (completed or not) of the routine at the place; 0 for one never done there. */
  workoutCount: number;
  /** yyyy-mm-dd of the latest of them; null when none. */
  lastWorkoutDate: string | null;
};

/**
 * Every active routine, in the order of the Fichas tab (listRoutines: sortOrder, then creation),
 * each with its ended workouts at the place. Error for an unknown place.
 */
export function listPlaceRoutines(db: Db, placeId: string): PlaceRoutineItem[] {
  assertPlaceExists(db, placeId);
  const active = listRoutines(db);
  if (active.length === 0) return [];
  const stats = new Map(
    db
      .select({
        routineId: workouts.routineId,
        total: count(),
        last: max(workouts.date),
      })
      .from(workouts)
      .where(
        and(
          eq(workouts.placeId, placeId),
          ne(workouts.status, 'in_progress'),
          inArray(
            workouts.routineId,
            active.map((routine) => routine.id),
          ),
        ),
      )
      .groupBy(workouts.routineId)
      .all()
      .map((row) => [row.routineId, row]),
  );
  return active.map((routine) => {
    const row = stats.get(routine.id);
    return {
      routineId: routine.id,
      routineName: routine.name,
      workoutCount: row?.total ?? 0,
      lastWorkoutDate: row?.last ?? null,
    };
  });
}

export type PlaceRoutineOffer = {
  placeName: string;
  /** Exercises only: setsChanged is always 0, sets and loads never make an offer. */
  changes: ListChanges;
};

/** The ended workout at a place, the list it started from and what changed; null when there is nothing to offer. */
function offerParts(db: Db, workoutId: string) {
  const workout = getWorkout(db, workoutId);
  if (!workout || workout.status === 'in_progress') return null;
  if (workout.placeId === null || workout.placeName === null) return null;
  const atPlace = getRoutineDraftAt(db, workout.routineId, workout.placeId);
  const startedFrom = atPlace?.draft.variations[workout.variationIndex]?.exercises;
  if (!startedFrom) return null;
  // The exercises "Trocar exercício" replaced, in the order of the workout: only these are swaps.
  const originals = db
    .select({ originalExerciseId: workoutExercises.originalExerciseId })
    .from(workoutExercises)
    .where(eq(workoutExercises.workoutId, workout.id))
    .orderBy(asc(workoutExercises.position))
    .all();
  // Names and ids only: a WorkoutSet fits SetDraft by shape and would be compared by mistake.
  const changes = listChanges(
    startedFrom.map(({ exerciseId, exerciseName, group }) => ({ exerciseId, exerciseName, group })),
    workout.exercises.map(({ exerciseId, exerciseName, group }, index) => ({
      exerciseId,
      exerciseName,
      group,
      originalExerciseId: originals[index]?.originalExerciseId ?? null,
    })),
    { recordedSwaps: true, groups: true },
  );
  if (!hasListChange(changes)) return null;
  return { workout, placeId: workout.placeId, placeName: workout.placeName, startedFrom, changes };
}

/**
 * What the end of the workout offers to save for its place: null when the workout has no place, is
 * in progress, its routine or variation is gone, or its exercises (skipped ones too, in their order)
 * have no list change against the list it started from: the place's own list as it is now, else the
 * routine's variation.
 */
export function placeRoutineOffer(db: Db, workoutId: string): PlaceRoutineOffer | null {
  const parts = offerParts(db, workoutId);
  return parts === null ? null : { placeName: parts.placeName, changes: parts.changes };
}

/**
 * "Salvar": the place's own list of the variation becomes listAfterWorkout(the list it started from,
 * the workout's exercises), through savePlaceVariation. Error when there is nothing to offer.
 */
export function saveWorkoutListAtPlace(db: Db, workoutId: string, now: number = Date.now()): void {
  const parts = offerParts(db, workoutId);
  if (parts === null) throw new Error(`Nothing to save for the place of workout ${workoutId}`);
  savePlaceVariation(
    db,
    {
      routineId: parts.workout.routineId,
      placeId: parts.placeId,
      variationIndex: parts.workout.variationIndex,
      exercises: listAfterWorkout(parts.startedFrom, parts.workout.exercises),
    },
    now,
  );
}
