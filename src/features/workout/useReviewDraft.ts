import { useCallback, useEffect, useMemo, useState } from 'react';

import { useDb } from '@/db/DbProvider';
import { getExercise } from '@/db/repositories/exercises';
import { getRoutineDraftAt } from '@/db/repositories/placeRoutines';
import { lastUsedPlace, type Place } from '@/db/repositories/places';
import { getNextPlannedDates } from '@/db/repositories/planning';
import { getSettings, pauseDefaults } from '@/db/repositories/settings';
import type { GroupKind, PauseDefaults } from '@/domain/techniques/types';
import { listStartOptions, type StartOption } from '@/db/repositories/workoutQueries';
import {
  nextVariationIndex,
  variationDueOn,
  type StartWorkoutInput,
} from '@/db/repositories/workouts';
import type { Db } from '@/db/types';
import { todayIsoDate } from '@/domain/dates';
import { moveItem } from '@/domain/list';
import {
  joinExercises,
  moveGroup as moveGroupIn,
  normalizeGroups,
  separateGroup as separateGroupIn,
  setGroupKind as setGroupKindIn,
  setGroupMembers as setGroupMembersIn,
  type ExerciseGroup,
} from '@/domain/routines/groups';
import { sameExerciseList } from '@/domain/routines/placeRoutine';
import { draftVariationLabels } from '@/domain/routines/recurrence';
import type { RoutineDraft, SetDraft } from '@/domain/routines/types';
import { estimateWorkoutSeconds } from '@/domain/workouts/estimate';
import { reportError } from '@/errors/reportError';

const SCREEN = 'Conferir o treino';
const ADDED_WORK_SETS = 2;

export type ReviewExercise = {
  key: string; // stable within the screen
  exerciseId: string;
  exerciseName: string;
  groupName: string;
  /**
   * The exercise the routine had in this place. Equal to `exerciseId` while the exercise was not
   * swapped, and `null` for an exercise added on this screen.
   */
  originalExerciseId: string | null;
  sets: SetDraft[];
  /** Its group of exercises: the routine's, or joined on this screen (today only). */
  group?: ExerciseGroup | null;
};

type ExerciseInfo = { id: string; name: string; groupName: string };

/** The exercises of a variation as the review starts: the planned sets, nothing swapped yet. */
export function reviewExercises(draft: RoutineDraft, variationIndex: number): ReviewExercise[] {
  const variation = draft.variations[variationIndex];
  return (variation?.exercises ?? []).map((exercise, index) => ({
    key: `planned-${index}`,
    exerciseId: exercise.exerciseId,
    exerciseName: exercise.exerciseName,
    groupName: exercise.groupName,
    originalExerciseId: exercise.exerciseId,
    sets: exercise.sets,
    group: exercise.group ?? null,
  }));
}

/**
 * Swaps the exercise of a row: same sets, with no planned load, repetitions or technique (they
 * belonged to the other exercise). The original is kept from the first swap on, and so is the
 * row's group.
 */
export function replaceInReview(
  list: ReviewExercise[],
  key: string,
  exercise: ExerciseInfo,
): ReviewExercise[] {
  return list.map((item) =>
    item.key === key
      ? {
          ...item,
          exerciseId: exercise.id,
          exerciseName: exercise.name,
          groupName: exercise.groupName,
          sets: item.sets.map((set) => ({ kind: set.kind, loadGrams: null, reps: null })),
        }
      : item,
  );
}

/** Drops a row; a group left with one member dissolves. */
export function removeFromReview(list: ReviewExercise[], key: string): ReviewExercise[] {
  return normalizeGroups(list.filter((item) => item.key !== key));
}

/** The list after the row at `from` is dragged to `to`; every row keeps its key and its changes. */
export function moveInReview(list: ReviewExercise[], from: number, to: number): ReviewExercise[] {
  return normalizeGroups(moveItem(list, from, to));
}

/** Puts the exercises at the end, each with two work sets and nothing planned. */
export function addToReview(list: ReviewExercise[], exercises: ExerciseInfo[]): ReviewExercise[] {
  const keys = new Set(list.map((item) => item.key));
  let next = 0;
  const added = exercises.map((exercise): ReviewExercise => {
    while (keys.has(`added-${next}`)) next += 1;
    const key = `added-${next}`;
    keys.add(key);
    return {
      key,
      exerciseId: exercise.id,
      exerciseName: exercise.name,
      groupName: exercise.groupName,
      originalExerciseId: null,
      group: null,
      sets: Array.from({ length: ADDED_WORK_SETS }, () => ({
        kind: 'work' as const,
        loadGrams: null,
        reps: null,
      })),
    };
  });
  return [...list, ...added];
}

export function toStartInput(
  routineId: string,
  variationIndex: number,
  list: ReviewExercise[],
  placeId: string | null,
): StartWorkoutInput {
  return {
    routineId,
    variationIndex,
    placeId,
    exercises: list.map((item) => ({
      exerciseId: item.exerciseId,
      originalExerciseId:
        item.originalExerciseId === item.exerciseId ? null : item.originalExerciseId,
      sets: item.sets,
      group: item.group ?? null,
    })),
  };
}

/** What the screen shows: one variation of one routine and the exercises as changed so far. */
export type Review = {
  routineId: string;
  routineName: string;
  variationCount: number;
  /** The label of each variation, in order: its custom name, or the automatic one. */
  variationLabels: string[];
  variationIndex: number;
  /** The variation that comes next in the routine's rotation. */
  nextIndex: number;
  restSeconds: number;
  secondsPerSet: number;
  /** The short pause of each technique, for the estimate. */
  pauses: PauseDefaults;
  list: ReviewExercise[];
  /** Where the workout is going to be done; null for "Sem local". Kept when the routine or variation changes. */
  place: Place | null;
};

/**
 * The routine as it is at the place chosen, to start a variation over, and what is on the screen
 * from it. The place is kept apart: it outlives a change of routine or variation.
 */
type Opened = { draft: RoutineDraft; review: Omit<Review, 'place'> };

/**
 * The routine at the place (the place's own lists where it has them) opened on its next variation,
 * or on the one due on `date` (a past day a workout is launched for); `null` when it does not exist.
 * The turn of the variation is the routine's, whatever the place.
 */
function openRoutine(
  db: Db,
  routineId: string,
  date: string | null,
  placeId: string | null,
): Opened | null {
  const stored = getRoutineDraftAt(db, routineId, placeId);
  if (!stored) return null;
  const { draft } = stored;
  const settings = getSettings(db);
  const variationCount = draft.variations.length;
  const nextIndex =
    date === null
      ? nextVariationIndex(db, routineId, variationCount)
      : variationDueOn(db, routineId, variationCount, date);
  const review: Opened['review'] = {
    routineId,
    routineName: draft.name,
    variationCount,
    variationLabels: draftVariationLabels(draft),
    variationIndex: nextIndex,
    nextIndex,
    restSeconds: draft.restSeconds ?? settings.defaultRestSeconds,
    secondsPerSet: settings.secondsPerSet,
    pauses: pauseDefaults(settings),
    list: reviewExercises(draft, nextIndex),
  };
  return { draft, review };
}

export type ReviewDraftApi = {
  /** `null` while the routine could not be opened; the error was already reported. */
  review: Review | null;
  options: StartOption[];
  /** For each routine with a planned day in the next 60 days, the first one (`yyyy-mm-dd`). */
  nextDates: Record<string, string>;
  estimatedSeconds: number;
  /** Starts the list over for another variation of the same routine. */
  selectVariation(index: number): void;
  /** Starts over on another routine, at its next variation. */
  selectRoutine(routineId: string): void;
  replace(key: string, exerciseId: string): void;
  remove(key: string): void;
  /** Drags the exercise at position `from` to position `to`. */
  move(from: number, to: number): void;
  add(exerciseIds: string[]): void;
  /** Groups of exercises, for today only: the routine is not written (mockup 232). */
  joinExercises(indexes: readonly number[], kind: GroupKind): void;
  separateGroup(key: number): void;
  setGroupKind(key: number, kind: GroupKind): void;
  setGroupMembers(key: number, indexes: readonly number[]): void;
  moveGroup(key: number, toIndex: number): void;
  /**
   * Changes the place. When the list shown changes with it (the new place, or the old one, has a list of
   * its own for the variation), the list starts over from the new one; otherwise the list stays as changed.
   */
  selectPlace(place: Place | null): void;
};

function lookUp(db: Db, id: string): ExerciseInfo {
  const exercise = getExercise(db, id);
  if (!exercise) throw new Error(`Exercise not found: ${id}`);
  return { id: exercise.id, name: exercise.name, groupName: exercise.group.name };
}

/**
 * The state of the review screen. Nothing is written: the routine is read, and the changes live
 * here until "Iniciar treino". With a `date` (a past day) the routines open on the variation due
 * on that day. `replace` and `add` throw for an unknown exercise.
 */
export function useReviewDraft(routineId: string, date: string | null = null): ReviewDraftApi {
  const db = useDb();
  // Read once, while rendering, so the screen never shows an empty frame. A failure is kept to
  // be reported by the effect below: reporting shows a toast, which does not belong in a render.
  const [first] = useState<{
    opened: Opened | null;
    place: Place | null;
    options: StartOption[];
    nextDates: Record<string, string>;
    failure: unknown;
  }>(() => {
    try {
      // The place of the most recent workout; null when it was "sem local" (the routine's own list).
      const place = lastUsedPlace(db);
      const opened = openRoutine(db, routineId, date, place?.id ?? null);
      if (opened === null) {
        const failure = new Error(`Routine not found: ${routineId}`);
        return { opened, place: null, options: [], nextDates: {}, failure };
      }
      return {
        opened,
        place,
        options: listStartOptions(db),
        nextDates: getNextPlannedDates(db, todayIsoDate()),
        failure: null,
      };
    } catch (failure) {
      return { opened: null, place: null, options: [], nextDates: {}, failure };
    }
  });
  const [opened, setOpened] = useState(first.opened);
  const [place, setPlace] = useState<Place | null>(first.place);
  const placeId = place?.id ?? null;
  const { options, nextDates } = first;

  useEffect(() => {
    if (first.failure !== null) {
      reportError(first.failure, { screen: SCREEN, action: 'abrir treino' });
    }
  }, [first]);

  const review = opened ? { ...opened.review, place } : null;

  const selectVariation = useCallback(
    (index: number) =>
      setOpened((current) =>
        current === null
          ? current
          : {
              draft: current.draft,
              review: {
                ...current.review,
                variationIndex: index,
                list: reviewExercises(current.draft, index),
              },
            },
      ),
    [],
  );

  const selectRoutine = useCallback(
    (id: string) => {
      try {
        const next = openRoutine(db, id, date, placeId);
        if (next === null) throw new Error(`Routine not found: ${id}`);
        setOpened(next);
      } catch (error) {
        reportError(error, { screen: SCREEN, action: 'trocar ficha' });
      }
    },
    [db, date, placeId],
  );

  const selectPlace = useCallback(
    (next: Place | null) => {
      if (opened === null) {
        setPlace(next);
        return;
      }
      try {
        const atPlace = getRoutineDraftAt(db, opened.review.routineId, next?.id ?? null);
        if (atPlace === null) throw new Error(`Routine not found: ${opened.review.routineId}`);
        const index = opened.review.variationIndex;
        const before = opened.draft.variations[index]?.exercises ?? [];
        const after = atPlace.draft.variations[index]?.exercises ?? [];
        const list = sameExerciseList(before, after)
          ? opened.review.list
          : reviewExercises(atPlace.draft, index);
        setOpened({ draft: atPlace.draft, review: { ...opened.review, list } });
        setPlace(next);
      } catch (error) {
        reportError(error, { screen: SCREEN, action: 'trocar local' });
      }
    },
    [db, opened],
  );

  const changeList = useCallback(
    (change: (list: ReviewExercise[]) => ReviewExercise[]) =>
      setOpened((current) =>
        current === null
          ? current
          : {
              draft: current.draft,
              review: { ...current.review, list: change(current.review.list) },
            },
      ),
    [],
  );

  const replace = useCallback(
    (key: string, exerciseId: string) => {
      // Looked up before touching the list, so an unknown id changes nothing.
      const exercise = lookUp(db, exerciseId);
      changeList((list) => replaceInReview(list, key, exercise));
    },
    [db, changeList],
  );

  const remove = useCallback(
    (key: string) => changeList((list) => removeFromReview(list, key)),
    [changeList],
  );

  const move = useCallback(
    (from: number, to: number) => changeList((list) => moveInReview(list, from, to)),
    [changeList],
  );

  const add = useCallback(
    (exerciseIds: string[]) => {
      const exercises = exerciseIds.map((id) => lookUp(db, id));
      changeList((list) => addToReview(list, exercises));
    },
    [db, changeList],
  );

  const groupActions = useMemo(
    () => ({
      joinExercises: (indexes: readonly number[], kind: GroupKind) =>
        changeList((list) => joinExercises(list, indexes, kind)),
      separateGroup: (key: number) => changeList((list) => separateGroupIn(list, key)),
      setGroupKind: (key: number, kind: GroupKind) =>
        changeList((list) => setGroupKindIn(list, key, kind)),
      setGroupMembers: (key: number, indexes: readonly number[]) =>
        changeList((list) => setGroupMembersIn(list, key, indexes)),
      moveGroup: (key: number, toIndex: number) =>
        changeList((list) => moveGroupIn(list, key, toIndex)),
    }),
    [changeList],
  );

  const estimatedSeconds = review
    ? estimateWorkoutSeconds(review.list, {
        secondsPerSet: review.secondsPerSet,
        restSeconds: review.restSeconds,
        pauses: review.pauses,
      })
    : 0;

  return {
    review,
    options,
    nextDates,
    estimatedSeconds,
    selectVariation,
    selectRoutine,
    replace,
    remove,
    move,
    add,
    selectPlace,
    ...groupActions,
  };
}
