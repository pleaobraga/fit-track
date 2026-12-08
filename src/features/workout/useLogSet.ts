import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';

import { useDb } from '@/db/DbProvider';
import { setExerciseLoadType } from '@/db/repositories/exercises';
import { hasPlaceVariation } from '@/db/repositories/placeRoutines';
import { getLastTimes } from '@/db/repositories/workoutQueries';
import {
  addCompletedSet,
  completeSet,
  correctSet,
  removeSet,
  type SetValues,
} from '@/db/repositories/workouts';
import { dayColumnLabel, formatDayMonth, todayIsoDate } from '@/domain/dates';
import type { LoadType } from '@/domain/loadType';
import {
  clampSetSeconds,
  elapsedSeconds,
  MAX_SET_SECONDS,
  MIN_SET_SECONDS,
  type Measure,
} from '@/domain/measure';
import {
  lastTimeLine,
  type LastTimeLead,
  type LastTimeLine,
  type ValueDiff,
} from '@/domain/workouts/lastTimeLine';
import {
  lastTimeIn,
  lastTimeValues,
  prefillSeconds,
  prefillSet,
  setsIn,
  type LastTime,
  type PrefillInput,
} from '@/domain/workouts/prefill';
import { isDone } from '@/domain/workouts/progress';
import {
  buildSlots,
  initialSelection,
  selectNewAtEnd,
  selectSet,
  selectionKind,
  type Selection,
} from '@/domain/workouts/selection';
import type { SetKind, Workout, WorkoutExercise, WorkoutSet } from '@/domain/workouts/types';
import { reportError } from '@/errors/reportError';
import { useAttempt } from '@/errors/useAttempt';

import type { TimedStep } from './footAction';
import type { PlateBarItem } from './PlateBar';
import { notifyWorkoutsChanged, useWorkout } from './useWorkout';
import {
  startStopwatchStopGuard,
  startWriteCooldown,
  stopwatchStopGuardActive,
  writeCooldownActive,
} from './writeCooldown';

const SCREEN = 'Registrar série';
/** The key of the dashed plate that offers one more set. */
const ADD_KEY = 'add';
/** How often the screen draws again while the stopwatch runs. The time itself comes from the clock. */
const STOPWATCH_REDRAW_MS = 250;

/**
 * The wall clock in ms. A running stopwatch reads it on every draw on purpose: the time is the
 * clock's, so any draw after a locked phone shows the right number, whatever the draws counted.
 */
const readClock = (): number => Date.now();

export type LogSet = {
  workout: Workout | null;
  exercise: WorkoutExercise | null;
  items: PlateBarItem[]; // slots + the dashed plate, ready for PlateBar
  exerciseComplete: boolean; // every set done and no set chosen (view.selection === null)
  lastLabel: string | undefined; // "26/11"; undefined when there is no last time or the comparison is hidden
  todayLabel: string; // "hoje", or "24/11" when the workout is not today's; "hoje" while it is not loaded
  canToggleLast: boolean; // false when the exercise has no last time
  showLast: boolean; // screen state only: starts false on every exercise, never stored
  toggleLast(): void;
  kind: SetKind;
  ordinal: number;
  mode: 'record' | 'correct'; // 'correct' when the selected set is already done
  /** Of the card: a set to do in the exercise's type now; a done set as stored, or as switched in its correction. */
  loadType: LoadType;
  loadGrams: number | null;
  reps: number | null; // null when the set is measured by time
  measure: Measure; // of the selected set: as chosen on screen, else as stored, else the exercise's defaultMeasure
  seconds: number | null; // marked time; null until the stopwatch stops or a time is typed (a done set: as stored)
  prefillSeconds: number | null; // what "digitar o tempo" opens with: the last time's, else the planned
  stopwatch: { running: boolean; elapsedSeconds: number };
  lastTime: LastTimeLine; // the values on the card now (edits included) against the equivalent set last time
  /** How `value`, typed for `field` on the edit screen, would differ from the same one last time. */
  diffWith: (field: ValueDiff['field'], value: number | null) => ValueDiff | null;
  canConfirm: boolean;
  timedStep: TimedStep; // measure 'time' and no time marked: 'running' with the stopwatch on, else 'start'; otherwise 'fields'
  canRemove: boolean; // the exercise has more than one set
  selectedSetId: string | null; // the stored set the card is on; null for a tentative one
  pressItem(key: string): void;
  addSet(): void; // one more set at the end, as the dashed plate does
  setKind(kind: SetKind): void;
  /**
   * A set to do: the exercise takes `next` from now on (setExerciseLoadType, which only stores the type)
   * and the number on the card stays exactly as it is (nothing is halved or doubled; the person adjusts
   * it after if needed); no routine and no other set is touched. A done set under correction: only this
   * set, number unchanged, saved with "Salvar correção".
   */
  setLoadType(next: LoadType): void;
  setLoad(grams: number): void;
  setReps(reps: number): void;
  setMeasure(measure: Measure): void; // for the selected set only; drops a time marked and not saved
  setSeconds(seconds: number): void;
  startStopwatch(): void;
  stopStopwatch(): void; // marks clampSetSeconds(elapsed) as the time
  timeJustMarked(): boolean; // true for a moment after the stopwatch stops: the time ignores taps
  confirm(): void;
  removeSet(setId: string): void; // done or pending; nothing for an unknown set or when !canRemove
};

/** What the user changed in the card of one selection and has not saved yet. */
type Edits = {
  selectionKey: string;
  kind?: SetKind;
  /**
   * The type chosen on the card for a done set under correction, when it differs from the type the
   * set is stored with. A set to do has no such edit: its type is the exercise's.
   */
  loadType?: LoadType;
  loadGrams?: number;
  reps?: number;
  measure?: Measure;
  seconds?: number;
};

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
  /** When the stopwatch was started, in ms; null when it is not running. The time is worked out from it. */
  stopwatchStartedAt: number | null;
  /** Whether the workout was in progress when the stopwatch started (an ended one can be corrected). */
  stopwatchOnRunningWorkout: boolean;
};

const freshView = (scope: string): View => ({
  scope,
  selection: null,
  preferKind: undefined,
  showLast: false,
  edits: null,
  stopwatchStartedAt: null,
  stopwatchOnRunningWorkout: false,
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
  /** The first time of the exercise at this place, done at another place (or at none): read only when `anywhere` is null. */
  elsewhere: LastTime | null;
  /** The place of the workout has its own list of the variation: the planned values are the place's. */
  plannedAtPlace: boolean;
  error: unknown;
};

const NO_LAST: LastRead = {
  sameVariation: null,
  anywhere: null,
  elsewhere: null,
  plannedAtPlace: false,
  error: null,
};

export function useLogSet(workoutId: string, position: number): LogSet {
  const db = useDb();
  const attempt = useAttempt(SCREEN);
  const { workout } = useWorkout(workoutId);
  const exercise =
    workout && Number.isInteger(position) ? (workout.exercises[position] ?? null) : null;
  const sets = useMemo(() => exercise?.sets ?? [], [exercise]);

  // The exercise is part of the scope: a swap rewrites the same set rows, and the card of the old
  // exercise (what was adjusted, the measure chosen, the time, the stopwatch) must not carry over.
  const scope = `${workoutId}:${position}:${exercise?.exerciseId ?? ''}`;
  const [stored, setStored] = useState<View>(() => freshView(scope));
  // Another exercise (or workout) starts from nothing, and coming back to the first one does not
  // bring back what it had on.
  if (stored.scope !== scope) setStored(freshView(scope));
  const view = stored.scope === scope ? stored : freshView(scope);
  // Choosing another set drops what was adjusted on the previous one: it comes back as the prefill,
  // and a stopwatch that was running is cancelled with nothing written.
  const update = (patch: Partial<View>) =>
    setStored((previous) => ({
      ...(previous.scope === scope ? previous : freshView(scope)),
      ...('selection' in patch ? { edits: null, stopwatchStartedAt: null } : null),
      ...patch,
    }));

  // A paused workout has no stopwatch, nor one that was ended from somewhere else (the other
  // screens or the notification): the count is cancelled, and resuming does not bring it back.
  const paused =
    workout !== null &&
    (workout.pausedAt !== null ||
      (workout.status !== 'in_progress' && stored.stopwatchOnRunningWorkout));
  if (paused && stored.stopwatchStartedAt !== null) {
    setStored({ ...stored, stopwatchStartedAt: null });
  }
  const stopwatchStartedAt = paused ? null : view.stopwatchStartedAt;
  const stopwatchRunning = stopwatchStartedAt !== null;
  // The time shown is worked out from the clock on every draw (now minus the start), never counted
  // by draws: these only make the screen draw again, four times a second while it runs.
  const [, redraw] = useReducer((count: number) => count + 1, 0);
  useEffect(() => {
    if (!stopwatchRunning) return undefined;
    const timer = setInterval(redraw, STOPWATCH_REDRAW_MS);
    return () => clearInterval(timer);
  }, [stopwatchRunning]);

  // The comparison is hidden on every exercise, however the screen is reached again: opening
  // another exercise on top of this one and coming back does not bring it back on. Leaving the
  // screen with the stopwatch running cancels the count and writes nothing.
  useFocusEffect(
    useCallback(() => {
      setStored((previous) =>
        previous.scope === scope && previous.showLast ? { ...previous, showLast: false } : previous,
      );
      return () =>
        setStored((previous) =>
          previous.scope === scope && previous.stopwatchStartedAt !== null
            ? { ...previous, stopwatchStartedAt: null }
            : previous,
        );
    }, [scope]),
  );

  // The last time only changes with the exercise: workouts that are over do not change.
  const exerciseId = exercise?.exerciseId;
  const routineId = workout?.routineId;
  const variationIndex = workout?.variationIndex;
  const workoutDate = workout?.date;
  const workoutStartedAt = workout?.startedAt;
  // Changing the place of the workout changes the last time at once.
  const workoutPlaceId = workout?.placeId ?? null;
  const running = workout?.status === 'in_progress';
  const lastRead = useMemo((): LastRead => {
    if (exerciseId === undefined || routineId === undefined || variationIndex === undefined) {
      return NO_LAST;
    }
    try {
      const { sameVariation, anywhere, elsewhere } = getLastTimes(db, {
        exerciseId,
        routineId,
        variationIndex,
        excludeWorkoutId: workoutId,
        placeId: workoutPlaceId,
        // A finished workout opened to be corrected is compared with the one before it, not with
        // a newer one. The one in progress is the latest, so nothing bounds it.
        before:
          running || workoutDate === undefined || workoutStartedAt === undefined
            ? undefined
            : { date: workoutDate, startedAt: workoutStartedAt },
      });
      // The planned values the workout copied come from the place's own list when it has one.
      const plannedAtPlace = hasPlaceVariation(db, {
        routineId,
        variationIndex,
        placeId: workoutPlaceId,
      });
      return { sameVariation, anywhere, elsewhere, plannedAtPlace, error: null };
    } catch (error) {
      return { ...NO_LAST, error };
    }
  }, [
    db,
    exerciseId,
    routineId,
    variationIndex,
    workoutId,
    workoutPlaceId,
    running,
    workoutDate,
    workoutStartedAt,
  ]);
  useEffect(() => {
    if (lastRead.error !== null) {
      reportError(lastRead.error, { screen: SCREEN, action: 'ler a última vez' });
    }
  }, [lastRead]);
  // The comparison row shows the same variation when there is one, else the last time anywhere,
  // both at the place of the workout (none, for a workout without place): the first workout at a
  // place has no comparison.
  const last = lastRead.sameVariation ?? lastRead.anywhere;
  // With no last time the comparison cannot be turned off from the menu, so it goes off by itself
  // (the place of the workout can change with the screen open) and stays off when a last time
  // exists again: only the user turns it on.
  const showLast = view.showLast && last !== null;
  if (view.showLast && last === null && stored.scope === scope) {
    setStored({ ...stored, showLast: false });
  }
  const lastLabel = last && showLast ? formatDayMonth(last.startedAt) : undefined;
  const todayLabel = workoutDate ? dayColumnLabel(workoutDate, todayIsoDate()) : 'hoje';

  const selection = usableSelection(sets, view.selection, view.preferKind);
  const selectionKey = selectionKeyOf(selection);
  const selectedSet =
    selection.type === 'set' ? (sets.find((set) => set.id === selection.setId) ?? null) : null;
  const mode: LogSet['mode'] = selectedSet !== null && isDone(selectedSet) ? 'correct' : 'record';
  const edits = view.edits?.selectionKey === selectionKey ? view.edits : null;

  const storedKind = selectionKind(sets, selection);
  const kind = edits?.kind ?? storedKind;
  // Switching between warm-up and work updates the currently selected set in place (never jumps
  // to another set), so the plate bar previews the new kind and ordinals immediately.
  const effectiveSets =
    edits?.kind !== undefined && selection.type === 'set'
      ? sets.map((set) => (set.id === selection.setId ? { ...set, kind } : set))
      : sets;
  const effectiveSelection: Selection =
    edits?.kind !== undefined && selection.type === 'tentative'
      ? { ...selection, kind }
      : selection;
  const slots = buildSlots(effectiveSets, effectiveSelection);
  const current = slots.find((slot) => slot.current);
  const ordinal = current?.ordinal ?? 1;

  // The measure the set is stored with, or the exercise's for a set not stored yet; the one chosen
  // on screen replaces it for this set only.
  const storedMeasure: Measure = selectedSet?.measure ?? exercise?.defaultMeasure ?? 'reps';
  const measure = edits?.measure ?? storedMeasure;

  // A set to do is written in the exercise's type, a done one as stored or as switched in its
  // correction.
  const exerciseLoadType: LoadType = exercise?.defaultLoadType ?? 'total';
  const loadType: LoadType =
    mode === 'correct' && selectedSet
      ? (edits?.loadType ?? selectedSet.loadType)
      : exerciseLoadType;

  // A set to do starts from what the plan and the last time say; a done one from what is stored.
  // The numbers are written in the type of the card; the planned load is a number nobody converts,
  // and means the type of the card. When a pending set's kind is switched in place, fall back to
  // the first pending planned set of that kind if history and today have nothing to prefill.
  const plannedSource =
    selection.type === 'set'
      ? kind === storedKind
        ? selectedSet
        : (sets.find((set) => set.kind === kind && !isDone(set)) ?? null)
      : null;
  const prefillInput: PrefillInput = {
    sets: setsIn(sets, loadType),
    kind,
    ordinal,
    planned: {
      loadGrams: plannedSource?.plannedLoadGrams ?? null,
      reps: plannedSource?.plannedReps ?? null,
      seconds: plannedSource?.plannedSeconds ?? null,
    },
    lastSameVariation: lastTimeIn(lastRead.sameVariation, loadType),
    lastAnywhere: lastTimeIn(lastRead.anywhere, loadType),
    lastElsewhere: lastTimeIn(lastRead.elsewhere, loadType),
    plannedAtPlace: lastRead.plannedAtPlace,
  };
  const prefilled = prefillSet(prefillInput);
  const base =
    mode === 'correct' && selectedSet
      ? {
          loadGrams: selectedSet.loadGrams,
          // A done timed set corrected to repetitions has none stored: it offers the prefilled ones.
          reps: selectedSet.measure === 'reps' ? selectedSet.reps : prefilled.reps,
        }
      : prefilled;
  // A timed set that nothing gives a load to is body weight (0), so a plank can be concluded
  // without touching the load; a load the plan or the last time gives is kept.
  const loadGrams =
    edits?.loadGrams ?? (measure === 'time' ? (base.loadGrams ?? 0) : base.loadGrams);
  const reps = measure === 'reps' ? (edits?.reps ?? base.reps) : null;
  // The time is never prefilled: it is measured on the spot. A done timed set shows what it was.
  const storedSeconds = mode === 'correct' ? (selectedSet?.seconds ?? null) : null;
  const seconds = measure === 'time' ? (edits?.seconds ?? storedSeconds) : null;
  const secondsToType = prefillSeconds(prefillInput);

  // Nothing is saved while the stopwatch runs: the time is not marked yet.
  const canSave = (
    load: number | null,
    repetitions: number | null,
    markedSeconds: number | null,
  ): boolean => {
    if (load === null || stopwatchRunning) return false;
    const number = measure === 'time' ? markedSeconds : repetitions;
    const valid =
      number !== null &&
      (measure === 'time' ? number >= MIN_SET_SECONDS && number <= MAX_SET_SECONDS : number >= 1);
    if (!valid) return false;
    if (mode === 'record') return true;
    return (
      selectedSet !== null &&
      (kind !== selectedSet.kind ||
        measure !== selectedSet.measure ||
        loadType !== selectedSet.loadType ||
        load !== selectedSet.loadGrams ||
        (measure === 'time'
          ? markedSeconds !== selectedSet.seconds
          : repetitions !== selectedSet.reps))
    );
  };
  const canConfirm = canSave(loadGrams, reps, seconds);
  const canRemove = sets.length > 1;
  // The step of a timed set: its time is not marked until the stopwatch stops or a time is typed.
  const timedStep: TimedStep =
    measure === 'time' && seconds === null ? (stopwatchRunning ? 'running' : 'start') : 'fields';

  const lastValues = lastTimeValues(slots, last);
  // The line reads the last time here; the first workout at a place reads the one done elsewhere,
  // as a reference with no arrows.
  const lineLead: LastTimeLead =
    last === null && lastRead.elsewhere !== null ? 'elsewhere' : 'here';
  const lineValues = lineLead === 'here' ? lastValues : lastTimeValues(slots, lastRead.elsewhere);
  // The set of the turn against the same set of the last time, whatever the card shows now.
  const currentLast = current ? (lineValues[slots.indexOf(current)] ?? null) : null;
  const lastTimeFor = (
    load: number | null,
    repetitions: number | null,
    markedSeconds: number | null,
  ) =>
    lastTimeLine(
      {
        measure,
        loadType,
        loadGrams: load,
        reps: measure === 'reps' ? repetitions : null,
        seconds: measure === 'time' ? markedSeconds : null,
      },
      currentLast,
      lineLead,
    );
  // Every set done and none chosen: the screen opens, or comes back after the last set, with
  // nothing to do. The provisional set that `initialSelection` puts at the end is no plate then.
  const exerciseComplete =
    view.selection === null && sets.length > 0 && sets.every((set) => isDone(set));
  const items: PlateBarItem[] = slots.map((slot, index) => {
    const set = slot.setId === null ? null : (sets.find((item) => item.id === slot.setId) ?? null);
    const doneSet = set !== null && isDone(set) ? set : null;
    return {
      key: slot.key,
      kind: slot.kind,
      state: slot.state,
      current: slot.current,
      // The set of the turn is headed by the measure chosen on screen; the others by the one they
      // were stored with, and a set not stored yet by the exercise's own.
      measure: slot.current ? measure : (set?.measure ?? exercise?.defaultMeasure ?? 'reps'),
      label: slot.label,
      // A stored set, done or not, may be removed unless it is the only one of the exercise.
      removable: slot.setId !== null && canRemove,
      today: doneSet
        ? {
            // As recorded: the table turns every load into the total by its type.
            loadType: doneSet.loadType,
            loadGrams: doneSet.loadGrams,
            reps: doneSet.reps,
            seconds: doneSet.seconds,
          }
        : slot.current
          ? 'now'
          : null,
      last: lastValues[index] ?? 'none',
    };
  });
  if (exerciseComplete) {
    const tentativeAt = items.findIndex((item) => item.key === 'tentative');
    if (tentativeAt !== -1) items.splice(tentativeAt, 1);
  }
  // The dashed plate follows the last one, unless the set of the turn already is that extra set.
  const tentativeAtEnd = selection.type === 'tentative' && selection.index >= sets.length;
  if (!tentativeAtEnd || exerciseComplete) {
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

  // One more set at the end. Written to the selection directly, not through `choose`: in the
  // complete state the provisional selection is already this very set, and `choose` would do
  // nothing, leaving `view.selection` null and the state as it was.
  const addSet = () => update({ selection: selectNewAtEnd(sets, kind) });

  const edit = (patch: Omit<Edits, 'selectionKey'>) =>
    update({ edits: { ...edits, selectionKey, ...patch } });

  return {
    workout,
    exercise,
    items,
    exerciseComplete,
    lastLabel,
    todayLabel,
    canToggleLast: last !== null,
    showLast,
    toggleLast: () => update({ showLast: !showLast }),
    kind,
    ordinal,
    mode,
    loadType,
    loadGrams,
    reps,
    measure,
    seconds,
    prefillSeconds: secondsToType,
    stopwatch: {
      running: stopwatchRunning,
      elapsedSeconds:
        stopwatchStartedAt === null ? 0 : elapsedSeconds(stopwatchStartedAt, readClock()),
    },
    lastTime: lastTimeFor(loadGrams, reps, seconds),
    diffWith: (field, value) =>
      lastTimeFor(
        field === 'load' ? value : loadGrams,
        field === 'reps' ? value : reps,
        field === 'seconds' ? value : seconds,
      ).diffs.find((diff) => diff.field === field) ?? null,
    canConfirm,
    timedStep,
    canRemove,
    selectedSetId: selectedSet?.id ?? null,
    addSet,
    pressItem: (key) => {
      if (key === ADD_KEY) {
        addSet();
        return;
      }
      const slot = slots.find((item) => item.key === key);
      if (!slot?.setId) return;
      // The done set under correction pressed again: back to the set of the turn, dropping what
      // was adjusted. A pending set already chosen stays as it is.
      if (mode === 'correct' && selection.type === 'set' && selection.setId === slot.setId) {
        update({ selection: null });
        return;
      }
      choose(selectSet(slot.setId));
    },
    setKind: (next) => {
      if (next === kind) return;
      edit({ kind: next === storedKind ? undefined : next });
    },
    setLoadType: (next) => {
      if (next === loadType) return;
      if (mode === 'correct' && selectedSet) {
        edit({ loadType: next === selectedSet.loadType ? undefined : next });
        return;
      }
      if (!exercise) return;
      // Not through `run`: it goes back to the set of the turn and drops what was adjusted, and the
      // selection must stay where it is with the same number on the card.
      if (
        !attempt('trocar o tipo de carga', () => setExerciseLoadType(db, exercise.exerciseId, next))
      ) {
        return;
      }
      // The number on the card stays as it is, typed, stepped or filled in: it is pinned as an
      // edit, or the card would read the prefill again, converted to the new type.
      if (loadGrams !== null) edit({ loadGrams });
      notifyWorkoutsChanged();
    },
    setLoad: (grams) => edit({ loadGrams: grams }),
    setReps: (next) => edit({ reps: next }),
    // The choice is for this set only. Going to time opens at the stopwatch, and going back to
    // repetitions gives back the number that came filled in: a time marked is dropped either way.
    setMeasure: (next) => {
      if (next === measure) return;
      update({
        edits: {
          ...edits,
          selectionKey,
          measure: next === storedMeasure ? undefined : next,
          seconds: undefined,
        },
        stopwatchStartedAt: null,
      });
    },
    setSeconds: (next) => edit({ seconds: next }),
    startStopwatch: () => {
      // The card only offers the stopwatch before a time is marked.
      if (measure !== 'time' || stopwatchRunning || seconds !== null) return;
      update({ stopwatchStartedAt: readClock(), stopwatchOnRunningWorkout: running });
    },
    timeJustMarked: stopwatchStopGuardActive,
    stopStopwatch: () => {
      if (stopwatchStartedAt === null) return;
      startStopwatchStopGuard();
      update({
        stopwatchStartedAt: null,
        edits: {
          ...edits,
          selectionKey,
          seconds: clampSetSeconds(elapsedSeconds(stopwatchStartedAt, readClock())),
        },
      });
    },
    confirm: () => {
      if (!canConfirm || !exercise || loadGrams === null) return;
      let values: SetValues;
      if (measure === 'time') {
        if (seconds === null) return;
        values = { kind, measure: 'time', loadType, loadGrams, seconds };
      } else {
        if (reps === null) return;
        values = { kind, measure: 'reps', loadType, loadGrams, reps };
      }
      run(
        mode === 'correct' ? 'corrigir série' : 'concluir série',
        () => {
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
    removeSet: (setId) => {
      if (!canRemove || !sets.some((set) => set.id === setId)) return;
      run('remover série', () => removeSet(db, setId));
    },
  };
}
