import { useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';

import { useDb } from '@/db/DbProvider';
import { useReloadOnWorkoutsChanged } from '@/features/workout/useWorkout';
import { useReloadOnGarminChanged } from '@/garmin/garminEvents';

import { getBodyData, type BodyData } from './bodyData';

/** The data of the Saúde tab, read while rendering, again on focus and after a sync or a workout change. */
export function useBody(): BodyData {
  const db = useDb();
  // The time of the last read: the data is read again with a new one.
  const [readAt, setReadAt] = useState(() => Date.now());
  const reload = useCallback(() => setReadAt(Date.now()), []);
  useReloadOnGarminChanged(reload);
  useReloadOnWorkoutsChanged(reload);
  useFocusEffect(reload);
  return useMemo(() => getBodyData(db, readAt), [db, readAt]);
}
