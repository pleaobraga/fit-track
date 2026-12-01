import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { useDb } from '@/db/DbProvider';
import {
  listWorkoutHistory,
  type HistoryFilter,
  type HistoryItem,
} from '@/db/repositories/workoutQueries';
import { reportError } from '@/errors/reportError';

import { useReloadOnWorkoutsChanged } from '../workout/useWorkout';

/**
 * The ended workouts that `filter` lets through, newest first. They are read while rendering, for
 * the very filter being rendered, so no render pairs a filter with the list of another one; and
 * read again on focus and on `notifyWorkoutsChanged` (while focused). A failed read is reported
 * and leaves the list empty.
 */
export function useHistory(filter: HistoryFilter): HistoryItem[] {
  const db = useDb();
  // Bumped to read again.
  const [version, setVersion] = useState(0);

  const read = useMemo(() => {
    void version;
    try {
      return { items: listWorkoutHistory(db, filter), error: null };
    } catch (error) {
      return { items: [] as HistoryItem[], error };
    }
  }, [db, filter, version]);

  useEffect(() => {
    if (read.error !== null) {
      reportError(read.error, { screen: 'Análises', action: 'carregar histórico' });
    }
  }, [read]);

  const reload = useCallback(() => setVersion((current) => current + 1), []);

  // A change announced while another screen is on top (every set recorded) only matters once this
  // one is back: it reads on focus anyway, so until then the announcement is left alone.
  const focused = useRef(false);
  useFocusEffect(
    useCallback(() => {
      focused.current = true;
      reload();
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

  return read.items;
}
