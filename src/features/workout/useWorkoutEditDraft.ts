import { useCallback, useMemo, useState } from 'react';

import { useDb } from '@/db/DbProvider';
import { getExercise } from '@/db/repositories/exercises';
import type { WorkoutEditRow } from '@/db/repositories/workouts';
import { moveItem } from '@/domain/list';
import {
  joinExercises,
  moveGroup,
  normalizeGroups,
  separateGroup,
  setGroupKind,
  setGroupMembers,
  type ExerciseGroup,
} from '@/domain/routines/groups';
import type { GroupKind } from '@/domain/techniques/types';
import type { GroupActions } from '@/features/groups/groupRows';
import type { SetKind, Workout } from '@/domain/workouts/types';

import { positionInProgress } from './exerciseOrder';

const ADDED_WORK_SETS = 2;
const NO_ROWS: EditRow[] = [];

export type EditRow = {
  key: string; // the workout exercise id, or "added-<n>"
  workoutExerciseId: string | null;
  exerciseId: string;
  exerciseName: string;
  groupName: string;
  sets: { kind: SetKind; done: boolean }[]; // a swapped row keeps the kinds, none done
  hasDoneSet: boolean;
  skipped: boolean;
  inProgress: boolean;
  /** Its group today (mockup 245): the edit list keeps the groups of the workout. */
  group: ExerciseGroup | null;
};

export type WorkoutEditDraft = GroupActions & {
  editing: boolean;
  rows: EditRow[]; // empty while not editing
  changed: boolean; // rows differ from the workout (order, exercise, removed, added)
  /** Starts the draft from the workout as it is now. */
  start(): void;
  /** Leaves editing and forgets the draft. */
  discard(): void;
  /** Drags the row at position `from` to position `to`. */
  move(from: number, to: number): void;
  /** Throws for an unknown exercise; ignored on a row with a done set. */
  replace(key: string, exerciseId: string): void;
  /** Ignored on a row with a done set, and on the last row. */
  remove(key: string): void;
  /** At the end, two work sets each, like `addToReview`. Throws for an unknown exercise. */
  add(exerciseIds: string[]): void;
  toEdits(): WorkoutEditRow[];
  /** The stored id of the row marked in progress, for `applyWorkoutEdits`; null when none is. */
  inProgressWorkoutExerciseId(): string | null;
};

function rowsOf(workout: Workout): EditRow[] {
  const inProgress = positionInProgress(workout.exercises, workout.currentPosition);
  return workout.exercises.map((exercise, position) => {
    const sets = exercise.sets.map((set) => ({ kind: set.kind, done: set.completedAt !== null }));
    return {
      key: exercise.id,
      workoutExerciseId: exercise.id,
      exerciseId: exercise.exerciseId,
      exerciseName: exercise.exerciseName,
      groupName: exercise.groupName,
      sets,
      hasDoneSet: sets.some((set) => set.done),
      skipped: exercise.skipped,
      inProgress: position === inProgress,
      group: exercise.group ?? null,
    };
  });
}

const sameGroup = (a: ExerciseGroup | null, b: ExerciseGroup | null) =>
  (a === null && b === null) || (a !== null && b !== null && a.key === b.key && a.kind === b.kind);

/** Whether `rows` is not the workout's own list: another order, exercise, or rows added or gone. */
function differs(rows: EditRow[], workout: Workout): boolean {
  const { exercises } = workout;
  return (
    rows.length !== exercises.length ||
    rows.some(
      (row, index) =>
        row.workoutExerciseId !== exercises[index]?.id ||
        row.exerciseId !== exercises[index]?.exerciseId ||
        !sameGroup(row.group, exercises[index]?.group ?? null),
    )
  );
}

/**
 * The edit mode of the workout summary: the list of exercises as it is changed, in memory. Nothing
 * is written here; `toEdits` gives what `applyWorkoutEdits` takes.
 */
export function useWorkoutEditDraft(workout: Workout): WorkoutEditDraft {
  const db = useDb();
  // `null`: not editing.
  const [draft, setDraft] = useState<EditRow[] | null>(null);

  const start = useCallback(() => setDraft(rowsOf(workout)), [workout]);
  const discard = useCallback(() => setDraft(null), []);

  const change = useCallback(
    (update: (rows: EditRow[]) => EditRow[]) =>
      setDraft((current) => (current === null ? current : update(current))),
    [],
  );

  const move = useCallback(
    (from: number, to: number) => change((rows) => normalizeGroups(moveItem(rows, from, to))),
    [change],
  );

  const replace = useCallback(
    (key: string, exerciseId: string) => {
      // Looked up before touching the rows, so an unknown id changes nothing.
      const exercise = getExercise(db, exerciseId);
      if (!exercise) throw new Error(`Exercise not found: ${exerciseId}`);
      change((rows) =>
        rows.map((row) =>
          row.key === key && !row.hasDoneSet
            ? {
                ...row,
                exerciseId: exercise.id,
                exerciseName: exercise.name,
                groupName: exercise.group.name,
              }
            : row,
        ),
      );
    },
    [db, change],
  );

  const remove = useCallback(
    (key: string) =>
      change((rows) => {
        const row = rows.find((item) => item.key === key);
        if (!row || row.hasDoneSet || rows.length <= 1) return rows;
        return normalizeGroups(rows.filter((item) => item.key !== key));
      }),
    [change],
  );

  const add = useCallback(
    (exerciseIds: string[]) => {
      const exercises = exerciseIds.map((id) => {
        const exercise = getExercise(db, id);
        if (!exercise) throw new Error(`Exercise not found: ${id}`);
        return exercise;
      });
      change((rows) => {
        const keys = new Set(rows.map((row) => row.key));
        let next = 0;
        const added = exercises.map((exercise): EditRow => {
          while (keys.has(`added-${next}`)) next += 1;
          const key = `added-${next}`;
          keys.add(key);
          return {
            key,
            workoutExerciseId: null,
            exerciseId: exercise.id,
            exerciseName: exercise.name,
            groupName: exercise.group.name,
            sets: Array.from({ length: ADDED_WORK_SETS }, () => ({
              kind: 'work' as const,
              done: false,
            })),
            hasDoneSet: false,
            skipped: false,
            inProgress: false,
            group: null,
          };
        });
        return [...rows, ...added];
      });
    },
    [db, change],
  );

  const rows = draft ?? NO_ROWS;
  const changed = draft !== null && differs(draft, workout);

  const toEdits = useCallback(
    (): WorkoutEditRow[] =>
      rows.map((row) => ({
        workoutExerciseId: row.workoutExerciseId,
        exerciseId: row.exerciseId,
        group: row.group,
      })),
    [rows],
  );

  const inProgressWorkoutExerciseId = useCallback(
    (): string | null => rows.find((row) => row.inProgress)?.workoutExerciseId ?? null,
    [rows],
  );

  const groupActions = useMemo(
    (): GroupActions => ({
      joinExercises: (indexes: readonly number[], kind: GroupKind) =>
        change((list) => joinExercises(list, indexes, kind)),
      separateGroup: (key: number) => change((list) => separateGroup(list, key)),
      setGroupKind: (key: number, kind: GroupKind) =>
        change((list) => setGroupKind(list, key, kind)),
      setGroupMembers: (key: number, indexes: readonly number[]) =>
        change((list) => setGroupMembers(list, key, indexes)),
      moveGroup: (key: number, toIndex: number) => change((list) => moveGroup(list, key, toIndex)),
    }),
    [change],
  );

  return {
    ...groupActions,
    editing: draft !== null,
    rows,
    changed,
    start,
    discard,
    move,
    replace,
    remove,
    add,
    toEdits,
    inProgressWorkoutExerciseId,
  };
}
