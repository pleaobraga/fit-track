import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { useDb } from '@/db/DbProvider';
import { getWorkoutAnalysis, type WorkoutAnalysis } from '@/db/repositories/analysisQueries';
import { reportError } from '@/errors/reportError';

import { useReloadOnWorkoutsChanged } from '../workout/useWorkout';

export type WorkoutAnalysisRead =
  /** The workout is ended and there is something to show. */
  | { status: 'found'; analysis: WorkoutAnalysis }
  /** No such workout, or it is still in progress: there is no analysis to show. */
  | { status: 'missing' }
  /** The read failed; it was reported. */
  | { status: 'failed' };

/**
 * The analysis of one ended workout. It is read while rendering, so the first render already has
 * its answer (no blank flash to tell apart from a missing workout), and read again on focus and
 * on `notifyWorkoutsChanged` (while focused), but not right after the first render, which has just
 * read it. A failed read is reported once.
 */
export function useWorkoutAnalysis(id: string): WorkoutAnalysisRead {
  const db = useDb();
  // Bumped to read again.
  const [version, setVersion] = useState(0);

  const read = useMemo(() => {
    void version;
    try {
      const analysis = getWorkoutAnalysis(db, id);
      return analysis === null
        ? { result: { status: 'missing' } as const, error: null }
        : { result: { status: 'found', analysis } as const, error: null };
    } catch (error) {
      return { result: { status: 'failed' } as const, error };
    }
  }, [db, id, version]);

  useEffect(() => {
    if (read.result.status === 'failed') {
      reportError(read.error, { screen: 'Análise do treino', action: 'carregar análise' });
    }
  }, [read]);

  const reload = useCallback(() => setVersion((current) => current + 1), []);

  // A change announced while another screen is on top only matters once this one is back: it
  // reads on focus anyway, so until then the announcement is left alone.
  const focused = useRef(false);
  // The first focus comes with the mount, which has just read the analysis.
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

  return read.result;
}
