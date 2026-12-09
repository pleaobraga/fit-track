import { and, asc, eq, inArray, isNull } from 'drizzle-orm';

import { MAX_LOAD_GRAMS, type LoadType } from '@/domain/loadType';
import { parseTechnique, serializeTechnique } from '@/domain/techniques/codec';
import { completePartAt, dropPendingParts, setPartValues } from '@/domain/techniques/ops';
import { doneSummary, plannedSummary } from '@/domain/techniques/summary';
import type { Technique } from '@/domain/techniques/types';

import { workoutExercises, workoutSets } from '../schema';
import { ValidationError, type Db } from '../types';
import {
  exerciseLoadType,
  getExerciseRow,
  getSetRow,
  getWorkoutRow,
  saveClock,
  stampSetDone,
} from './workouts';

/** What a done part records. */
export type PartValues = { loadGrams: number; reps: number; loadType?: LoadType };

const MAX_REPS = 999;

function assertValidPart(values: PartValues): void {
  const { loadGrams, reps } = values;
  const validLoad = Number.isInteger(loadGrams) && loadGrams >= 0 && loadGrams <= MAX_LOAD_GRAMS;
  // A part may end with no repetition (the last drop that did not come); a set may not.
  if (!validLoad || !Number.isInteger(reps) || reps < 0 || reps > MAX_REPS) {
    throw new ValidationError('values', 'Carga ou repetições inválidas.');
  }
}

type SetRow = typeof workoutSets.$inferSelect;

function partsOf(set: SetRow): Technique & { parts: NonNullable<Technique['parts']> } {
  const technique = parseTechnique(set.technique);
  if (!technique?.parts) throw new Error(`Workout set has no parts: ${set.id}`);
  return technique as Technique & { parts: NonNullable<Technique['parts']> };
}

/**
 * The columns of a set row for this technique: the technique itself and, when it has parts, their
 * summary as the row's planned and done numbers. `completedAt` is left to the caller.
 */
function techniqueColumns(technique: Technique | null) {
  const planned = plannedSummary(technique);
  const done = doneSummary(technique);
  return {
    technique: serializeTechnique(technique),
    ...(planned ? { plannedLoadGrams: planned.loadGrams, plannedReps: planned.reps } : {}),
    ...(done ? { loadGrams: done.loadGrams, reps: done.reps } : {}),
  };
}

/** When the last done part was stamped; null with none done. */
function lastPartAt(technique: Technique | null): number | null {
  const stamps = (technique?.parts?.items ?? [])
    .map((part) => part.completedAt)
    .filter((at): at is number => at !== null);
  return stamps.length === 0 ? null : Math.max(...stamps);
}

/**
 * Records a part of a set as done. A running workout stamps it now; an ended one with its end; a
 * paused one refuses. The set itself is done, and the workout clock moves to it, only with its last
 * part. A part already done is left alone (double tap).
 */
export function completePart(
  db: Db,
  setId: string,
  partIndex: number,
  values: PartValues,
  now: number = Date.now(),
): void {
  assertValidPart(values);
  db.transaction((tx) => {
    const set = getSetRow(tx, setId);
    const technique = partsOf(set);
    const part = technique.parts.items[partIndex];
    if (!part) throw new Error(`Part index out of range: ${partIndex}`);
    if (part.completedAt !== null || set.completedAt !== null) return;
    const exercise = getExerciseRow(tx, set.workoutExerciseId);
    const workout = getWorkoutRow(tx, exercise.workoutId);
    const { completedAt, clock } = stampSetDone(workout, now);
    const next = completePartAt(technique, partIndex, values, completedAt);
    const allDone = doneSummary(next)?.allDone ?? false;
    const loadType =
      values.loadType ?? (lastPartAt(technique) === null ? null : set.loadType) ?? null;
    tx.update(workoutSets)
      .set({
        ...techniqueColumns(next),
        loadType: loadType ?? exerciseLoadType(tx, exercise.exerciseId),
        completedAt: allDone ? completedAt : null,
        updatedAt: now,
      })
      .where(eq(workoutSets.id, setId))
      .run();
    if (allDone) saveClock(tx, workout.id, clock, now);
  });
}

/** Changes the numbers of a done part; when it and the set were done stays. */
export function correctPart(
  db: Db,
  setId: string,
  partIndex: number,
  values: PartValues,
  now: number = Date.now(),
): void {
  assertValidPart(values);
  db.transaction((tx) => {
    const set = getSetRow(tx, setId);
    const technique = partsOf(set);
    const part = technique.parts.items[partIndex];
    if (!part || part.completedAt === null) {
      throw new ValidationError('set', 'Só é possível corrigir uma parte feita.');
    }
    const next = setPartValues(technique, partIndex, {
      loadGrams: values.loadGrams,
      reps: values.reps,
    });
    tx.update(workoutSets)
      .set({
        ...techniqueColumns(next),
        ...(values.loadType ? { loadType: values.loadType } : {}),
        updatedAt: now,
      })
      .where(eq(workoutSets.id, setId))
      .run();
  });
}

/**
 * Today's technique of a set (the technique sheet, the strip's "+", an extra's number). Turning
 * parts on makes the set's own numbers the first part, done when the set was; turning them off
 * gives the first part's numbers back to the set. A set whose parts are all done is done; one with
 * a part still to do is not (in an ended workout the parts not done are dropped instead).
 */
export function setSetTechnique(
  db: Db,
  setId: string,
  technique: Technique | null,
  now: number = Date.now(),
): void {
  db.transaction((tx) => {
    const set = getSetRow(tx, setId);
    if (set.measure === 'time' && technique !== null) {
      throw new ValidationError('set', 'Um exercício por tempo não tem técnica.');
    }
    const current = parseTechnique(set.technique);
    let next: Technique | null = technique;

    if (next?.parts && !current?.parts) {
      const [first, ...rest] = next.parts.items;
      next = {
        ...next,
        parts: {
          ...next.parts,
          items: [
            {
              plannedLoadGrams: set.plannedLoadGrams,
              plannedReps: set.plannedReps,
              loadGrams: set.completedAt === null ? null : set.loadGrams,
              reps: set.completedAt === null ? null : set.reps,
              completedAt: set.completedAt,
              note: first?.note ?? null,
            },
            ...rest,
          ],
        },
      };
    }

    if (!next?.parts && current?.parts) {
      const first = current.parts.items[0];
      const firstDone = first?.completedAt != null;
      tx.update(workoutSets)
        .set({
          technique: serializeTechnique(next),
          plannedLoadGrams: first?.plannedLoadGrams ?? null,
          plannedReps: first?.plannedReps ?? null,
          loadGrams: firstDone ? (first?.loadGrams ?? null) : null,
          reps: firstDone ? (first?.reps ?? null) : null,
          completedAt: firstDone ? (first?.completedAt ?? null) : null,
          updatedAt: now,
        })
        .where(eq(workoutSets.id, setId))
        .run();
      return;
    }

    if (!next?.parts) {
      tx.update(workoutSets)
        .set({ technique: serializeTechnique(next), updatedAt: now })
        .where(eq(workoutSets.id, setId))
        .run();
      return;
    }

    const exercise = getExerciseRow(tx, set.workoutExerciseId);
    const workout = getWorkoutRow(tx, exercise.workoutId);
    if (workout.status !== 'in_progress') next = dropPendingParts(next);
    const summary = doneSummary(next);
    const allDone = (summary?.allDone ?? false) && lastPartAt(next) !== null;
    tx.update(workoutSets)
      .set({
        ...techniqueColumns(next),
        ...(lastPartAt(next) === null ? { loadGrams: null, reps: null } : {}),
        completedAt: allDone ? (set.completedAt ?? lastPartAt(next)) : null,
        updatedAt: now,
      })
      .where(eq(workoutSets.id, setId))
      .run();
  });
}

/** Changes today's technique of a set with one of the pure operations. */
export function changeSetTechnique(
  db: Db,
  setId: string,
  change: (technique: Technique | null) => Technique | null,
  now: number = Date.now(),
): void {
  const current = parseTechnique(getSetRow(db, setId).technique);
  setSetTechnique(db, setId, change(current), now);
}

/**
 * "Concluir a série aqui" (proposal 1): the parts not done are dropped and the set is done with the
 * ones that are; the workout clock moves to it as with any set. Refused with no part done.
 */
export function concludeSetHere(db: Db, setId: string, now: number = Date.now()): void {
  db.transaction((tx) => {
    const set = getSetRow(tx, setId);
    if (set.completedAt !== null) return;
    const technique = partsOf(set);
    if (lastPartAt(technique) === null) {
      throw new ValidationError('set', 'Conclua pelo menos uma parte.');
    }
    const exercise = getExerciseRow(tx, set.workoutExerciseId);
    const workout = getWorkoutRow(tx, exercise.workoutId);
    const { completedAt, clock } = stampSetDone(workout, now);
    tx.update(workoutSets)
      .set({ ...techniqueColumns(dropPendingParts(technique)), completedAt, updatedAt: now })
      .where(eq(workoutSets.id, setId))
      .run();
    saveClock(tx, workout.id, clock, now);
  });
}

/**
 * A workout ended with a parts set half done (proposal 2): the done parts stay and the set is done
 * with them, at the time of its last part. A set with no part done stays not done.
 */
export function closeHalfDoneSets(tx: Db, workoutId: string, now: number = Date.now()): void {
  const exerciseIds = tx
    .select({ id: workoutExercises.id })
    .from(workoutExercises)
    .where(eq(workoutExercises.workoutId, workoutId))
    .all()
    .map((row) => row.id);
  if (exerciseIds.length === 0) return;
  const open = tx
    .select()
    .from(workoutSets)
    .where(
      and(inArray(workoutSets.workoutExerciseId, exerciseIds), isNull(workoutSets.completedAt)),
    )
    .all();
  for (const set of open) {
    const technique = parseTechnique(set.technique);
    const at = lastPartAt(technique);
    if (!technique?.parts || at === null) continue;
    tx.update(workoutSets)
      .set({ ...techniqueColumns(dropPendingParts(technique)), completedAt: at, updatedAt: now })
      .where(eq(workoutSets.id, set.id))
      .run();
  }
}

/**
 * The group columns of a workout's exercises after one left: a group left with one member
 * dissolves, and the groups are numbered 1, 2, … in the order of the list.
 */
export function normalizeWorkoutGroups(tx: Db, workoutId: string, now: number = Date.now()): void {
  const rows = tx
    .select({
      id: workoutExercises.id,
      groupKey: workoutExercises.groupKey,
      groupKind: workoutExercises.groupKind,
    })
    .from(workoutExercises)
    .where(eq(workoutExercises.workoutId, workoutId))
    .orderBy(asc(workoutExercises.position))
    .all();
  const counts = new Map<number, number>();
  for (const row of rows) {
    if (row.groupKey !== null) counts.set(row.groupKey, (counts.get(row.groupKey) ?? 0) + 1);
  }
  const renumber = new Map<number, number>();
  for (const row of rows) {
    if (row.groupKey === null) continue;
    const alone = (counts.get(row.groupKey) ?? 0) < 2;
    if (!alone && !renumber.has(row.groupKey)) renumber.set(row.groupKey, renumber.size + 1);
    const key = alone ? null : (renumber.get(row.groupKey) ?? null);
    if (key === row.groupKey) continue;
    tx.update(workoutExercises)
      .set({ groupKey: key, groupKind: key === null ? null : row.groupKind, updatedAt: now })
      .where(eq(workoutExercises.id, row.id))
      .run();
  }
}

/** "Separar só neste treino": the members of the group are on their own today. */
export function separateGroupToday(db: Db, workoutId: string, key: number): void {
  db.transaction((tx) => {
    getWorkoutRow(tx, workoutId);
    tx.update(workoutExercises)
      .set({ groupKey: null, groupKind: null, updatedAt: Date.now() })
      .where(and(eq(workoutExercises.workoutId, workoutId), eq(workoutExercises.groupKey, key)))
      .run();
    normalizeWorkoutGroups(tx, workoutId);
  });
}
