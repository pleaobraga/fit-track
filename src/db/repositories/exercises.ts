import { and, asc, eq, isNotNull, isNull, ne } from 'drizzle-orm';

import { normalizeText } from '@/domain/text';

import { newId } from '../ids';
import { exercises, muscleGroups } from '../schema';
import { ValidationError, type Db } from '../types';
import { removeUnusedUserGroups, type MuscleGroup } from './muscleGroups';
import { listRoutinesUsingExercise } from './routines';

export type ExerciseListItem = {
  id: string;
  name: string;
  group: MuscleGroup;
  lastDoneOn: string | null;
  archivedAt: number | null;
};

export type ExerciseDetail = ExerciseListItem & {
  usedIn: { routineName: string; variationLabels: string[] }[];
};

export type SaveExerciseInput = {
  id?: string;
  name: string;
  group: { id: string } | { newName: string };
};

const exerciseColumns = {
  id: exercises.id,
  name: exercises.name,
  archivedAt: exercises.archivedAt,
  groupId: muscleGroups.id,
  groupName: muscleGroups.name,
  groupIsBuiltin: muscleGroups.isBuiltin,
};

type ExerciseRow = {
  id: string;
  name: string;
  archivedAt: number | null;
  groupId: string;
  groupName: string;
  groupIsBuiltin: boolean;
};

function toListItem(row: ExerciseRow): ExerciseListItem {
  return {
    id: row.id,
    name: row.name,
    group: { id: row.groupId, name: row.groupName, isBuiltin: row.groupIsBuiltin },
    lastDoneOn: null,
    archivedAt: row.archivedAt,
  };
}

/** Trims and collapses inner runs of whitespace, keeping case and accents. */
function cleanName(value: string): string {
  return value.trim().replace(/\s+/gu, ' ');
}

/** Active exercises by default, or only the archived ones, by normalized name. */
export function listExercises(db: Db, opts?: { archived?: boolean }): ExerciseListItem[] {
  const archivedFilter = opts?.archived
    ? isNotNull(exercises.archivedAt)
    : isNull(exercises.archivedAt);
  return db
    .select(exerciseColumns)
    .from(exercises)
    .innerJoin(muscleGroups, eq(exercises.muscleGroupId, muscleGroups.id))
    .where(archivedFilter)
    .orderBy(asc(exercises.nameNormalized))
    .all()
    .map(toListItem);
}

export function getExercise(db: Db, id: string): ExerciseDetail | null {
  const row = db
    .select(exerciseColumns)
    .from(exercises)
    .innerJoin(muscleGroups, eq(exercises.muscleGroupId, muscleGroups.id))
    .where(eq(exercises.id, id))
    .get();
  return row ? { ...toListItem(row), usedIn: listRoutinesUsingExercise(db, id) } : null;
}

/** Resolves the chosen group to an id, creating a user group when the name is new. */
function resolveGroupId(db: Db, group: SaveExerciseInput['group'], now: number): string {
  if ('id' in group) {
    const existing = db
      .select({ id: muscleGroups.id })
      .from(muscleGroups)
      .where(eq(muscleGroups.id, group.id))
      .get();
    if (!existing) throw new ValidationError('group', 'Escolha um grupo muscular.');
    return existing.id;
  }

  const name = cleanName(group.newName);
  const nameNormalized = normalizeText(name);
  const existing = db
    .select({ id: muscleGroups.id })
    .from(muscleGroups)
    .where(eq(muscleGroups.nameNormalized, nameNormalized))
    .get();
  if (existing) return existing.id;

  const id = newId();
  db.insert(muscleGroups)
    .values({
      id,
      name,
      nameNormalized,
      isBuiltin: false,
      sortOrder: 0,
      createdAt: now,
      updatedAt: now,
    })
    .run();
  return id;
}

/**
 * Creates or edits an exercise, all or nothing. Throws `ValidationError` for an empty or
 * duplicate name and for a missing group, and a plain `Error` for an unknown `id`.
 * Afterwards, user-created groups left without any exercise are removed.
 */
export function saveExercise(db: Db, input: SaveExerciseInput): { id: string } {
  const name = cleanName(input.name);
  if (name === '') throw new ValidationError('name', 'Informe o nome do exercício.');
  if ('newName' in input.group && cleanName(input.group.newName) === '') {
    throw new ValidationError('group', 'Informe o nome do grupo.');
  }
  const nameNormalized = normalizeText(name);
  const { group } = input;
  const editingId = input.id;

  return db.transaction((tx) => {
    if (editingId !== undefined) {
      const existing = tx
        .select({ id: exercises.id })
        .from(exercises)
        .where(eq(exercises.id, editingId))
        .get();
      if (!existing) throw new Error(`Exercise not found: ${editingId}`);
    }

    const sameName = eq(exercises.nameNormalized, nameNormalized);
    const duplicate = tx
      .select({ id: exercises.id })
      .from(exercises)
      .where(editingId === undefined ? sameName : and(sameName, ne(exercises.id, editingId)))
      .get();
    if (duplicate) throw new ValidationError('name', 'Já existe um exercício com esse nome.');

    const now = Date.now();
    const muscleGroupId = resolveGroupId(tx, group, now);

    let id: string;
    if (editingId === undefined) {
      id = newId();
      tx.insert(exercises)
        .values({ id, name, nameNormalized, muscleGroupId, createdAt: now, updatedAt: now })
        .run();
    } else {
      id = editingId;
      tx.update(exercises)
        .set({ name, nameNormalized, muscleGroupId, updatedAt: now })
        .where(eq(exercises.id, id))
        .run();
    }

    removeUnusedUserGroups(tx);
    return { id };
  });
}

function setArchivedAt(db: Db, id: string, archivedAt: number | null): void {
  db.transaction((tx) => {
    const existing = tx
      .select({ id: exercises.id })
      .from(exercises)
      .where(eq(exercises.id, id))
      .get();
    if (!existing) throw new Error(`Exercise not found: ${id}`);
    tx.update(exercises)
      .set({ archivedAt, updatedAt: Date.now() })
      .where(eq(exercises.id, id))
      .run();
    removeUnusedUserGroups(tx);
  });
}

/** Archives the exercise; its group stays, since the archived exercise still points to it. */
export function archiveExercise(db: Db, id: string): void {
  setArchivedAt(db, id, Date.now());
}

/** Brings an archived exercise back. It never checks the name again: only saving does. */
export function unarchiveExercise(db: Db, id: string): void {
  setArchivedAt(db, id, null);
}
