import { useCallback, useState } from 'react';

import { useDb } from '@/db/DbProvider';
import { getExercise } from '@/db/repositories/exercises';
import { getRoutineDraft, saveRoutine } from '@/db/repositories/routines';
import type { GroupKind } from '@/domain/techniques/types';
import type { Db } from '@/db/types';
import { todayIsoDate } from '@/domain/dates';
import { showsVariations } from '@/domain/routines/recurrence';
import type { LoadType } from '@/domain/loadType';
import type { Measure } from '@/domain/measure';
import type { Recurrence, RoutineDraft, SetDraft } from '@/domain/routines/types';

import {
  DEFAULT_REST_DAYS,
  addSetAt,
  appendExercises,
  draftKey,
  duplicateVariationAt,
  moveExerciseAt,
  newRoutineDraft,
  newRoutineExercise,
  removeExerciseAt,
  removeSetAt,
  removeVariationAt,
  setLoadTypeFor,
  setMeasureFor,
  setVariationNameAt,
  updateSetAt,
  replaceSetAt,
  joinExercisesAt,
  separateGroupAt,
  setGroupKindAt,
  setGroupMembersAt,
  moveGroupAt,
  type SetKind,
  type SetPatch,
} from './routineDraftOps';

export type SaveResult = { id: string; version: number; changed: boolean };

export type RoutineEditor = {
  draft: RoutineDraft;
  /** Index of the selected variation; the exercise and set operations work on it. */
  selectedVariation: number;
  /** The routine's id; null until a new routine is saved. */
  routineId: string | null;
  /** True while the routine has never been saved. */
  isNew: boolean;
  /** The routine was already used in workouts. */
  used: boolean;
  /** The saved version the draft started from; null for a routine never saved. */
  version: number | null;
  /** The id asked for does not exist. */
  notFound: boolean;
  /** The draft differs from what was last loaded or saved. */
  dirty: boolean;
  /** The "Variação de ficha" switch. Never stored: it opens as `showsVariations(draft)`. */
  variationsOn: boolean;
  /** Shows the variations, bringing back the name the only variation had when they were hidden. */
  turnVariationsOn(): void;
  /** Hides them, dropping the custom name of the only variation from the draft (the editor remembers it while it is open). With more than one it changes nothing and gives false. */
  turnVariationsOff(): boolean;
  setName(name: string): void;
  setRestSeconds(seconds: number | null): void;
  setRecurrence(recurrence: Recurrence): void;
  /** Goes to the other kind of recurrence, bringing back what it had while the editor is open. */
  changeRecurrenceType(type: Recurrence['type']): void;
  setStartDate(date: string): void;
  selectVariation(index: number): void;
  /** The text of the name field of a variation, as typed; the repository cleans it up. */
  setVariationName(index: number, name: string): void;
  duplicateVariation(): void;
  removeVariation(index: number): void;
  addExercises(ids: string[]): void;
  /**
   * The draft's exercise with this id is now written with this load type, in every variation. The
   * planned numbers stay; the draft does not count as changed (the type belongs to the exercise, not
   * to the routine) and nothing is saved: the caller has already stored it on the exercise.
   */
  setLoadType(exerciseId: string, loadType: LoadType): void;
  /** Mirrors `setLoadType` for the exercise's measure (repetitions or time). */
  setMeasure(exerciseId: string, measure: Measure): void;
  removeExercise(index: number): void;
  moveExercise(from: number, to: number): void;
  addSet(exerciseIndex: number, kind: SetKind): void;
  updateSet(exerciseIndex: number, setIndex: number, patch: SetPatch): void;
  /** The whole set at once: its technique changed, with the numbers that follow from it. */
  replaceSet(exerciseIndex: number, setIndex: number, set: SetDraft): void;
  /** "Juntar" (mockup 230): the exercises at `indexes` become a group of `kind`. */
  joinExercises(indexes: readonly number[], kind: GroupKind): void;
  separateGroup(key: number): void;
  setGroupKind(key: number, kind: GroupKind): void;
  setGroupMembers(key: number, indexes: readonly number[]): void;
  /** Drags a whole group so it starts at `toIndex` (counted before the move). */
  moveGroup(key: number, toIndex: number): void;
  removeSet(exerciseIndex: number, setIndex: number): void;
  /** Saves the draft. A `ValidationError` for an invalid draft reaches the caller. */
  save(): SaveResult;
};

type EditorState = {
  /** The id the hook was last asked for; null for a new routine. */
  requested: string | null;
  routineId: string | null;
  draft: RoutineDraft;
  /** `draftKey` of the draft as last loaded or saved. */
  baseline: string;
  selected: number;
  version: number | null;
  used: boolean;
  notFound: boolean;
  /** Whether the variation tabs are shown; a new routine starts with them hidden. */
  variationsOn: boolean;
  /** What each kind of recurrence had when it was left; never saved, gone with the editor. */
  recurrenceMemory: { weekdays: number[]; restDays: number };
  /**
   * The name the only variation had when the switch was turned off, to give back when it is turned
   * on again. Lost when the routine is saved with the switch off; never saved, gone with the editor.
   */
  variationNameMemory: string | null;
  /**
   * For each variation of the draft, the stored position it came from (null: a duplicate, or the
   * empty one of a new routine). Saved with the routine, so the places' own lists follow their variation.
   */
  variationOrigins: (number | null)[];
};

function identityOrigins(count: number): number[] {
  return Array.from({ length: count }, (_, index) => index);
}

function loadState(db: Db, requested: string | null): EditorState {
  const found = requested === null ? null : getRoutineDraft(db, requested);
  const draft = found?.draft ?? newRoutineDraft(todayIsoDate());
  return {
    requested,
    routineId: found ? requested : null,
    draft,
    baseline: draftKey(draft),
    selected: 0,
    version: found?.version ?? null,
    used: found?.used ?? false,
    notFound: requested !== null && found === null,
    variationsOn: showsVariations(draft),
    recurrenceMemory: { weekdays: [], restDays: DEFAULT_REST_DAYS },
    variationNameMemory: null,
    variationOrigins: found
      ? identityOrigins(draft.variations.length)
      : draft.variations.map(() => null),
  };
}

/**
 * The routine being edited, kept while the user moves between the editor and the planned sets.
 * With no `id` (or `'new'`) it starts a new routine; otherwise it loads that routine.
 */
export function useRoutineEditor(id?: string): RoutineEditor {
  const db = useDb();
  const requested = id === undefined || id === 'new' ? null : id;
  const [stored, setStored] = useState(() => loadState(db, requested));

  // Asked for another routine: start over from it, unless it is the one just saved as new.
  let state = stored;
  if (stored.requested !== requested) {
    state =
      stored.routineId !== null && stored.routineId === requested
        ? { ...stored, requested }
        : loadState(db, requested);
    setStored(state);
  }

  const change = useCallback((update: (current: EditorState) => EditorState) => {
    setStored(update);
  }, []);
  const changeDraft = useCallback(
    (update: (draft: RoutineDraft, selected: number) => RoutineDraft) =>
      change((current) => ({ ...current, draft: update(current.draft, current.selected) })),
    [change],
  );

  const addExercises = useCallback(
    (ids: string[]) => {
      // Looked up before touching the draft, so an unknown id changes nothing.
      const added = ids.map((exerciseId) => {
        const exercise = getExercise(db, exerciseId);
        if (!exercise) throw new Error(`Exercise not found: ${exerciseId}`);
        return newRoutineExercise({
          id: exercise.id,
          name: exercise.name,
          groupName: exercise.group.name,
          measure: exercise.measure,
          loadType: exercise.loadType,
        });
      });
      changeDraft((draft, selected) => appendExercises(draft, selected, added));
    },
    [db, changeDraft],
  );

  const setLoadType = useCallback(
    (exerciseId: string, loadType: LoadType) =>
      changeDraft((draft) => setLoadTypeFor(draft, exerciseId, loadType)),
    [changeDraft],
  );

  const setMeasure = useCallback(
    (exerciseId: string, measure: Measure) =>
      changeDraft((draft) => setMeasureFor(draft, exerciseId, measure)),
    [changeDraft],
  );

  const changeRecurrenceType = useCallback(
    (type: Recurrence['type']) =>
      change((current) => {
        const { recurrence } = current.draft;
        if (recurrence.type === type) return current;
        const leaving =
          recurrence.type === 'weekdays'
            ? { ...current.recurrenceMemory, weekdays: recurrence.weekdays }
            : { ...current.recurrenceMemory, restDays: recurrence.restDays };
        const entering: Recurrence =
          type === 'weekdays'
            ? { type, weekdays: leaving.weekdays }
            : { type, restDays: leaving.restDays };
        return {
          ...current,
          draft: { ...current.draft, recurrence: entering },
          recurrenceMemory: leaving,
        };
      }),
    [change],
  );

  const hasSeveralVariations = state.draft.variations.length > 1;
  const turnVariationsOff = useCallback((): boolean => {
    if (hasSeveralVariations) return false;
    change((current) => ({
      ...current,
      draft: setVariationNameAt(current.draft, 0, null),
      variationsOn: false,
      variationNameMemory: current.draft.variations[0]?.name ?? null,
    }));
    return true;
  }, [hasSeveralVariations, change]);

  const turnVariationsOn = useCallback(
    () =>
      change((current) => {
        const remembered = current.variationNameMemory;
        const bringsNameBack =
          current.draft.variations.length === 1 &&
          remembered !== null &&
          (current.draft.variations[0]?.name ?? null) === null;
        return {
          ...current,
          variationsOn: true,
          draft: bringsNameBack ? setVariationNameAt(current.draft, 0, remembered) : current.draft,
          variationNameMemory: bringsNameBack ? null : current.variationNameMemory,
        };
      }),
    [change],
  );

  const save = useCallback((): SaveResult => {
    const result = saveRoutine(db, {
      id: state.routineId ?? undefined,
      draft: state.draft,
      variationOrigins: state.variationOrigins,
    });
    const saved = state.draft;
    change((current) => ({
      ...current,
      variationOrigins: identityOrigins(saved.variations.length),
      routineId: result.id,
      version: result.version,
      baseline: draftKey(saved),
      variationNameMemory: current.variationsOn ? current.variationNameMemory : null,
    }));
    return result;
  }, [db, state.routineId, state.draft, state.variationOrigins, change]);

  return {
    draft: state.draft,
    selectedVariation: state.selected,
    routineId: state.routineId,
    isNew: state.routineId === null,
    used: state.used,
    version: state.version,
    notFound: state.notFound,
    dirty: draftKey(state.draft) !== state.baseline,
    variationsOn: state.variationsOn,
    turnVariationsOn,
    turnVariationsOff,
    setName: (name) => changeDraft((draft) => ({ ...draft, name })),
    setRestSeconds: (restSeconds) => changeDraft((draft) => ({ ...draft, restSeconds })),
    setRecurrence: (recurrence) => changeDraft((draft) => ({ ...draft, recurrence })),
    changeRecurrenceType,
    setStartDate: (startDate) => changeDraft((draft) => ({ ...draft, startDate })),
    selectVariation: (index) =>
      change((current) =>
        index >= 0 && index < current.draft.variations.length
          ? { ...current, selected: index }
          : current,
      ),
    setVariationName: (index, name) =>
      changeDraft((draft) => setVariationNameAt(draft, index, name)),
    duplicateVariation: () =>
      change((current) => ({
        ...current,
        draft: duplicateVariationAt(current.draft, current.selected),
        selected: current.selected + 1,
        variationOrigins: [
          ...current.variationOrigins.slice(0, current.selected + 1),
          null,
          ...current.variationOrigins.slice(current.selected + 1),
        ],
      })),
    removeVariation: (index) =>
      change((current) => {
        const next = removeVariationAt(current.draft, index, current.selected);
        if (next.draft === current.draft) return current;
        return {
          ...current,
          ...next,
          variationOrigins: current.variationOrigins.filter((_, position) => position !== index),
        };
      }),
    addExercises,
    setLoadType,
    setMeasure,
    removeExercise: (index) =>
      changeDraft((draft, selected) => removeExerciseAt(draft, selected, index)),
    moveExercise: (from, to) =>
      changeDraft((draft, selected) => moveExerciseAt(draft, selected, from, to)),
    addSet: (exerciseIndex, kind) =>
      changeDraft((draft, selected) => addSetAt(draft, selected, exerciseIndex, kind)),
    updateSet: (exerciseIndex, setIndex, patch) =>
      changeDraft((draft, selected) =>
        updateSetAt(draft, selected, exerciseIndex, setIndex, patch),
      ),
    joinExercises: (indexes, kind) =>
      changeDraft((draft, selected) => joinExercisesAt(draft, selected, indexes, kind)),
    separateGroup: (key) => changeDraft((draft, selected) => separateGroupAt(draft, selected, key)),
    setGroupKind: (key, kind) =>
      changeDraft((draft, selected) => setGroupKindAt(draft, selected, key, kind)),
    setGroupMembers: (key, indexes) =>
      changeDraft((draft, selected) => setGroupMembersAt(draft, selected, key, indexes)),
    moveGroup: (key, toIndex) =>
      changeDraft((draft, selected) => moveGroupAt(draft, selected, key, toIndex)),
    replaceSet: (exerciseIndex, setIndex, set) =>
      changeDraft((draft, selected) => replaceSetAt(draft, selected, exerciseIndex, setIndex, set)),
    removeSet: (exerciseIndex, setIndex) =>
      changeDraft((draft, selected) => removeSetAt(draft, selected, exerciseIndex, setIndex)),
    save,
  };
}
