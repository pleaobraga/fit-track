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
 * The ended workouts that `filter` lets through, newest first. The whole history is read once
 * (while rendering, so no render pairs a list with another one's state) and the filter only picks
 * from it, so pressing a filter runs no query; it is read again on focus and on
 * `notifyWorkoutsChanged` (while focused), but not right after the first render, which has just
 * read it. A failed read is reported and leaves the list empty.
 */
export function useHistory(filter: HistoryFilter): HistoryItem[] {
  const db = useDb();
  // Bumped to read again.
  const [version, setVersion] = useState(0);

  const read = useMemo(() => {
    void version;
    try {
      return { items: listWorkoutHistory(db, 'all'), error: null };
    } catch (error) {
      return { items: [] as HistoryItem[], error };
    }
  }, [db, version]);

  useEffect(() => {
    if (read.error !== null) {
      reportError(read.error, { screen: 'Análises', action: 'carregar histórico' });
    }
  }, [read]);

  const reload = useCallback(() => setVersion((current) => current + 1), []);

  // A change announced while another screen is on top (every set recorded) only matters once this
  // one is back: it reads on focus anyway, so until then the announcement is left alone.
  const focused = useRef(false);
  // The first focus comes with the mount, which has just read the history.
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

  return useMemo(
    () => (filter === 'all' ? read.items : read.items.filter((item) => item.status === filter)),
    [read.items, filter],
  );
}
