import { alias } from 'drizzle-orm/sqlite-core';
import { and, asc, count, desc, eq, gt, gte, inArray, isNotNull, lt, ne, sql } from 'drizzle-orm';

import { todayIsoDate } from '@/domain/dates';
import { MAX_LOAD_GRAMS, type LoadType } from '@/domain/loadType';
import { MAX_SET_SECONDS, MIN_SET_SECONDS, type Measure } from '@/domain/measure';
import { variationLabel } from '@/domain/routines/recurrence';
import type { ExerciseGroup } from '@/domain/routines/groups';
import type { SetDraft } from '@/domain/routines/types';
import { parseTechnique, serializeTechnique } from '@/domain/techniques/codec';
import { fitSetTechnique, groupColumns, readGroup } from '@/domain/techniques/rows';
import { plannedSummary } from '@/domain/techniques/summary';
import type { Technique } from '@/domain/techniques/types';
import { estimateWorkoutSeconds } from '@/domain/workouts/estimate';
import { isPastEntry } from '@/domain/workouts/pastEntry';
import { markSetDone, startTiming } from '@/domain/workouts/timing';
import type {
  SetKind,
  Timing,
  Workout,
  WorkoutExercise,
  WorkoutSet,
  WorkoutStatus,
} from '@/domain/workouts/types';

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
import { assertPlaceExists, placeNames } from './places';
import { normalizeWorkoutGroups } from './workoutParts';
import { getSettings, pauseDefaults } from './settings';

export type StartExercise = {
  exerciseId: string;
  originalExerciseId: string | null;
  sets: SetDraft[];
  /** Its group of exercises, from the routine or joined in Conferir o treino. */
  group?: ExerciseGroup | null;
};

/** A routine technique as a workout starts it: every part, extra amount and set pending. */
function pendingTechnique(technique: Technique | null | undefined): Technique | null {
  if (!technique) return null;
  return {
    ...technique,
    parts: technique.parts && {
      ...technique.parts,
      items: technique.parts.items.map((part) => ({
        ...part,
        loadGrams: null,
        reps: null,
        completedAt: null,
      })),
    },
    extras: technique.extras.map((extra) => ({ ...extra, amount: null })),
  };
}

export type StartWorkoutInput = {
  routineId: string;
  variationIndex: number;
  exercises: StartExercise[];
  /** Where the workout is done. Absent or null: "sem local". */
  placeId?: string | null;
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
 * The variation that was due on the `yyyy-mm-dd` day: the one after the routine's last workout
 * (any status, by start time) dated before it, wrapping to the first; 0 when there is none. The
 * rule the planning follows, for a workout launched afterwards for a past day.
 */
export function variationDueOn(
  db: Db,
  routineId: string,
  variationCount: number,
  date: string,
): number {
  const last = db
    .select({ variationIndex: workouts.variationIndex })
    .from(workouts)
    .where(and(eq(workouts.routineId, routineId), lt(workouts.date, date)))
    .orderBy(desc(workouts.startedAt))
    .limit(1)
    .get();
  if (!last || variationCount <= 0) return 0;
  return (last.variationIndex + 1) % variationCount;
}

/** Whether any workout, in any status, sits on the `yyyy-mm-dd` day. The app keeps one per day. */
export function hasWorkoutOn(db: Db, date: string): boolean {
  return (
    db.select({ id: workouts.id }).from(workouts).where(eq(workouts.date, date)).limit(1).get() !==
    undefined
  );
}

/**
 * Starts a workout from a routine variation, all or nothing: copies the routine data into the
 * workout so later edits to the routine do not change it. Throws `ValidationError` for an
 * empty exercise list, a workout already in progress, a workout already on that day or a
 * missing or archived routine.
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
    const date = todayIsoDate(new Date(now));
    if (hasWorkoutOn(tx, date)) {
      throw new ValidationError('workout', 'Você já fez um treino hoje.');
    }
    const id = insertWorkoutCopy(tx, input, {
      now,
      date,
      status: 'in_progress',
      timesKnown: true,
      timing: startTiming(now),
    });
    return { id };
  });
}

/** How `insertWorkoutCopy` writes the workout row; `now` stamps every created row. */
export type WorkoutCopyOptions = {
  now: number;
  date: string;
  status: WorkoutStatus;
  timesKnown: boolean;
  timing: Timing;
};

/**
 * Writes a workout, its exercises and its sets, copying the routine data so later edits to the
 * routine do not change it. Every set starts pending. Meant to run inside a transaction, after
 * the caller's own checks; throws `ValidationError` for a missing or archived routine and for a
 * place that does not exist. Gives the new workout's id.
 */
export function insertWorkoutCopy(
  tx: Db,
  input: StartWorkoutInput,
  options: WorkoutCopyOptions,
): string {
  const { now, date, status, timesKnown, timing } = options;
  const routine = tx.select().from(routines).where(eq(routines.id, input.routineId)).get();
  if (!routine || routine.archivedAt !== null) {
    throw new ValidationError('routine', 'Esta ficha não está disponível.');
  }
  assertPlaceExists(tx, input.placeId ?? null);
  const variationCount =
    tx
      .select({ total: count() })
      .from(routineVariations)
      .where(eq(routineVariations.routineId, routine.id))
      .get()?.total ?? 0;
  const variationName =
    tx
      .select({ name: routineVariations.name })
      .from(routineVariations)
      .where(
        and(
          eq(routineVariations.routineId, routine.id),
          eq(routineVariations.position, input.variationIndex),
        ),
      )
      .get()?.name ?? null;
  const settings = getSettings(tx);
  const exerciseIds = input.exercises.map((item) => item.exerciseId);
  const measures = exerciseMeasures(tx, exerciseIds);
  const loadTypes = exerciseLoadTypes(tx, exerciseIds);

  const restSeconds = routine.restSeconds ?? settings.defaultRestSeconds;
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
      variationLabel: variationLabel(
        routine.name,
        input.variationIndex,
        variationCount,
        variationName,
      ),
      variationCount,
      restSeconds,
      estimatedSeconds: estimateWorkoutSeconds(input.exercises, {
        secondsPerSet: settings.secondsPerSet,
        restSeconds,
        pauses: pauseDefaults(settings),
      }),
      status,
      date,
      currentPosition: 0,
      timesKnown,
      placeId: input.placeId ?? null,
      ...timing,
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
        ...groupColumns(item.group),
        createdAt: now,
        updatedAt: now,
      })
      .run();
    const measure = measures.get(item.exerciseId) ?? 'reps';
    const loadType = loadTypes.get(item.exerciseId) ?? 'total';
    item.sets.forEach((rawSet, setPosition) => {
      const fitted = fitSetTechnique(rawSet, measure);
      const technique = pendingTechnique(fitted.technique);
      const summary = plannedSummary(technique);
      const set = summary
        ? { ...fitted, loadGrams: summary.loadGrams, reps: summary.reps }
        : fitted;
      tx.insert(workoutSets)
        .values({
          id: newId(),
          workoutExerciseId,
          kind: set.kind,
          measure,
          loadType,
          position: setPosition,
          planned: true,
          // copied as it is: a number that means the load type the exercise has when it is read
          plannedLoadGrams: set.loadGrams,
          plannedReps: measure === 'time' ? null : set.reps,
          plannedSeconds: measure === 'time' ? (set.seconds ?? null) : null,
          technique: serializeTechnique(technique),
          createdAt: now,
          updatedAt: now,
        })
        .run();
    });
  });
  return id;
}

/** The measure each of these exercises has in the register now, by exercise id. */
function exerciseMeasures(tx: Db, exerciseIds: string[]): Map<string, Measure> {
  if (exerciseIds.length === 0) return new Map();
  const rows = tx
    .select({ id: exercises.id, measure: exercises.measure })
    .from(exercises)
    .where(inArray(exercises.id, [...new Set(exerciseIds)]))
    .all();
  return new Map(rows.map((row) => [row.id, row.measure]));
}

/** The load type each of these exercises has in the register now, by exercise id. */
function exerciseLoadTypes(tx: Db, exerciseIds: string[]): Map<string, LoadType> {
  if (exerciseIds.length === 0) return new Map();
  const rows = tx
    .select({ id: exercises.id, loadType: exercises.loadType })
    .from(exercises)
    .where(inArray(exercises.id, [...new Set(exerciseIds)]))
    .all();
  return new Map(rows.map((row) => [row.id, row.loadType]));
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
      defaultMeasure: exercises.measure,
      defaultLoadType: exercises.loadType,
      skipped: workoutExercises.skipped,
      groupKey: workoutExercises.groupKey,
      groupKind: workoutExercises.groupKind,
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
    timesKnown: row.timesKnown,
    placeId: row.placeId,
    placeName: placeNames(db, [row.placeId]).get(row.placeId ?? '') ?? null,
    pastEntry: isPastEntry(row),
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
      defaultMeasure: item.defaultMeasure,
      defaultLoadType: item.defaultLoadType,
      skipped: item.skipped,
      group: readGroup(item.groupKey, item.groupKind),
      sets: setRows
        .filter((set) => set.workoutExerciseId === item.id)
        .map((set): WorkoutSet => ({
          id: set.id,
          kind: set.kind,
          measure: set.measure,
          planned: set.planned,
          plannedLoadGrams: set.plannedLoadGrams,
          plannedReps: set.plannedReps,
          plannedSeconds: set.plannedSeconds,
          loadGrams: set.loadGrams,
          reps: set.reps,
          seconds: set.seconds,
          completedAt: set.completedAt,
          loadType: set.loadType,
          technique: parseTechnique(set.technique),
        })),
    })),
  };
}

/**
 * What a done set records: repetitions (`measure` left out or 'reps') or seconds. A stored set
 * has one of the two, never both.
 */
export type SetValues = (
  | { kind: SetKind; measure?: 'reps'; loadGrams: number; reps: number }
  | { kind: SetKind; measure: 'time'; loadGrams: number; seconds: number }
) & {
  /** How the load was recorded. Absent: the exercise's type now when a set is done or added; the set's own when it is corrected. */
  loadType?: LoadType;
};

const MAX_REPS = 999;

function assertValidValues(values: SetValues): void {
  const { loadGrams } = values;
  const validLoad = Number.isInteger(loadGrams) && loadGrams >= 0 && loadGrams <= MAX_LOAD_GRAMS;
  if (values.measure === 'time') {
    const { seconds } = values;
    if (
      !validLoad ||
      !Number.isInteger(seconds) ||
      seconds < MIN_SET_SECONDS ||
      seconds > MAX_SET_SECONDS
    ) {
      throw new ValidationError('values', 'Carga ou tempo inválidos.');
    }
    return;
  }
  const { reps } = values;
  if (!validLoad || !Number.isInteger(reps) || reps < 1 || reps > MAX_REPS) {
    throw new ValidationError('values', 'Carga ou repetições inválidas.');
  }
}

/**
 * The columns of a done set: its measure and number, with the other number cleared, and how the
 * load was written. The load is stored as it came, never converted; the planned load is not here.
 */
function recordedColumns(values: SetValues, loadType: LoadType) {
  if (values.measure === 'time') {
    return {
      kind: values.kind,
      measure: 'time' as const,
      loadType,
      loadGrams: values.loadGrams,
      reps: null,
      seconds: values.seconds,
    };
  }
  return {
    kind: values.kind,
    measure: 'reps' as const,
    loadType,
    loadGrams: values.loadGrams,
    reps: values.reps,
    seconds: null,
  };
}

type WorkoutRow = typeof workouts.$inferSelect;

export function getWorkoutRow(tx: Db, workoutId: string): WorkoutRow {
  const row = tx.select().from(workouts).where(eq(workouts.id, workoutId)).get();
  if (!row) throw new Error(`Workout not found: ${workoutId}`);
  return row;
}

export function getExerciseRow(tx: Db, workoutExerciseId: string) {
  const row = tx
    .select()
    .from(workoutExercises)
    .where(eq(workoutExercises.id, workoutExerciseId))
    .get();
  if (!row) throw new Error(`Workout exercise not found: ${workoutExerciseId}`);
  return row;
}

export function getSetRow(tx: Db, setId: string) {
  const row = tx.select().from(workoutSets).where(eq(workoutSets.id, setId)).get();
  if (!row) throw new Error(`Workout set not found: ${setId}`);
  return row;
}

/**
 * When a set recorded now is stamped, and the clock change that goes with it. A running
 * workout stamps `now` and moves the clock to the set; an ended one (a later correction)
 * stamps the end and leaves the clock alone; a paused one refuses.
 */
export function stampSetDone(
  workout: WorkoutRow,
  now: number,
): { completedAt: number; clock: Pick<Timing, 'lastSetAt' | 'elapsedAtLastSetMs'> | null } {
  if (workout.status !== 'in_progress') {
    return { completedAt: workout.endedAt ?? now, clock: null };
  }
  if (workout.pausedAt !== null) throw new ValidationError('workout', 'O treino está pausado.');
  const { lastSetAt, elapsedAtLastSetMs } = markSetDone(workout, now);
  return { completedAt: now, clock: { lastSetAt, elapsedAtLastSetMs } };
}

export function saveClock(
  tx: Db,
  workoutId: string,
  clock: Pick<Timing, 'lastSetAt' | 'elapsedAtLastSetMs'> | null,
  now: number,
): void {
  if (!clock) return;
  tx.update(workouts)
    .set({ ...clock, updatedAt: now })
    .where(eq(workouts.id, workoutId))
    .run();
}

/**
 * Records a pending set as done with these values. A running workout stamps the set now and
 * moves its clock to it; an ended one stamps the set with its end and keeps the clock; a
 * paused one refuses. A set that is already done is left alone (double tap).
 */
export function completeSet(
  db: Db,
  setId: string,
  values: SetValues,
  now: number = Date.now(),
): void {
  assertValidValues(values);
  db.transaction((tx) => {
    const set = getSetRow(tx, setId);
    if (set.completedAt !== null) return;
    if (parseTechnique(set.technique)?.parts) {
      throw new Error(`A set with parts is done part by part (completePart): ${setId}`);
    }
    const exercise = getExerciseRow(tx, set.workoutExerciseId);
    const workout = getWorkoutRow(tx, exercise.workoutId);
    const { completedAt, clock } = stampSetDone(workout, now);
    const loadType = values.loadType ?? exerciseLoadType(tx, exercise.exerciseId);
    tx.update(workoutSets)
      .set({ ...recordedColumns(values, loadType), completedAt, updatedAt: now })
      .where(eq(workoutSets.id, setId))
      .run();
    saveClock(tx, workout.id, clock, now);
  });
}

/**
 * Adds an extra set, already done, at `index` of the exercise (0 to the current set count),
 * pushing the later sets down. Follows the clock rules of `completeSet`.
 */
export function addCompletedSet(
  db: Db,
  workoutExerciseId: string,
  input: SetValues & { index: number },
  now: number = Date.now(),
): { id: string } {
  assertValidValues(input);
  return db.transaction((tx) => {
    const exercise = getExerciseRow(tx, workoutExerciseId);
    const workout = getWorkoutRow(tx, exercise.workoutId);
    const total =
      tx
        .select({ total: count() })
        .from(workoutSets)
        .where(eq(workoutSets.workoutExerciseId, workoutExerciseId))
        .get()?.total ?? 0;
    if (!Number.isInteger(input.index) || input.index < 0 || input.index > total) {
      throw new Error(`Set index out of range: ${input.index}`);
    }
    const { completedAt, clock } = stampSetDone(workout, now);
    tx.update(workoutSets)
      .set({ position: sql`${workoutSets.position} + 1`, updatedAt: now })
      .where(
        and(
          eq(workoutSets.workoutExerciseId, workoutExerciseId),
          gte(workoutSets.position, input.index),
        ),
      )
      .run();
    const id = newId();
    const loadType = input.loadType ?? exerciseLoadType(tx, exercise.exerciseId);
    tx.insert(workoutSets)
      .values({
        id,
        workoutExerciseId,
        ...recordedColumns(input, loadType),
        position: input.index,
        planned: false,
        completedAt,
        createdAt: now,
        updatedAt: now,
      })
      .run();
    saveClock(tx, workout.id, clock, now);
    return { id };
  });
}

/**
 * Changes the kind, load, measure (repetitions or seconds) and load type of a done set; when it
 * was done and the clock stay as they were. The load is never converted, and the exercise's own
 * type is not touched.
 */
export function correctSet(db: Db, setId: string, values: SetValues): void {
  assertValidValues(values);
  db.transaction((tx) => {
    const set = getSetRow(tx, setId);
    if (set.completedAt === null) {
      throw new ValidationError('set', 'Só é possível corrigir uma série feita.');
    }
    tx.update(workoutSets)
      .set({ ...recordedColumns(values, values.loadType ?? set.loadType), updatedAt: Date.now() })
      .where(eq(workoutSets.id, setId))
      .run();
  });
}

/**
 * Deletes a set, done or pending, and closes the gap in the positions. Never the last set of the
 * exercise. The workout clock, its status and its times are not changed.
 */
export function removeSet(db: Db, setId: string): void {
  db.transaction((tx) => {
    const set = getSetRow(tx, setId);
    const total =
      tx
        .select({ total: count() })
        .from(workoutSets)
        .where(eq(workoutSets.workoutExerciseId, set.workoutExerciseId))
        .get()?.total ?? 0;
    if (total <= 1) {
      throw new ValidationError('set', 'O exercício precisa de pelo menos uma série.');
    }
    tx.delete(workoutSets).where(eq(workoutSets.id, setId)).run();
    tx.update(workoutSets)
      .set({ position: sql`${workoutSets.position} - 1`, updatedAt: Date.now() })
      .where(
        and(
          eq(workoutSets.workoutExerciseId, set.workoutExerciseId),
          gt(workoutSets.position, set.position),
        ),
      )
      .run();
  });
}

export function setExerciseSkipped(db: Db, workoutExerciseId: string, skipped: boolean): void {
  db.transaction((tx) => {
    getExerciseRow(tx, workoutExerciseId);
    tx.update(workoutExercises)
      .set({ skipped, updatedAt: Date.now() })
      .where(eq(workoutExercises.id, workoutExerciseId))
      .run();
  });
}

/**
 * Swaps the exercise for another, keeping the set kinds but clearing the planned values (they
 * belonged to the old exercise) and giving the sets the measure and load type of the new exercise. The first original is kept across later swaps. Refused once
 * the exercise has a done set.
 */
export function replaceWorkoutExercise(
  db: Db,
  workoutExerciseId: string,
  exerciseId: string,
): void {
  db.transaction((tx) => swapExercise(tx, workoutExerciseId, exerciseId));
}

function hasDoneSet(tx: Db, workoutExerciseId: string): boolean {
  const done =
    tx
      .select({ total: count() })
      .from(workoutSets)
      .where(
        and(
          eq(workoutSets.workoutExerciseId, workoutExerciseId),
          isNotNull(workoutSets.completedAt),
        ),
      )
      .get()?.total ?? 0;
  return done > 0;
}

/** What the user is told when an exercise with a done set is swapped. */
export const SWAP_REFUSED_MESSAGE = 'Este exercício já tem séries feitas e não pode ser trocado.';

/** The body of `replaceWorkoutExercise`, to run inside a transaction. */
function swapExercise(tx: Db, workoutExerciseId: string, exerciseId: string): void {
  const current = getExerciseRow(tx, workoutExerciseId);
  if (hasDoneSet(tx, workoutExerciseId)) {
    throw new ValidationError('exercise', SWAP_REFUSED_MESSAGE);
  }
  const now = Date.now();
  tx.update(workoutExercises)
    .set({
      exerciseId,
      originalExerciseId: current.originalExerciseId ?? current.exerciseId,
      updatedAt: now,
    })
    .where(eq(workoutExercises.id, workoutExerciseId))
    .run();
  const measure = exerciseMeasure(tx, exerciseId);
  tx.update(workoutSets)
    .set({
      measure,
      loadType: exerciseLoadType(tx, exerciseId),
      plannedLoadGrams: null,
      plannedReps: null,
      plannedSeconds: null,
      updatedAt: now,
    })
    .where(eq(workoutSets.workoutExerciseId, workoutExerciseId))
    .run();
  // The technique stays with the set (by repetitions only); its planned numbers belonged to the
  // old exercise, like the set's own.
  const withTechnique = tx
    .select({ id: workoutSets.id, technique: workoutSets.technique })
    .from(workoutSets)
    .where(
      and(eq(workoutSets.workoutExerciseId, workoutExerciseId), isNotNull(workoutSets.technique)),
    )
    .all();
  for (const row of withTechnique) {
    const technique = measure === 'time' ? null : withoutPlan(parseTechnique(row.technique));
    tx.update(workoutSets)
      .set({ technique: serializeTechnique(technique), updatedAt: now })
      .where(eq(workoutSets.id, row.id))
      .run();
  }
}

function withoutPlan(technique: Technique | null): Technique | null {
  if (!technique) return null;
  return {
    ...technique,
    parts: technique.parts && {
      ...technique.parts,
      items: technique.parts.items.map((part) => ({
        ...part,
        plannedLoadGrams: null,
        plannedReps: null,
      })),
    },
    extras: technique.extras.map((extra) => ({ ...extra, plannedAmount: null })),
  };
}

/** The measure of one exercise in the register now. */
function exerciseMeasure(tx: Db, exerciseId: string): Measure {
  const measure = exerciseMeasures(tx, [exerciseId]).get(exerciseId);
  if (!measure) throw new Error(`Exercise not found: ${exerciseId}`);
  return measure;
}

/** The load type of one exercise in the register now. */
export function exerciseLoadType(tx: Db, exerciseId: string): LoadType {
  const loadType = exerciseLoadTypes(tx, [exerciseId]).get(exerciseId);
  if (!loadType) throw new Error(`Exercise not found: ${exerciseId}`);
  return loadType;
}

/** Appends exercises at the end, in the given order, each with two pending work sets. */
export function addWorkoutExercises(db: Db, workoutId: string, exerciseIds: string[]): void {
  db.transaction((tx) => {
    getWorkoutRow(tx, workoutId);
    const existing =
      tx
        .select({ total: count() })
        .from(workoutExercises)
        .where(eq(workoutExercises.workoutId, workoutId))
        .get()?.total ?? 0;
    exerciseIds.forEach((exerciseId, offset) => {
      insertAddedExercise(tx, workoutId, exerciseId, existing + offset);
    });
  });
}

/** The body of `addWorkoutExercises` for one exercise, to run inside a transaction. */
function insertAddedExercise(
  tx: Db,
  workoutId: string,
  exerciseId: string,
  position: number,
): string {
  const now = Date.now();
  const measure = exerciseMeasure(tx, exerciseId);
  const loadType = exerciseLoadType(tx, exerciseId);
  const workoutExerciseId = newId();
  tx.insert(workoutExercises)
    .values({
      id: workoutExerciseId,
      workoutId,
      exerciseId,
      position,
      createdAt: now,
      updatedAt: now,
    })
    .run();
  for (const setPosition of [0, 1]) {
    tx.insert(workoutSets)
      .values({
        id: newId(),
        workoutExerciseId,
        kind: 'work',
        measure,
        loadType,
        position: setPosition,
        planned: false,
        createdAt: now,
        updatedAt: now,
      })
      .run();
  }
  return workoutExerciseId;
}

/** One exercise of the workout as it should end up, in the final order. */
export type WorkoutEditRow = {
  /** Null: added now. */
  workoutExerciseId: string | null;
  /** Different from the stored one: swapped. */
  exerciseId: string;
  /** Its group today (mockup 245); absent: the stored group stays. */
  group?: ExerciseGroup | null;
};

/**
 * Saves the edits made to a workout in progress at once: the exercises that are not in `rows`
 * are removed, the ones whose `exerciseId` changed are swapped, the ones without a
 * `workoutExerciseId` are added, and the positions become 0, 1, 2... in the order of `rows`.
 * Done sets stay with their exercise; an exercise with a done set cannot be removed or swapped.
 * `currentPosition` follows the exercise in progress, or, when it was removed, the next one
 * that stays in the old order (the previous one when none is left after it). The exercise in
 * progress is `inProgressWorkoutExerciseId` (the one the screen shows, which is not the stored
 * current one when that was skipped); without it, the one at index `currentPosition` of the
 * list, as the app reads it. All or nothing.
 */
export function applyWorkoutEdits(
  db: Db,
  workoutId: string,
  rows: WorkoutEditRow[],
  inProgressWorkoutExerciseId?: string | null,
): void {
  db.transaction((tx) => {
    const workout = getWorkoutRow(tx, workoutId);
    if (workout.status !== 'in_progress') {
      throw new ValidationError('workout', 'Este treino já foi encerrado.');
    }
    if (rows.length === 0) {
      throw new ValidationError('exercises', 'O treino precisa de pelo menos um exercício.');
    }

    const stored = tx
      .select()
      .from(workoutExercises)
      .where(eq(workoutExercises.workoutId, workoutId))
      .orderBy(asc(workoutExercises.position))
      .all();
    const storedById = new Map(stored.map((item) => [item.id, item]));
    const kept = new Set<string>();
    for (const row of rows) {
      if (row.workoutExerciseId === null) continue;
      if (!storedById.has(row.workoutExerciseId)) {
        throw new Error(
          `Workout exercise is not in workout ${workoutId}: ${row.workoutExerciseId}`,
        );
      }
      if (kept.has(row.workoutExerciseId)) {
        throw new Error(`Workout exercise listed twice: ${row.workoutExerciseId}`);
      }
      kept.add(row.workoutExerciseId);
    }

    for (const item of stored) {
      if (kept.has(item.id)) continue;
      if (hasDoneSet(tx, item.id)) {
        throw new ValidationError(
          'exercise',
          'Este exercício já tem séries feitas e não pode ser tirado.',
        );
      }
      tx.delete(workoutSets).where(eq(workoutSets.workoutExerciseId, item.id)).run();
      tx.delete(workoutExercises).where(eq(workoutExercises.id, item.id)).run();
    }

    const now = Date.now();
    rows.forEach((row, position) => {
      if (row.workoutExerciseId === null) {
        const added = insertAddedExercise(tx, workoutId, row.exerciseId, position);
        if (row.group)
          tx.update(workoutExercises)
            .set(groupColumns(row.group))
            .where(eq(workoutExercises.id, added))
            .run();
        return;
      }
      const item = storedById.get(row.workoutExerciseId);
      if (item && item.exerciseId !== row.exerciseId) {
        swapExercise(tx, row.workoutExerciseId, row.exerciseId);
      }
      tx.update(workoutExercises)
        .set({
          position,
          updatedAt: now,
          ...(row.group === undefined ? {} : groupColumns(row.group)),
        })
        .where(eq(workoutExercises.id, row.workoutExerciseId))
        .run();
    });

    const newPosition = (id: string) => rows.findIndex((row) => row.workoutExerciseId === id);
    const givenIndex =
      inProgressWorkoutExerciseId == null
        ? -1
        : stored.findIndex((item) => item.id === inProgressWorkoutExerciseId);
    const currentIndex =
      givenIndex >= 0
        ? givenIndex
        : workout.currentPosition >= 0 && workout.currentPosition < stored.length
          ? workout.currentPosition
          : -1;
    let currentPosition = 0;
    if (currentIndex >= 0) {
      const following = stored.slice(currentIndex).find((item) => kept.has(item.id));
      const preceding = stored
        .slice(0, currentIndex)
        .reverse()
        .find((item) => kept.has(item.id));
      const target = following ?? preceding;
      if (target) currentPosition = newPosition(target.id);
    }
    tx.update(workouts)
      .set({ currentPosition, updatedAt: now })
      .where(eq(workouts.id, workoutId))
      .run();
    normalizeWorkoutGroups(tx, workoutId, now);
  });
}

/** Remembers which exercise the user is on. */
export function setCurrentPosition(db: Db, workoutId: string, position: number): void {
  db.transaction((tx) => {
    getWorkoutRow(tx, workoutId);
    tx.update(workouts)
      .set({ currentPosition: position, updatedAt: Date.now() })
      .where(eq(workouts.id, workoutId))
      .run();
  });
}
