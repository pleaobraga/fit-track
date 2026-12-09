import { useState, type ReactElement } from 'react';
import { useReorderableDrag } from 'react-native-reorderable-list';

import { groupsOf, type ExerciseGroup } from '@/domain/routines/groups';
import type { GroupKind } from '@/domain/techniques/types';

import { GroupFrame } from './GroupFrame';
import { GroupSheet } from './GroupSheet';
import { JoinSheet } from './JoinSheet';

/** One row of a reorderable list of exercises: a lone exercise, or a whole group (mockup 230). */
export type ExerciseListRow = { key: number | null; start: number; count: number; id: string };

/** What a list does to its groups. */
export type GroupActions = {
  joinExercises(indexes: readonly number[], kind: GroupKind): void;
  separateGroup(key: number): void;
  setGroupKind(key: number, kind: GroupKind): void;
  setGroupMembers(key: number, indexes: readonly number[]): void;
  moveGroup(key: number, toIndex: number): void;
};

type Grouped = { group?: ExerciseGroup | null };

/** The rows of a list: each group is one, keyed by its first member's id. */
export function listRowsOf<T extends Grouped>(
  items: readonly T[],
  idOf: (item: T) => string,
): ExerciseListRow[] {
  return groupsOf(items).map((run) => {
    const first = items[run.start];
    const id = first ? idOf(first) : `${run.start}`;
    return { ...run, id: run.key === null ? id : `group-${id}` };
  });
}

/**
 * What a drag of row `from` onto row `to` does: a group moves whole to an exercise index; a lone
 * exercise moves from its index to where it lands once taken out of the list. Null for no move.
 */
export function rowMove(
  rows: readonly ExerciseListRow[],
  from: number,
  to: number,
): { group: number; toIndex: number } | { from: number; to: number } | null {
  const row = rows[from];
  const target = rows[to];
  if (!row || !target || from === to) return null;
  const toIndex = to > from ? target.start + target.count : target.start;
  if (row.key !== null) return { group: row.key, toIndex };
  return { from: row.start, to: to > from ? toIndex - 1 : toIndex };
}

/** A group as one row of a `ReorderableList`: the grip of its header drags the whole group. */
export function DraggableGroupFrame({
  kind,
  count,
  onPress,
  onDragStart,
  children,
}: {
  kind: GroupKind;
  count: number;
  onPress: () => void;
  onDragStart?: () => void;
  children: ReactElement[];
}) {
  const drag = useReorderableDrag();
  return (
    <GroupFrame
      kind={kind}
      count={count}
      onPress={onPress}
      onLongPressGrip={() => {
        onDragStart?.();
        drag();
      }}
    >
      {children}
    </GroupFrame>
  );
}

/**
 * "Juntar" and the sheet of a group, for a list of exercises: `canJoin` says whether two or more
 * exercises are outside groups; `openJoin` and `openGroup` open the sheets that `sheets` draws.
 */
export function useGroupSheets<T extends Grouped>(
  items: readonly T[],
  nameOf: (item: T) => string,
  actions: GroupActions,
): {
  canJoin: boolean;
  openJoin: () => void;
  openGroup: (key: number) => void;
  sheets: ReactElement;
} {
  // "Juntar" (a new group), or "Mudar os exercícios do grupo" of the group `key`.
  const [joining, setJoining] = useState<{ key: number | null } | null>(null);
  const [groupOpen, setGroupOpen] = useState<number | null>(null);
  const loose = items.flatMap((item, index) =>
    (item.group ?? null) === null ? [{ index, name: nameOf(item) }] : [],
  );
  const membersOf = (key: number) =>
    items.flatMap((item, index) =>
      item.group?.key === key ? [{ index, name: nameOf(item) }] : [],
    );
  const openKind =
    groupOpen === null
      ? null
      : (items.find((item) => item.group?.key === groupOpen)?.group?.kind ?? null);
  const changingKey = joining?.key ?? null;
  const sheets = (
    <>
      <JoinSheet
        visible={joining !== null}
        exercises={
          changingKey === null
            ? loose
            : [...membersOf(changingKey), ...loose].sort((a, b) => a.index - b.index)
        }
        checked={changingKey === null ? [] : membersOf(changingKey).map((member) => member.index)}
        changing={changingKey !== null}
        onConfirm={(indexes, kind) => {
          if (changingKey === null) actions.joinExercises(indexes, kind);
          else actions.setGroupMembers(changingKey, indexes);
        }}
        onClose={() => setJoining(null)}
      />
      {openKind !== null && groupOpen !== null ? (
        <GroupSheet
          visible
          kind={openKind}
          members={membersOf(groupOpen).map((member) => member.name)}
          onKind={(kind) => actions.setGroupKind(groupOpen, kind)}
          onChangeMembers={() => {
            setGroupOpen(null);
            setJoining({ key: groupOpen });
          }}
          onSeparate={() => {
            setGroupOpen(null);
            actions.separateGroup(groupOpen);
          }}
          onClose={() => setGroupOpen(null)}
        />
      ) : null}
    </>
  );
  return {
    canJoin: loose.length >= 2,
    openJoin: () => setJoining({ key: null }),
    openGroup: setGroupOpen,
    sheets,
  };
}
