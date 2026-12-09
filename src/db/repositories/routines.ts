import { and, asc, count, desc, eq, inArray, isNotNull, isNull, lt, max, ne } from 'drizzle-orm';

import type { LoadType } from '@/domain/loadType';
import type { Measure } from '@/domain/measure';
import {
  describeRecurrence,
  draftVariationLabels,
  normalizeVariationName,
  variationLabel,
} from '@/domain/routines/recurrence';
import type {
  Recurrence,
  RoutineDraft,
  RoutineExerciseDraft,
  SetDraft,
  VariationDraft,
} from '@/domain/routines/types';
import { normalizeGroups } from '@/domain/routines/groups';
import { routineGroups, validateRoutine } from '@/domain/routines/validate';
import { variationMoves } from '@/domain/routines/placeRoutine';
import { summarizeChanges } from '@/domain/routines/versioning';
import { serializeTechnique } from '@/domain/techniques/codec';
import {
  fitSetTechnique,
  groupColumns,
  groupField,
  plannedSetColumns,
  techniqueField,
} from '@/domain/techniques/rows';
import { cleanName } from '@/domain/text';

import { newId } from '../ids';
import {
  absences,
  exercises,
  muscleGroups,
  plannedSets,
  routineExercises,
  routines,
  routineVariations,
  routineVersions,
  workouts,
} from '../schema';
import { ValidationError, type Db } from '../types';
import { deletePlaceLists, movePlaceLists, placeListIds } from './placeRoutineRows';

export type RoutineListItem = {
  id: string;
  name: string;
  variationLabels: string[];
  groups: string[];
  recurrenceText: string;
  recurrenceType: 'rest_days' | 'weekdays';
  archivedAt: number | null;
  workoutCount: number;
};

export type RoutineVersionItem = {
  version: number;
  createdAt: number;
  summary: string[];
  isCurrent: boolean;
};

type RoutineRow = typeof routines.$inferSelect;

const GENERIC_SUMMARY = 'Ficha alterada.';

function requireRoutine(db: Db, id: string): RoutineRow {
  const row = db.select().from(routines).where(eq(routines.id, id)).get();
  if (!row) throw new Error(`Routine not found: ${id}`);
  return row;
}

function toRecurrence(row: RoutineRow): Recurrence {
  if (row.recurrenceType === 'rest_days') {
    return { type: 'rest_days', restDays: row.restDays ?? 0 };
  }
  const weekdays: unknown = row.weekdays === null ? [] : JSON.parse(row.weekdays);
  return { type: 'weekdays', weekdays: Array.isArray(weekdays) ? (weekdays as number[]) : [] };
}

/** Reads the stored routine as a draft, with the current exercise and group names. */
function readDraft(db: Db, row: RoutineRow): RoutineDraft {
  const variationRows = db
    .select({ id: routineVariations.id, name: routineVariations.name })
    .from(routineVariations)
    .where(eq(routineVariations.routineId, row.id))
    .orderBy(asc(routineVariations.position))
    .all();
  const variationIds = variationRows.map((v) => v.id);

  const exerciseRows =
    variationIds.length === 0
      ? []
      : db
          .select({
            id: routineExercises.id,
            variationId: routineExercises.variationId,
            exerciseId: routineExercises.exerciseId,
            exerciseName: exercises.name,
            groupName: muscleGroups.name,
            measure: exercises.measure,
            loadType: exercises.loadType,
            groupKey: routineExercises.groupKey,
            groupKind: routineExercises.groupKind,
          })
          .from(routineExercises)
          .innerJoin(exercises, eq(routineExercises.exerciseId, exercises.id))
          .innerJoin(muscleGroups, eq(exercises.muscleGroupId, muscleGroups.id))
          .where(inArray(routineExercises.variationId, variationIds))
          .orderBy(asc(routineExercises.position))
          .all();
  const exerciseRowIds = exerciseRows.map((e) => e.id);

  const setRows =
    exerciseRowIds.length === 0
      ? []
      : db
          .select({
            routineExerciseId: plannedSets.routineExerciseId,
            kind: plannedSets.kind,
            loadGrams: plannedSets.loadGrams,
            reps: plannedSets.reps,
            seconds: plannedSets.seconds,
            technique: plannedSets.technique,
          })
          .from(plannedSets)
          .where(inArray(plannedSets.routineExerciseId, exerciseRowIds))
          .orderBy(asc(plannedSets.position))
          .all();

  const variations: VariationDraft[] = variationRows.map((variation) => ({
    name: variation.name,
    exercises: exerciseRows
      .filter((e) => e.variationId === variation.id)
      .map((e): RoutineExerciseDraft => ({
        exerciseId: e.exerciseId,
        exerciseName: e.exerciseName,
        groupName: e.groupName,
        measure: e.measure,
        loadType: e.loadType,
        sets: setRows
          .filter((s) => s.routineExerciseId === e.id)
          .map((s): SetDraft => ({
            kind: s.kind,
            loadGrams: s.loadGrams,
            reps: s.reps,
            seconds: s.seconds,
            ...techniqueField(s.technique),
          })),
        ...groupField(e.groupKey, e.groupKind),
      })),
  }));

  return {
    name: row.name,
    restSeconds: row.restSeconds,
    recurrence: toRecurrence(row),
    startDate: row.startDate,
    variations,
  };
}

/**
 * What counts as a change: everything the user planned and the variation names, but not the
 * routine's start date. The measure and the load type are not part of it: they belong to the
 * exercise, not to the routine.
 */
function contentKey(draft: RoutineDraft): string {
  const { recurrence } = draft;
  return JSON.stringify({
    name: draft.name,
    restSeconds: draft.restSeconds,
    recurrence:
      recurrence.type === 'rest_days'
        ? { type: recurrence.type, restDays: recurrence.restDays }
        : { type: recurrence.type, weekdays: sortedWeekdays(recurrence.weekdays) },
    variations: draft.variations.map((variation) => ({
      name: variation.name ?? null,
      // A technique and a group join the key only when there is one, so a routine without them
      // keeps the key it always had and is never given a version just by being opened.
      exercises: variation.exercises.map((exercise) => ({
        exerciseId: exercise.exerciseId,
        sets: exercise.sets.map((set) => {
          const technique = serializeTechnique(set.technique);
          const values = [set.kind, set.loadGrams, set.reps, set.seconds ?? null];
          return technique === null ? values : [...values, technique];
        }),
        ...(exercise.group ? { group: [exercise.group.key, exercise.group.kind] } : {}),
      })),
    })),
  });
}

function sortedWeekdays(weekdays: number[]): number[] {
  return [...new Set(weekdays)].sort((a, b) => a - b);
}

/** The exercises' measure and load type as they are now, by exercise id. */
function currentKinds(
  db: Db,
  draft: RoutineDraft,
): Map<string, { measure: Measure; loadType: LoadType }> {
  const ids = [...new Set(draft.variations.flatMap((v) => v.exercises.map((e) => e.exerciseId)))];
  if (ids.length === 0) return new Map();
  return new Map(
    db
      .select({ id: exercises.id, measure: exercises.measure, loadType: exercises.loadType })
      .from(exercises)
      .where(inArray(exercises.id, ids))
      .all()
      .map((row) => [row.id, { measure: row.measure, loadType: row.loadType }]),
  );
}

/** The draft with each exercise carrying the measure and load type it has now, and sets that fit the measure. */
export function fitToMeasures(draft: RoutineDraft, db: Db): RoutineDraft {
  const kindOf = currentKinds(db, draft);
  return {
    ...draft,
    variations: draft.variations.map((variation) => ({
      ...variation,
      exercises: variation.exercises.map((exercise) => {
        const current = kindOf.get(exercise.exerciseId);
        return {
          ...withMeasure(exercise, current?.measure ?? exercise.measure ?? 'reps'),
          loadType: current?.loadType ?? exercise.loadType ?? 'total',
        };
      }),
    })),
  };
}

/**
 * The exercise with its measure and sets that fit it: a timed exercise plans no repetitions and
 * a repetitions one plans no seconds.
 */
function withMeasure(exercise: RoutineExerciseDraft, measure: Measure): RoutineExerciseDraft {
  return {
    ...exercise,
    measure,
    sets: exercise.sets.map((set) =>
      measure === 'time'
        ? fitSetTechnique({ ...set, reps: null, seconds: set.seconds ?? null }, measure)
        : fitSetTechnique({ ...set, seconds: null }, measure),
    ),
  };
}

/**
 * The draft as it is stored: the name trimmed with inner whitespace collapsed (a keyboard
 * suggestion leaves a trailing space), each variation name cleaned the same way (null when it
 * is missing or is the automatic label) and the weekdays sorted without repeats. `saveRoutine`
 * uses only this form for validation, rows, snapshot, comparison and summary (once
 * `fitToMeasures` has put the exercises' measure and load type in it).
 */
/** A draft exercise outside a group carries no `group` key, as drafts made before groups. */
function withoutEmptyGroup(exercise: RoutineExerciseDraft): RoutineExerciseDraft {
  if (exercise.group) return exercise;
  const { group: _none, ...rest } = exercise;
  return rest;
}

function normalizeDraft(draft: RoutineDraft): RoutineDraft {
  const { recurrence } = draft;
  const name = cleanName(draft.name);
  const total = draft.variations.length;
  return {
    ...draft,
    name,
    variations: draft.variations.map((variation, index) => ({
      ...variation,
      name: normalizeVariationName(variation.name, name, index, total),
      exercises: normalizeGroups(
        variation.exercises.map((exercise): RoutineExerciseDraft => ({
          ...exercise,
          sets: exercise.sets.map((set) => fitSetTechnique(set, exercise.measure ?? 'reps')),
        })),
      ).map(withoutEmptyGroup),
    })),
    recurrence:
      recurrence.type === 'weekdays'
        ? { type: 'weekdays', weekdays: sortedWeekdays(recurrence.weekdays) }
        : recurrence,
  };
}

function deleteChildren(db: Db, routineId: string): void {
  const variationIds = db
    .select({ id: routineVariations.id })
    .from(routineVariations)
    .where(eq(routineVariations.routineId, routineId));
  const exerciseRowIds = db
    .select({ id: routineExercises.id })
    .from(routineExercises)
    .where(inArray(routineExercises.variationId, variationIds));
  db.delete(plannedSets).where(inArray(plannedSets.routineExerciseId, exerciseRowIds)).run();
  db.delete(routineExercises).where(inArray(routineExercises.variationId, variationIds)).run();
  db.delete(routineVariations).where(eq(routineVariations.routineId, routineId)).run();
}

function insertChildren(db: Db, routineId: string, draft: RoutineDraft, now: number): void {
  draft.variations.forEach((variation, variationPosition) => {
    const variationId = newId();
    db.insert(routineVariations)
      .values({
        id: variationId,
        routineId,
        position: variationPosition,
        name: variation.name ?? null,
        createdAt: now,
        updatedAt: now,
      })
      .run();
    variation.exercises.forEach((exercise, exercisePosition) => {
      const routineExerciseId = newId();
      db.insert(routineExercises)
        .values({
          id: routineExerciseId,
          variationId,
          exerciseId: exercise.exerciseId,
          position: exercisePosition,
          ...groupColumns(exercise.group),
          createdAt: now,
          updatedAt: now,
        })
        .run();
      exercise.sets.forEach((set, setPosition) => {
        db.insert(plannedSets)
          .values({
            id: newId(),
            routineExerciseId,
            kind: set.kind,
            position: setPosition,
            ...plannedSetColumns(set),
            seconds: set.seconds ?? null,
            createdAt: now,
            updatedAt: now,
          })
          .run();
      });
    });
  });
}

function recurrenceColumns(recurrence: Recurrence) {
  return recurrence.type === 'rest_days'
    ? { recurrenceType: recurrence.type, restDays: recurrence.restDays, weekdays: null }
    : {
        recurrenceType: recurrence.type,
        restDays: null,
        weekdays: JSON.stringify(sortedWeekdays(recurrence.weekdays)),
      };
}

function insertVersion(
  db: Db,
  routineId: string,
  version: number,
  draft: RoutineDraft,
  summary: string[],
  now: number,
): void {
  db.insert(routineVersions)
    .values({
      id: newId(),
      routineId,
      version,
      snapshot: JSON.stringify(draft),
      summary: JSON.stringify(summary),
      createdAt: now,
      updatedAt: now,
    })
    .run();
}

/** Workouts of the routine that were finished, completely or not. */
function finishedWorkoutCount(db: Db, routineId: string): number {
  return (
    db
      .select({ total: count() })
      .from(workouts)
      .where(and(eq(workouts.routineId, routineId), ne(workouts.status, 'in_progress')))
      .get()?.total ?? 0
  );
}

function toListItem(db: Db, row: RoutineRow): RoutineListItem {
  const draft = readDraft(db, row);
  return {
    id: row.id,
    name: row.name,
    variationLabels: draftVariationLabels(draft),
    groups: routineGroups(draft),
    recurrenceText: describeRecurrence(draft.recurrence),
    recurrenceType: row.recurrenceType,
    archivedAt: row.archivedAt,
    workoutCount: finishedWorkoutCount(db, row.id),
  };
}

/** Active routines by default, or only the archived ones; by `sortOrder`, then creation. */
export function listRoutines(db: Db, opts?: { archived?: boolean }): RoutineListItem[] {
  const archivedFilter = opts?.archived
    ? isNotNull(routines.archivedAt)
    : isNull(routines.archivedAt);
  return db
    .select()
    .from(routines)
    .where(archivedFilter)
    .orderBy(asc(routines.sortOrder), asc(routines.createdAt))
    .all()
    .map((row) => toListItem(db, row));
}

export function getRoutineDraft(
  db: Db,
  id: string,
): { draft: RoutineDraft; version: number; used: boolean } | null {
  const row = db.select().from(routines).where(eq(routines.id, id)).get();
  if (!row) return null;
  return { draft: readDraft(db, row), version: row.currentVersion, used: isRoutineUsed(db, id) };
}

/**
 * Creates or edits a routine, all or nothing. Throws `ValidationError` with the first problem
 * of an invalid draft and a plain `Error` for an unknown `id`. A new version is created only
 * when the planned content changed (`changed`); a different start date alone is stored on the
 * current version.
 */
export function saveRoutine(
  db: Db,
  input: {
    id?: string;
    draft: RoutineDraft;
    /**
     * For each variation of the draft, the stored position it came from; null for a new one (a
     * duplicate). Absent: each variation stays where it is, and stored ones past the end are gone.
     */
    variationOrigins?: readonly (number | null)[];
  },
  now: number = Date.now(),
): { id: string; version: number; changed: boolean } {
  if (
    input.variationOrigins !== undefined &&
    input.variationOrigins.length !== input.draft.variations.length
  ) {
    throw new Error('variationOrigins must have one entry per variation');
  }
  const draft = fitToMeasures(normalizeDraft(input.draft), db);
  const [first] = validateRoutine(draft);
  if (first) throw new ValidationError(first.field, first.message);

  return db.transaction((tx) => {
    if (input.id === undefined) return createRoutine(tx, draft, now);

    const row = requireRoutine(tx, input.id);
    // The stored planned values of the other measure stay until now; they are not a change.
    const previous = fitToMeasures(readDraft(tx, row), tx);
    // A routine never trained, started later than it was: the absences it holds before the new
    // start would be days it was never planned for.
    if (draft.startDate > previous.startDate && !isRoutineUsed(tx, row.id)) {
      tx.delete(absences)
        .where(and(eq(absences.routineId, row.id), lt(absences.date, draft.startDate)))
        .run();
    }
    if (contentKey(previous) === contentKey(draft)) {
      if (previous.startDate !== draft.startDate) {
        tx.update(routines)
          .set({ startDate: draft.startDate, updatedAt: now })
          .where(eq(routines.id, row.id))
          .run();
      }
      return { id: row.id, version: row.currentVersion, changed: false };
    }

    const version = row.currentVersion + 1;
    const summary = summarizeChanges(previous, draft);
    // The places' own lists follow their variation to its new position; a removed one takes them along.
    const storedCount = previous.variations.length;
    const origins =
      input.variationOrigins ??
      draft.variations.map((_, index) => (index < storedCount ? index : null));
    const { moves, dropped } = variationMoves(origins, storedCount);
    for (const position of dropped) {
      deletePlaceLists(tx, placeListIds(tx, { routineId: row.id, variationPosition: position }));
    }
    movePlaceLists(tx, row.id, moves, now);
    deleteChildren(tx, row.id);
    insertChildren(tx, row.id, draft, now);
    tx.update(routines)
      .set({
        name: draft.name,
        restSeconds: draft.restSeconds,
        ...recurrenceColumns(draft.recurrence),
        startDate: draft.startDate,
        currentVersion: version,
        updatedAt: now,
      })
      .where(eq(routines.id, row.id))
      .run();
    insertVersion(
      tx,
      row.id,
      version,
      draft,
      summary.length === 0 ? [GENERIC_SUMMARY] : summary,
      now,
    );
    return { id: row.id, version, changed: true };
  });
}

function createRoutine(
  db: Db,
  draft: RoutineDraft,
  now: number,
): { id: string; version: number; changed: boolean } {
  const id = newId();
  const highest =
    db
      .select({ value: max(routines.sortOrder) })
      .from(routines)
      .get()?.value ?? 0;
  db.insert(routines)
    .values({
      id,
      name: draft.name,
      restSeconds: draft.restSeconds,
      ...recurrenceColumns(draft.recurrence),
      startDate: draft.startDate,
      sortOrder: highest + 1,
      currentVersion: 1,
      createdAt: now,
      updatedAt: now,
    })
    .run();
  insertChildren(db, id, draft, now);
  insertVersion(db, id, 1, draft, summarizeChanges(null, draft), now);
  return { id, version: 1, changed: true };
}

/** Versions of a routine, newest first. */
export function listRoutineVersions(db: Db, id: string): RoutineVersionItem[] {
  const current = db
    .select({ currentVersion: routines.currentVersion })
    .from(routines)
    .where(eq(routines.id, id))
    .get()?.currentVersion;
  return db
    .select({
      version: routineVersions.version,
      createdAt: routineVersions.createdAt,
      summary: routineVersions.summary,
    })
    .from(routineVersions)
    .where(eq(routineVersions.routineId, id))
    .orderBy(desc(routineVersions.version))
    .all()
    .map((row) => ({
      version: row.version,
      createdAt: row.createdAt,
      summary: JSON.parse(row.summary) as string[],
      isCurrent: row.version === current,
    }));
}

/** The routine exactly as it was saved in that version. */
export function getRoutineVersion(db: Db, id: string, version: number): RoutineDraft | null {
  const row = db
    .select({ snapshot: routineVersions.snapshot })
    .from(routineVersions)
    .where(and(eq(routineVersions.routineId, id), eq(routineVersions.version, version)))
    .get();
  return row ? (JSON.parse(row.snapshot) as RoutineDraft) : null;
}

/** Creates an active copy named "<name> (cópia)" at version 1, and gives back its id and name. */
export function duplicateRoutine(db: Db, id: string): { id: string; name: string } {
  const row = requireRoutine(db, id);
  const draft = readDraft(db, row);
  const name = cleanName(`${draft.name} (cópia)`);
  const { id: copyId } = saveRoutine(db, { draft: { ...draft, name } });
  return { id: copyId, name };
}

function setArchivedAt(db: Db, id: string, archivedAt: number | null): void {
  requireRoutine(db, id);
  db.update(routines).set({ archivedAt, updatedAt: Date.now() }).where(eq(routines.id, id)).run();
}

export function archiveRoutine(db: Db, id: string): void {
  setArchivedAt(db, id, Date.now());
}

export function unarchiveRoutine(db: Db, id: string): void {
  setArchivedAt(db, id, null);
}

/**
 * True once any workout, in any status, refers to the routine. Absences do not count: they are
 * deleted with the routine, or with the days before a later start date.
 */
export function isRoutineUsed(db: Db, id: string): boolean {
  return (
    db
      .select({ id: workouts.id })
      .from(workouts)
      .where(eq(workouts.routineId, id))
      .limit(1)
      .get() !== undefined
  );
}

/** Deletes a never-used routine and every row that belongs to it, absences included, children first. */
export function deleteRoutine(db: Db, id: string): void {
  db.transaction((tx) => {
    requireRoutine(tx, id);
    if (isRoutineUsed(tx, id)) {
      throw new ValidationError(
        'routine',
        'Esta ficha já foi usada em treinos e só pode ser arquivada.',
      );
    }
    tx.delete(absences).where(eq(absences.routineId, id)).run();
    deletePlaceLists(tx, placeListIds(tx, { routineId: id }));
    deleteChildren(tx, id);
    tx.delete(routineVersions).where(eq(routineVersions.routineId, id)).run();
    tx.delete(routines).where(eq(routines.id, id)).run();
  });
}

/** Active routines that contain the exercise, with the variations that do, in list order. */
export function listRoutinesUsingExercise(
  db: Db,
  exerciseId: string,
): { routineName: string; variationCount: number; variationLabels: string[] }[] {
  const rows = db
    .select({
      routineId: routines.id,
      routineName: routines.name,
      variationPosition: routineVariations.position,
      variationName: routineVariations.name,
    })
    .from(routineExercises)
    .innerJoin(routineVariations, eq(routineExercises.variationId, routineVariations.id))
    .innerJoin(routines, eq(routineVariations.routineId, routines.id))
    .where(and(eq(routineExercises.exerciseId, exerciseId), isNull(routines.archivedAt)))
    .orderBy(asc(routines.sortOrder), asc(routines.createdAt), asc(routineVariations.position))
    .all();
  if (rows.length === 0) return [];

  const totals = new Map(
    db
      .select({ routineId: routineVariations.routineId, total: count() })
      .from(routineVariations)
      .where(
        inArray(
          routineVariations.routineId,
          rows.map((row) => row.routineId),
        ),
      )
      .groupBy(routineVariations.routineId)
      .all()
      .map((row) => [row.routineId, row.total]),
  );

  const result = new Map<
    string,
    { routineName: string; variationCount: number; variationLabels: string[] }
  >();
  for (const row of rows) {
    const variationCount = totals.get(row.routineId) ?? 1;
    const entry = result.get(row.routineId) ?? {
      routineName: row.routineName,
      variationCount,
      variationLabels: [],
    };
    const label = variationLabel(
      row.routineName,
      row.variationPosition,
      variationCount,
      row.variationName,
    );
    // The same exercise may appear twice in one variation; list the variation once.
    if (!entry.variationLabels.includes(label)) entry.variationLabels.push(label);
    result.set(row.routineId, entry);
  }
  return [...result.values()];
}
