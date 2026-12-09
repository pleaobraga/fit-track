import { and, asc, eq, inArray, type SQL } from 'drizzle-orm';

import type { RoutineExerciseDraft, SetDraft } from '@/domain/routines/types';
import {
  groupColumns,
  groupField,
  plannedSetColumns,
  techniqueField,
} from '@/domain/techniques/rows';

import { newId } from '../ids';
import {
  exercises,
  muscleGroups,
  placePlannedSets,
  placeRoutineExercises,
  placeRoutines,
} from '../schema';
import type { Db } from '../types';

/**
 * The rows of a place's own lists. Imports the schema only, so routines.ts, places.ts and
 * exercises.ts can use it without an import cycle.
 */

/** A place's own lists of a routine, by variation position, with each exercise's name, group, measure and load type now. */
export function readPlaceLists(
  db: Db,
  routineId: string,
  placeId: string,
): Map<number, RoutineExerciseDraft[]> {
  const listRows = db
    .select({ id: placeRoutines.id, position: placeRoutines.variationPosition })
    .from(placeRoutines)
    .where(and(eq(placeRoutines.routineId, routineId), eq(placeRoutines.placeId, placeId)))
    .all();
  const lists = new Map<number, RoutineExerciseDraft[]>();
  if (listRows.length === 0) return lists;

  const exerciseRows = db
    .select({
      id: placeRoutineExercises.id,
      placeRoutineId: placeRoutineExercises.placeRoutineId,
      exerciseId: placeRoutineExercises.exerciseId,
      exerciseName: exercises.name,
      groupName: muscleGroups.name,
      measure: exercises.measure,
      loadType: exercises.loadType,
      groupKey: placeRoutineExercises.groupKey,
      groupKind: placeRoutineExercises.groupKind,
    })
    .from(placeRoutineExercises)
    .innerJoin(exercises, eq(placeRoutineExercises.exerciseId, exercises.id))
    .innerJoin(muscleGroups, eq(exercises.muscleGroupId, muscleGroups.id))
    .where(
      inArray(
        placeRoutineExercises.placeRoutineId,
        listRows.map((row) => row.id),
      ),
    )
    .orderBy(asc(placeRoutineExercises.position))
    .all();
  const setRows =
    exerciseRows.length === 0
      ? []
      : db
          .select({
            placeRoutineExerciseId: placePlannedSets.placeRoutineExerciseId,
            kind: placePlannedSets.kind,
            loadGrams: placePlannedSets.loadGrams,
            reps: placePlannedSets.reps,
            seconds: placePlannedSets.seconds,
            technique: placePlannedSets.technique,
          })
          .from(placePlannedSets)
          .where(
            inArray(
              placePlannedSets.placeRoutineExerciseId,
              exerciseRows.map((row) => row.id),
            ),
          )
          .orderBy(asc(placePlannedSets.position))
          .all();

  for (const list of listRows) {
    lists.set(
      list.position,
      exerciseRows
        .filter((row) => row.placeRoutineId === list.id)
        .map((row): RoutineExerciseDraft => ({
          exerciseId: row.exerciseId,
          exerciseName: row.exerciseName,
          groupName: row.groupName,
          measure: row.measure,
          loadType: row.loadType,
          sets: setRows
            .filter((set) => set.placeRoutineExerciseId === row.id)
            .map((set): SetDraft => ({
              kind: set.kind,
              loadGrams: set.loadGrams,
              reps: set.reps,
              seconds: set.seconds,
              ...techniqueField(set.technique),
            })),
          ...groupField(row.groupKey, row.groupKind),
        })),
    );
  }
  return lists;
}

/** The ids of the place_routines rows of a routine, of a place, or of one variation of a routine at a place. */
export function placeListIds(
  db: Db,
  where: { routineId?: string; placeId?: string; variationPosition?: number },
): string[] {
  const conditions: SQL[] = [];
  if (where.routineId !== undefined) conditions.push(eq(placeRoutines.routineId, where.routineId));
  if (where.placeId !== undefined) conditions.push(eq(placeRoutines.placeId, where.placeId));
  if (where.variationPosition !== undefined) {
    conditions.push(eq(placeRoutines.variationPosition, where.variationPosition));
  }
  return db
    .select({ id: placeRoutines.id })
    .from(placeRoutines)
    .where(and(...conditions))
    .all()
    .map((row) => row.id);
}

/** Deletes those place_routines rows and the rows under them, children first. */
export function deletePlaceLists(db: Db, ids: readonly string[]): void {
  if (ids.length === 0) return;
  const exerciseIds = db
    .select({ id: placeRoutineExercises.id })
    .from(placeRoutineExercises)
    .where(inArray(placeRoutineExercises.placeRoutineId, [...ids]));
  db.delete(placePlannedSets)
    .where(inArray(placePlannedSets.placeRoutineExerciseId, exerciseIds))
    .run();
  db.delete(placeRoutineExercises)
    .where(inArray(placeRoutineExercises.placeRoutineId, [...ids]))
    .run();
  db.delete(placeRoutines)
    .where(inArray(placeRoutines.id, [...ids]))
    .run();
}

/** Replaces the list of (place, routine, variation position): its row and the rows under it. */
export function writePlaceList(
  db: Db,
  input: {
    placeId: string;
    routineId: string;
    variationPosition: number;
    exercises: readonly RoutineExerciseDraft[];
  },
  now: number,
): void {
  deletePlaceLists(
    db,
    placeListIds(db, {
      routineId: input.routineId,
      placeId: input.placeId,
      variationPosition: input.variationPosition,
    }),
  );
  const placeRoutineId = newId();
  db.insert(placeRoutines)
    .values({
      id: placeRoutineId,
      createdAt: now,
      updatedAt: now,
      placeId: input.placeId,
      routineId: input.routineId,
      variationPosition: input.variationPosition,
    })
    .run();
  input.exercises.forEach((exercise, position) => {
    const placeRoutineExerciseId = newId();
    db.insert(placeRoutineExercises)
      .values({
        id: placeRoutineExerciseId,
        createdAt: now,
        updatedAt: now,
        placeRoutineId,
        exerciseId: exercise.exerciseId,
        position,
        ...groupColumns(exercise.group),
      })
      .run();
    exercise.sets.forEach((set, setPosition) => {
      db.insert(placePlannedSets)
        .values({
          id: newId(),
          createdAt: now,
          updatedAt: now,
          placeRoutineExerciseId,
          kind: set.kind,
          position: setPosition,
          ...plannedSetColumns(set),
          seconds: set.seconds ?? null,
        })
        .run();
    });
  });
}

/** Moves the lists of a routine to new variation positions (in two passes: the unique index). */
export function movePlaceLists(
  db: Db,
  routineId: string,
  moves: readonly { from: number; to: number }[],
  now: number,
): void {
  if (moves.length === 0) return;
  const rows = db
    .select({ id: placeRoutines.id, position: placeRoutines.variationPosition })
    .from(placeRoutines)
    .where(
      and(
        eq(placeRoutines.routineId, routineId),
        inArray(
          placeRoutines.variationPosition,
          moves.map((move) => move.from),
        ),
      ),
    )
    .all();
  const targetOf = new Map(moves.map((move) => [move.from, move.to]));
  // First pass: out of the way of every real position, so the unique index never clashes.
  for (const row of rows) {
    db.update(placeRoutines)
      .set({ variationPosition: -1 - row.position })
      .where(eq(placeRoutines.id, row.id))
      .run();
  }
  for (const row of rows) {
    const to = targetOf.get(row.position);
    if (to === undefined) continue;
    db.update(placeRoutines)
      .set({ variationPosition: to, updatedAt: now })
      .where(eq(placeRoutines.id, row.id))
      .run();
  }
}
