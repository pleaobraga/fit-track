import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppState } from 'react-native';

import { useDb } from '@/db/DbProvider';
import { listWorkSetsBetween } from '@/db/repositories/analysisQueries';
import { previousWeekRange, weekEnd } from '@/domain/analysis/week';
import { weekVolume, type WeekVolume } from '@/domain/analysis/weekVolume';
import { todayIsoDate } from '@/domain/dates';
import { mondayOf } from '@/domain/planning/calendar';
import { reportError } from '@/errors/reportError';

import { useReloadOnWorkoutsChanged } from '../workout/useWorkout';

export type WeekVolumeRead = {
  /** The Monday of the week shown: the one chosen, or the week of `today` when none is. */
  monday: string;
  /** Today, taken with the read: a focus after midnight on Sunday moves "esta semana" on. */
  today: string;
  /** True when the week before is compared only up to the same weekday; false for the whole week. */
  sameWeekday: boolean;
  /** Null when the read failed; it was reported. */
  volume: WeekVolume | null;
};

type Read = WeekVolumeRead & { error: unknown };

/**
 * The week and the one before it (up to the same weekday while the week of today is on), read while rendering (no blank frame, no loading state), again
 * on focus and on `notifyWorkoutsChanged` while focused and when the app comes back to the front
 * (so "esta semana" follows midnight), but not right after the first render, which has just read
 * it. A failed read is reported once and gives no volume.
 */
export function useWeekVolume(chosenMonday: string | null): WeekVolumeRead {
  const db = useDb();
  // Bumped to read again.
  const [version, setVersion] = useState(0);

  const read = useMemo<Read>(() => {
    void version;
    const today = todayIsoDate();
    const monday = chosenMonday ?? mondayOf(today);
    const { from, to, sameWeekday } = previousWeekRange(monday, today);
    try {
      const current = listWorkSetsBetween(db, monday, weekEnd(monday));
      const previous = listWorkSetsBetween(db, from, to);
      return { monday, today, sameWeekday, volume: weekVolume(current, previous), error: null };
    } catch (error) {
      return { monday, today, sameWeekday, volume: null, error };
    }
  }, [db, chosenMonday, version]);

  useEffect(() => {
    if (read.volume === null) {
      reportError(read.error, { screen: 'Análises', action: 'carregar semana' });
    }
  }, [read]);

  const reload = useCallback(() => setVersion((current) => current + 1), []);

  // A change announced while another screen is on top (every set recorded) only matters once this
  // one is back: it reads on focus anyway, so until then the announcement is left alone.
  const focused = useRef(false);
  // The first focus comes with the mount, which has just read the week.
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

  return useMemo(
    () => ({
      monday: read.monday,
      today: read.today,
      sameWeekday: read.sameWeekday,
      volume: read.volume,
    }),
    [read],
  );
}
