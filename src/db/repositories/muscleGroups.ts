import { asc, desc, eq, and, notInArray } from 'drizzle-orm';

import { exercises, muscleGroups } from '../schema';
import type { Db } from '../types';

export type MuscleGroup = { id: string; name: string; isBuiltin: boolean };

/** Built-in groups in the order of the spec, then user-created groups alphabetically. */
export function listMuscleGroups(db: Db): MuscleGroup[] {
  return db
    .select({ id: muscleGroups.id, name: muscleGroups.name, isBuiltin: muscleGroups.isBuiltin })
    .from(muscleGroups)
    .orderBy(
      desc(muscleGroups.isBuiltin),
      asc(muscleGroups.sortOrder),
      asc(muscleGroups.nameNormalized),
    )
    .all();
}

/**
 * Deletes the user-created groups that no exercise points to, active or archived.
 * Built-in groups are never deleted. Call it inside the transaction that may have
 * orphaned a group.
 */
export function removeUnusedUserGroups(db: Db): void {
  const usedGroupIds = db.select({ id: exercises.muscleGroupId }).from(exercises);
  db.delete(muscleGroups)
    .where(and(eq(muscleGroups.isBuiltin, false), notInArray(muscleGroups.id, usedGroupIds)))
    .run();
}
