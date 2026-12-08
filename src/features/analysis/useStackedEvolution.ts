import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppState } from 'react-native';

import { inPeriod, type Period } from '@/domain/analysis/period';
import {
  ALL_PLACES_KEY,
  newestPlaceKey,
  placeChoices,
  sessionsAt,
  type PlaceChoice,
} from '@/domain/analysis/placeFilter';
import type { SliceWorkout } from '@/domain/analysis/slices';
import {
  stackedPoints,
  stackLabels,
  stackOrder,
  type StackedPoint,
  type StackKey,
} from '@/domain/analysis/stackedEvolution';
import { todayIsoDate } from '@/domain/dates';
import { reportError } from '@/errors/reportError';

import { useReloadOnWorkoutsChanged } from '../workout/useWorkout';

/** What a screen reads: what it is about (null when it no longer exists) and its workouts. */
export type StackedRead<T> = { subject: T | null; sessions: SliceWorkout[] };

export type StackedEvolution<T> = {
  /** Null when it does not exist (or the read failed, see `failed`). */
  subject: T | null;
  /** The read failed and was reported: the screen has nothing to show. */
  failed: boolean;
  period: Period;
  setPeriod(period: Period): void;
  /** The row of places of the period; empty: no row. */
  places: PlaceChoice[];
  /** The key shown: the one chosen (or given) while it is offered, else the newest workout's. */
  place: string;
  setPlace(key: string): void;
  /** The workouts in the period, at the place. */
  sessions: SliceWorkout[];
  /** In the period, at the place, oldest first. */
  points: StackedPoint[];
  /** The parts of the bars, the biggest in the points first. */
  order: StackKey[];
  /** The workout the chart shows; null when it was cleared. */
  selectedId: string | null;
  select(workoutId: string | null): void;
};

type Options = {
  by: 'group' | 'exercise';
  /** The place of the workout the screen was opened from, if it is offered. */
  initialPlace: string | null;
  /** The workout the screen was opened from: selected at first, if it is among the points. */
  initialWorkoutId: string | null;
  /** The day the period counts back from; without it, the day of the read. */
  today?: string;
  /** The screen named in the error log. */
  errorScreen: string;
};

type Read<T> = StackedRead<T> & { failed: boolean; today: string; error: unknown };

const NONE: SliceWorkout[] = [];

/**
 * The work of a routine or of a muscle group, workout by workout, split in parts (mockups 199 and
 * 200). Read as `useEvolution` reads: while rendering, again on focus, on `notifyWorkoutsChanged`
 * (while focused) and back to the front, but not right after the first render; a failed read is
 * reported once. `read` must keep its identity while what it reads stays the same.
 */
export function useStackedEvolution<T>(
  read: () => StackedRead<T>,
  { by, initialPlace, initialWorkoutId, today, errorScreen }: Options,
): StackedEvolution<T> {
  const [version, setVersion] = useState(0);

  const data = useMemo<Read<T>>(() => {
    void version;
    const day = today ?? todayIsoDate();
    try {
      return { ...read(), failed: false, today: day, error: null };
    } catch (error) {
      return { subject: null, sessions: NONE, failed: true, today: day, error };
    }
  }, [read, today, version]);

  useEffect(() => {
    if (data.failed) reportError(data.error, { screen: errorScreen, action: 'carregar evolução' });
  }, [data, errorScreen]);

  const reload = useCallback(() => setVersion((current) => current + 1), []);
  const focused = useRef(false);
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
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active' && focused.current) reload();
    });
    return () => subscription.remove();
  }, [reload]);

  const [period, setPeriodState] = useState<Period>('3m');
  const [placeChoice, setPlaceChoice] = useState<string | null>(initialPlace);
  // `undefined` is "the newest", `null` is "none".
  const [selection, setSelection] = useState<string | null | undefined>(
    initialWorkoutId ?? undefined,
  );

  const within = useCallback(
    (sessions: readonly SliceWorkout[], chosen: Period) =>
      sessions.filter((session) => inPeriod(session.date, chosen, data.today)),
    [data.today],
  );
  const everyPlaceInside = useMemo(
    () => within(data.sessions, period),
    [within, data.sessions, period],
  );
  const places = useMemo(() => placeChoices(everyPlaceInside), [everyPlaceInside]);
  const place =
    placeChoice !== null && places.some((choice) => choice.key === placeChoice)
      ? placeChoice
      : places.length > 0
        ? newestPlaceKey(everyPlaceInside)
        : ALL_PLACES_KEY;
  const inside = useMemo(() => sessionsAt(everyPlaceInside, place), [everyPlaceInside, place]);
  const points = useMemo(() => stackedPoints(inside, by), [inside, by]);
  const order = useMemo(() => stackOrder(points, stackLabels(inside, by)), [points, inside, by]);

  const newestId = points[points.length - 1]?.workoutId ?? null;
  const selectedId =
    selection === null
      ? null
      : selection !== undefined && points.some((point) => point.workoutId === selection)
        ? selection
        : newestId;

  const setPeriod = useCallback(
    (next: Period) => {
      setPeriodState(next);
      setSelection(undefined);
      setPlaceChoice((current) =>
        current !== null &&
        placeChoices(within(data.sessions, next)).some((choice) => choice.key === current)
          ? current
          : null,
      );
    },
    [within, data.sessions],
  );
  const setPlace = useCallback((next: string) => {
    setPlaceChoice(next);
    setSelection(undefined);
  }, []);

  return {
    subject: data.subject,
    failed: data.failed,
    period,
    setPeriod,
    places,
    place,
    setPlace,
    sessions: inside,
    points,
    order,
    selectedId,
    select: setSelection,
  };
}
