import { useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';

import { useDb } from '@/db/DbProvider';
import { activityOfWorkout, type GarminActivity } from '@/db/repositories/garminQueries';

import { useReloadOnGarminChanged } from './garminEvents';

/** The watch activity linked to a workout, or null; read again on focus and after a sync. */
export function useWorkoutActivity(workoutId: string): GarminActivity | null {
  const db = useDb();
  const [version, setVersion] = useState(0);
  const reload = useCallback(() => setVersion((current) => current + 1), []);
  useReloadOnGarminChanged(reload);
  useFocusEffect(reload);
  return useMemo(() => {
    void version;
    return activityOfWorkout(db, workoutId);
  }, [db, workoutId, version]);
}
