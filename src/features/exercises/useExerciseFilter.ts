import { useMemo, useState } from 'react';

import { matchesQuery } from '@/domain/text';
import type { ExerciseListItem } from '@/db/repositories/exercises';
import type { MuscleGroup } from '@/db/repositories/muscleGroups';

/** The first screenful plus some, so a filter by group (13 for "Costas") renders at once. */
export const INITIAL_ROWS = 20;

/**
 * The exercises that match the search text and the chosen muscle group chip, shared by the
 * exercise list and the picker.
 */
export function useExerciseFilter(
  items: ExerciseListItem[],
  groups: MuscleGroup[],
  query: string,
): {
  /** The chosen group, or `null` for "Todos". */
  groupId: string | null;
  setGroupId: (id: string | null) => void;
  visible: ExerciseListItem[];
} {
  const [chosenGroupId, setGroupId] = useState<string | null>(null);

  // A user-created group disappears when its last exercise is moved away.
  const groupId = groups.some((group) => group.id === chosenGroupId) ? chosenGroupId : null;

  const visible = useMemo(
    () =>
      items.filter(
        (item) =>
          (groupId === null || item.group.id === groupId) &&
          matchesQuery([item.name, item.group.name], query),
      ),
    [items, groupId, query],
  );

  return { groupId, setGroupId, visible };
}
