import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { useDb } from '@/db/DbProvider';
import { getLastTimes } from '@/db/repositories/workoutQueries';
import {
  addCompletedSet,
  completeSet,
  correctSet,
  removeSet,
  uncompleteSet,
} from '@/db/repositories/workouts';
import { formatDayMonth } from '@/domain/dates';
import { lastTimeLine, type LastTimeLine } from '@/domain/workouts/lastTimeLine';
import { lastTimeValues, prefillSet, type LastTime } from '@/domain/workouts/prefill';
import { isDone } from '@/domain/workouts/progress';
import {
  buildSlots,
  initialSelection,
  selectKind,
  selectNewAtEnd,
  selectSet,
  selectionKind,
  type Selection,
} from '@/domain/workouts/selection';
import type { SetKind, Workout, WorkoutExercise, WorkoutSet } from '@/domain/workouts/types';
import { reportError } from '@/errors/reportError';
import { useAttempt } from '@/errors/useAttempt';

import type { PlateBarItem } from './PlateBar';
import { notifyWorkoutsChanged, useWorkout } from './useWorkout';
import { startWriteCooldown, writeCooldownActive } from './writeCooldown';

const SCREEN = 'Registrar série';
/** The key of the dashed plate that offers one more set. */
const ADD_KEY = 'add';

/** Numbers that are on the number pad and not yet on the card, to use in place of the card's. */
export type PadOverride = { loadGrams?: number; reps?: number };

export type LogSet = {
  workout: Workout | null;
  exercise: WorkoutExercise | null;
  items: PlateBarItem[]; // slots + the dashed plate, ready for PlateBar
  lastLabel: string | undefined; // "26/11"; undefined when there is no last time or the comparison is hidden
  canToggleLast: boolean; // false when the exercise has no last time
  showLast: boolean; // screen state only: starts false on every exercise, never stored
  toggleLast(): void;
  kind: SetKind;
  ordinal: number;
  mode: 'record' | 'correct'; // 'correct' when the selected set is already done
  loadGrams: number | null;
  reps: number | null;
  lastTime: LastTimeLine; // the values on the card now (edits included) against the equivalent set last time
  lastTimeWith(override: PadOverride): LastTimeLine; // the same, as if the override were on the card
  canConfirm: boolean;
  canConfirmWith(override: PadOverride): boolean; // the same, as if the override were on the card
  menu: 'uncomplete' | 'remove' | null; // which action the three-dots menu offers
  pressItem(key: string): void;
  setKind(kind: SetKind): void;
  setLoad(grams: number): void;
  setReps(reps: number): void;
  confirm(override?: PadOverride): void; // the override is what the number pad had open
  uncomplete(): void;
  remove(): void;
};

/** What the user changed in the card of one selection and has not saved yet. */
type Edits = { selectionKey: string; kind?: SetKind; loadGrams?: number; reps?: number };

/**
 * Everything that lives only on the screen, for one exercise of one workout. `selection` null
 * means "the set of the turn", worked out from the workout each time it is drawn.
 */
type View = {
  scope: string;
  selection: Selection | null;
  preferKind: SetKind | undefined;
  showLast: boolean;
  edits: Edits | null;
};

const freshView = (scope: string): View => ({
  scope,
  selection: null,
  preferKind: undefined,
  showLast: false,
  edits: null,
});

function selectionKeyOf(selection: Selection): string {
  return selection.type === 'set'
    ? selection.setId
    : `tentative:${selection.kind}:${selection.index}`;
}

/**
 * The selection when it still makes sense for these sets. The selection helpers throw on a set
 * that is no longer in the list, so a stale one is dropped before anything uses it.
 */
function usableSelection(
  sets: WorkoutSet[],
  selection: Selection | null,
  preferKind?: SetKind,
): Selection {
  if (selection === null) return initialSelection(sets, preferKind);
  if (selection.type === 'set') {
    return sets.some((set) => set.id === selection.setId)
      ? selection
      : initialSelection(sets, preferKind);
  }
  return selection.index > sets.length ? { ...selection, index: sets.length } : selection;
}

type LastRead = {
  sameVariation: LastTime | null;
  anywhere: LastTime | null;
  error: unknown;
};

const NO_LAST: LastRead = { sameVariation: null, anywhere: null, error: null };

export function useLogSet(workoutId: string, position: number): LogSet {
  const db = useDb();
  const attempt = useAttempt(SCREEN);
  const { workout } = useWorkout(workoutId);
  const exercise =
    workout && Number.isInteger(position) ? (workout.exercises[position] ?? null) : null;
  const sets = useMemo(() => exercise?.sets ?? [], [exercise]);

  const scope = `${workoutId}:${position}`;
  const [stored, setStored] = useState<View>(() => freshView(scope));
  // Another exercise (or workout) starts from nothing, and coming back to the first one does not
  // bring back what it had on.
  if (stored.scope !== scope) setStored(freshView(scope));
  const view = stored.scope === scope ? stored : freshView(scope);
  // Choosing another set drops what was adjusted on the previous one: it comes back as the prefill.
  const update = (patch: Partial<View>) =>
    setStored((previous) => ({
      ...(previous.scope === scope ? previous : freshView(scope)),
      ...('selection' in patch ? { edits: null } : null),
      ...patch,
    }));

  // The comparison is hidden on every exercise, however the screen is reached again: opening
  // another exercise on top of this one and coming back does not bring it back on.
  useFocusEffect(
    useCallback(() => {
      setStored((previous) =>
        previous.scope === scope && previous.showLast ? { ...previous, showLast: false } : previous,
      );
    }, [scope]),
  );

  // The last time only changes with the exercise: workouts that are over do not change.
  const exerciseId = exercise?.exerciseId;
  const routineId = workout?.routineId;
  const variationIndex = workout?.variationIndex;
  const workoutDate = workout?.date;
  const workoutStartedAt = workout?.startedAt;
  const running = workout?.status === 'in_progress';
  const lastRead = useMemo((): LastRead => {
    if (exerciseId === undefined || routineId === undefined || variationIndex === undefined) {
      return NO_LAST;
    }
    try {
      const { sameVariation, anywhere } = getLastTimes(db, {
        exerciseId,
        routineId,
        variationIndex,
        excludeWorkoutId: workoutId,
        // A finished workout opened to be corrected is compared with the one before it, not with
        // a newer one. The one in progress is the latest, so nothing bounds it.
        before:
          running || workoutDate === undefined || workoutStartedAt === undefined
            ? undefined
            : { date: workoutDate, startedAt: workoutStartedAt },
      });
      return { sameVariation, anywhere, error: null };
    } catch (error) {
      return { ...NO_LAST, error };
    }
  }, [
    db,
    exerciseId,
    routineId,
    variationIndex,
    workoutId,
    running,
    workoutDate,
    workoutStartedAt,
  ]);
  useEffect(() => {
    if (lastRead.error !== null) {
      reportError(lastRead.error, { screen: SCREEN, action: 'ler a última vez' });
    }
  }, [lastRead]);
  // The comparison row shows the same variation when there is one, else the last time anywhere.
  const last = lastRead.sameVariation ?? lastRead.anywhere;
  const lastLabel = last && view.showLast ? formatDayMonth(last.startedAt) : undefined;

  const selection = usableSelection(sets, view.selection, view.preferKind);
  const selectionKey = selectionKeyOf(selection);
  const slots = buildSlots(sets, selection);
  const current = slots.find((slot) => slot.current);
  const selectedSet =
    selection.type === 'set' ? (sets.find((set) => set.id === selection.setId) ?? null) : null;
  const mode: LogSet['mode'] = selectedSet !== null && isDone(selectedSet) ? 'correct' : 'record';
  const edits = view.edits?.selectionKey === selectionKey ? view.edits : null;

  const storedKind = selectionKind(sets, selection);
  const kind = mode === 'correct' ? (edits?.kind ?? storedKind) : storedKind;
  const ordinal = current?.ordinal ?? 1;

  // A set to do starts from what the plan and the last time say; a done one from what is stored.
  const base =
    mode === 'correct' && selectedSet
      ? { loadGrams: selectedSet.loadGrams, reps: selectedSet.reps }
      : prefillSet({
          sets,
          kind: storedKind,
          ordinal,
          planned: {
            loadGrams: selectedSet?.plannedLoadGrams ?? null,
            reps: selectedSet?.plannedReps ?? null,
            seconds: selectedSet?.plannedSeconds ?? null,
          },
          lastSameVariation: lastRead.sameVariation,
          lastAnywhere: lastRead.anywhere,
        });
  const loadGrams = edits?.loadGrams ?? base.loadGrams;
  const reps = edits?.reps ?? base.reps;

  const canSave = (load: number | null, repetitions: number | null): boolean =>
    load !== null &&
    repetitions !== null &&
    repetitions >= 1 &&
    (mode === 'record' ||
      (selectedSet !== null &&
        (kind !== selectedSet.kind ||
          load !== selectedSet.loadGrams ||
          repetitions !== selectedSet.reps)));
  const canConfirm = canSave(loadGrams, reps);

  const lastValues = lastTimeValues(slots, last);
  // The set of the turn against the same set of the last time, whatever the card shows now.
  const currentLast = current ? (lastValues[slots.indexOf(current)] ?? null) : null;
  const lastTimeFor = (load: number | null, repetitions: number | null) =>
    lastTimeLine(
      { measure: 'reps', loadGrams: load, reps: repetitions, seconds: null },
      currentLast,
    );
  const items: PlateBarItem[] = slots.map((slot, index) => {
    const set = slot.setId === null ? null : (sets.find((item) => item.id === slot.setId) ?? null);
    const doneSet = set !== null && isDone(set) ? set : null;
    return {
      key: slot.key,
      kind: slot.kind,
      state: slot.state,
      current: slot.current,
      // The measure the set was stored with; a set not yet stored comes with the exercise's own.
      measure: set?.measure ?? exercise?.defaultMeasure ?? 'reps',
      label: slot.label,
      today: doneSet
        ? { loadGrams: doneSet.loadGrams, reps: doneSet.reps, seconds: doneSet.seconds }
        : slot.current
          ? 'now'
          : null,
      last: lastValues[index] ?? 'none',
    };
  });
  // The dashed plate follows the last one, unless the set of the turn already is that extra set.
  const tentativeAtEnd = selection.type === 'tentative' && selection.index >= sets.length;
  if (!tentativeAtEnd) {
    items.push({
      key: ADD_KEY,
      kind,
      state: 'add',
      current: false,
      measure: exercise?.defaultMeasure ?? 'reps',
      label: 'série',
    });
  }

  // Set while an action is in progress, cleared after the screen draws again: a second tap that
  // arrives before that would act on the same set again. The write is fast and the screen draws
  // again within a human double tap, so after a write that went through the cooldown goes on
  // ignoring taps: the second one would land on the next set, filled but never confirmed.
  const busy = useRef(false);
  useEffect(() => {
    busy.current = false;
  });

  const run = (action: string, work: () => void, after: Partial<View> = {}) => {
    if (busy.current || writeCooldownActive()) return;
    busy.current = true;
    if (!attempt(action, work)) {
      busy.current = false;
      return;
    }
    startWriteCooldown();
    update({ selection: null, edits: null, ...after });
    notifyWorkoutsChanged();
  };

  // Choosing the set that is already chosen changes nothing, so what was adjusted stays.
  const choose = (next: Selection) => {
    if (selectionKeyOf(next) !== selectionKey) update({ selection: next });
  };

  const edit = (patch: Omit<Edits, 'selectionKey'>) =>
    update({ edits: { ...edits, selectionKey, ...patch } });

  return {
    workout,
    exercise,
    items,
    lastLabel,
    canToggleLast: last !== null,
    showLast: view.showLast,
    toggleLast: () => update({ showLast: !view.showLast }),
    kind,
    ordinal,
    mode,
    loadGrams,
    reps,
    lastTime: lastTimeFor(loadGrams, reps),
    lastTimeWith: (override) => lastTimeFor(override.loadGrams ?? loadGrams, override.reps ?? reps),
    canConfirm,
    canConfirmWith: (override) => canSave(override.loadGrams ?? loadGrams, override.reps ?? reps),
    menu: selectedSet === null ? null : mode === 'correct' ? 'uncomplete' : 'remove',
    pressItem: (key) => {
      if (key === ADD_KEY) {
        choose(selectNewAtEnd(sets, kind));
        return;
      }
      const slot = slots.find((item) => item.key === key);
      if (slot?.setId) choose(selectSet(slot.setId));
    },
    setKind: (next) => {
      if (mode === 'correct') {
        edit({ kind: next === selectedSet?.kind ? undefined : next });
      } else {
        choose(selectKind(sets, selection, next));
      }
    },
    setLoad: (grams) => edit({ loadGrams: grams }),
    setReps: (next) => edit({ reps: next }),
    confirm: (override = {}) => {
      const confirmedLoad = override.loadGrams ?? loadGrams;
      const confirmedReps = override.reps ?? reps;
      if (!canSave(confirmedLoad, confirmedReps) || !exercise) return;
      if (confirmedLoad === null || confirmedReps === null) return;
      run(
        mode === 'correct' ? 'corrigir série' : 'concluir série',
        () => {
          const values = { kind, loadGrams: confirmedLoad, reps: confirmedReps };
          if (selection.type === 'tentative') {
            addCompletedSet(db, exercise.id, { ...values, index: selection.index });
          } else if (mode === 'correct') {
            correctSet(db, selection.setId, values);
          } else {
            completeSet(db, selection.setId, values);
          }
        },
        { preferKind: kind },
      );
    },
    uncomplete: () => {
      if (selectedSet === null || mode !== 'correct') return;
      run('desfazer série', () => uncompleteSet(db, selectedSet.id));
    },
    remove: () => {
      if (selectedSet === null || mode !== 'record') return;
      run('remover série', () => removeSet(db, selectedSet.id));
    },
  };
}
