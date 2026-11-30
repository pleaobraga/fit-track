import { eq } from 'drizzle-orm';

import { normalizeText } from '@/domain/text';

import { newId } from './ids';
import { appliedSeeds, exercises, muscleGroups } from './schema';
import { SEED_GROUPS } from './seedData';
import type { Db } from './types';

/**
 * Inserts the built-in muscle groups and exercises that were never applied before.
 * Every applied seed key is recorded, so anything the user later renames, archives
 * or removes is never recreated. Safe to call on every app start.
 */
export function seedDatabase(db: Db): void {
  db.transaction((tx) => {
    const applied = new Set(
      tx
        .select({ seedKey: appliedSeeds.seedKey })
        .from(appliedSeeds)
        .all()
        .map((row) => row.seedKey),
    );
    const now = Date.now();

    SEED_GROUPS.forEach((group, index) => {
      const groupKey = `group:${normalizeText(group.name)}`;
      let groupId: string | undefined;

      if (!applied.has(groupKey)) {
        groupId = newId();
        tx.insert(muscleGroups)
          .values({
            id: groupId,
            name: group.name,
            nameNormalized: normalizeText(group.name),
            isBuiltin: true,
            sortOrder: index,
            createdAt: now,
            updatedAt: now,
          })
          .run();
        tx.insert(appliedSeeds).values({ seedKey: groupKey, createdAt: now, updatedAt: now }).run();
      }

      const pending = group.exercises
        .map((name) => ({ name, seedKey: `exercise:${normalizeText(name)}` }))
        .filter((exercise) => !applied.has(exercise.seedKey));
      if (pending.length === 0) return;

      // The group row may predate this run (a new exercise added to an existing group).
      groupId ??= tx
        .select({ id: muscleGroups.id })
        .from(muscleGroups)
        .where(eq(muscleGroups.nameNormalized, normalizeText(group.name)))
        .get()?.id;
      // The user removed or renamed the group: its new exercises have nowhere to go.
      if (groupId === undefined) return;

      for (const exercise of pending) {
        tx.insert(exercises)
          .values({
            id: newId(),
            name: exercise.name,
            nameNormalized: normalizeText(exercise.name),
            muscleGroupId: groupId,
            archivedAt: null,
            seedKey: exercise.seedKey,
            createdAt: now,
            updatedAt: now,
          })
          .run();
        tx.insert(appliedSeeds)
          .values({ seedKey: exercise.seedKey, createdAt: now, updatedAt: now })
          .run();
      }
    });
  });
}
