import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppState } from 'react-native';

import { useDb } from '@/db/DbProvider';
import { listExerciseSessions } from '@/db/repositories/analysisQueries';
import { getExercise } from '@/db/repositories/exercises';
import type { CompareMode } from '@/domain/analysis/comparison';
import {
  evolutionPoints,
  measuresIn,
  type EvolutionPoint,
  type ExerciseSession,
} from '@/domain/analysis/evolution';
import { inPeriod, type Period } from '@/domain/analysis/period';
import {
  ALL_PLACES_KEY,
  newestPlaceKey,
  placeChoices,
  sessionsAt,
  type PlaceChoice,
} from '@/domain/analysis/placeFilter';
import { usualPosition } from '@/domain/analysis/position';
import { todayIsoDate } from '@/domain/dates';
import type { LoadType } from '@/domain/loadType';
import type { Measure } from '@/domain/measure';
import { reportError } from '@/errors/reportError';

import { useReloadOnWorkoutsChanged } from '../workout/useWorkout';
import type { EvolutionView } from './ViewSwitch';

export type Evolution = {
  /** Null when there is no such exercise (or the read failed, see `failed`). */
  exercise: {
    id: string;
    name: string;
    groupName: string;
    measure: Measure;
    loadType: LoadType;
  } | null;
  /** The read failed and was reported: the screen has nothing to show. */
  failed: boolean;
  /** Every ended workout with the exercise at the place shown, oldest first, whatever the period. */
  sessions: ExerciseSession[];
  /** The yyyy-mm-dd the period counts back from. */
  today: string;
  period: Period;
  setPeriod(period: Period): void;
  /** The row of places; empty: no row. Built from the sessions in the period. */
  places: PlaceChoice[];
  /**
   * The key shown: the one chosen while it is in `places`; else the row's first (the place of the
   * newest session of the period); ALL_PLACES_KEY with no row.
   */
  place: string;
  setPlace(key: string): void;
  /** The measures with work sets in the period; two of them show the measure choice. */
  measures: Measure[];
  measure: Measure;
  setMeasure(measure: Measure): void;
  /** In the period, for the measure, oldest first. */
  points: EvolutionPoint[];
  /** The most frequent position among the points. */
  usual: number | null;
  /** The workout both views mark; null when there is none (or it was cleared). */
  selectedId: string | null;
  select(workoutId: string | null): void;
  view: EvolutionView;
  setView(view: EvolutionView): void;
  /** What the numbers view compares each workout with; it lives as long as the screen does. */
  compare: CompareMode;
  setCompare(mode: CompareMode): void;
};

type Read = Pick<Evolution, 'exercise' | 'failed' | 'sessions' | 'today'> & { error: unknown };

const NONE: ExerciseSession[] = [];

/**
 * The evolution of one exercise: its ended workouts, seen through a period and a measure. The
 * sessions are read once (while rendering, so no render pairs them with another read's state); the
 * period, the measure and the selection only pick from them. It is read again on focus and on
 * `notifyWorkoutsChanged` (while focused) and when the app comes back to the front (so `today`
 * follows midnight), but not right after the first render, which has just read it. A failed read
 * is reported once and leaves nothing to show.
 *
 * The sessions are seen at one place (`place`, see `placeFilter`): the sessions, the period's, the
 * measures, the points and the selection all follow it, so every view of the screen does.
 *
 * `today` is the day the period counts back from; without it, the day the exercise was read on.
 */
export function useEvolution(exerciseId: string, today?: string): Evolution {
  const db = useDb();
  // Bumped to read again.
  const [version, setVersion] = useState(0);

  const read = useMemo<Read>(() => {
    void version;
    const day = today ?? todayIsoDate();
    try {
      const detail = getExercise(db, exerciseId);
      if (detail === null) {
        return { exercise: null, failed: false, sessions: NONE, today: day, error: null };
      }
      return {
        exercise: {
          id: detail.id,
          name: detail.name,
          groupName: detail.group.name,
          measure: detail.measure,
          loadType: detail.loadType,
        },
        failed: false,
        sessions: listExerciseSessions(db, exerciseId),
        today: day,
        error: null,
      };
    } catch (error) {
      return { exercise: null, failed: true, sessions: NONE, today: day, error };
    }
  }, [db, exerciseId, today, version]);

  useEffect(() => {
    if (read.failed) {
      reportError(read.error, { screen: 'Evolução', action: 'carregar evolução' });
    }
  }, [read]);

  const reload = useCallback(() => setVersion((current) => current + 1), []);

  // A change announced while another screen is on top (every set recorded) only matters once this
  // one is back: it reads on focus anyway, so until then the announcement is left alone.
  const focused = useRef(false);
  // The first focus comes with the mount, which has just read the exercise.
  const justRead = useRef(true);
  useFocusEffect(
    useCallback(() => {
      focused.current = true;
      if (justRead.current) justRead.current = false;
      else reload();
      return () => {
        focused.current = false;
      };
    }, [reload]),
  );
  useReloadOnWorkoutsChanged(
    useCallback(() => {
      if (focused.current) reload();
    }, [reload]),
  );
  // Back to the front after a while (maybe past midnight): "today" is read again. A screen that
  // is not on top reads on focus anyway.
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active' && focused.current) reload();
    });
    return () => subscription.remove();
  }, [reload]);

  const [period, setPeriodState] = useState<Period>('3m');
  const [view, setView] = useState<EvolutionView>('charts');
  const [compare, setCompare] = useState<CompareMode>('previous');
  // What the person chose; `undefined` is "the latest workout", `null` is "none".
  const [measureChoice, setMeasureChoice] = useState<Measure | null>(null);
  const [selection, setSelection] = useState<string | null | undefined>(undefined);

  // What the person chose in the row of places; null until they choose.
  const [placeChoice, setPlaceChoice] = useState<string | null>(null);

  const inPeriodSessions = useCallback(
    (from: readonly ExerciseSession[], within: Period) =>
      from.filter((session) => inPeriod(session.date, within, read.today)),
    [read.today],
  );
  const everyPlaceInside = useMemo(
    () => inPeriodSessions(read.sessions, period),
    [inPeriodSessions, read.sessions, period],
  );
  const places = useMemo(() => placeChoices(everyPlaceInside), [everyPlaceInside]);
  const place =
    placeChoice !== null && places.some((choice) => choice.key === placeChoice)
      ? placeChoice
      : places.length > 0
        ? newestPlaceKey(everyPlaceInside)
        : ALL_PLACES_KEY;
  const placeSessions = useMemo(() => sessionsAt(read.sessions, place), [read.sessions, place]);
  const inside = useMemo(() => sessionsAt(everyPlaceInside, place), [everyPlaceInside, place]);
  const measures = useMemo(() => measuresIn(inside), [inside]);
  const registered = read.exercise?.measure ?? 'reps';
  const measure: Measure =
    measureChoice !== null && measures.includes(measureChoice)
      ? measureChoice
      : measures.includes(registered)
        ? registered
        : (measures[0] ?? registered);
  const loadType = read.exercise?.loadType ?? 'total';
  const points = useMemo(
    () => evolutionPoints(inside, measure, loadType),
    [inside, measure, loadType],
  );
  const usual = useMemo(() => usualPosition(points.map((point) => point.position)), [points]);

  const latestId = points[points.length - 1]?.workoutId ?? null;
  // A workout that is no longer among the points (the data changed under it) is no selection.
  const selectedId =
    selection === null
      ? null
      : selection !== undefined && points.some((point) => point.workoutId === selection)
        ? selection
        : latestId;

  const setPeriod = useCallback(
    (next: Period) => {
      setPeriodState(next);
      setSelection(undefined);
      // A place that is not in the row of the new period is forgotten, not kept for a way back.
      setPlaceChoice((current) =>
        current !== null &&
        placeChoices(inPeriodSessions(read.sessions, next)).some((choice) => choice.key === current)
          ? current
          : null,
      );
    },
    [inPeriodSessions, read.sessions],
  );
  const setPlace = useCallback((next: string) => {
    setPlaceChoice(next);
    setSelection(undefined);
  }, []);
  const setMeasure = useCallback((next: Measure) => {
    setMeasureChoice(next);
    setSelection(undefined);
  }, []);

  return {
    exercise: read.exercise,
    failed: read.failed,
    sessions: placeSessions,
    today: read.today,
    period,
    setPeriod,
    places,
    place,
    setPlace,
    measures,
    measure,
    setMeasure,
    points,
    usual,
    selectedId,
    select: setSelection,
    view,
    setView,
    compare,
    setCompare,
  };
}
