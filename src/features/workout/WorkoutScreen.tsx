import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect } from 'react';

import { useWorkout } from './useWorkout';
import WorkoutSummaryScreen from './WorkoutSummaryScreen';

function firstParam(value: string | string[] | undefined): string {
  return (Array.isArray(value) ? value[0] : value) ?? '';
}

/**
 * The route `/workout/[id]`: picks the screen for the workout's state. One in progress shows its
 * summary. A workout that does not exist, or one already finished, goes back to Today for now.
 */
export default function WorkoutScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ id?: string | string[] }>();
  const { workout } = useWorkout(firstParam(params.id));

  const inProgress = workout !== null && workout.status === 'in_progress';
  useEffect(() => {
    if (!inProgress) router.dismissTo('/');
    // `router` may be a new object on every render; only the workout state matters.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inProgress]);

  if (workout === null) return null;
  if (workout.status === 'in_progress') return <WorkoutSummaryScreen workout={workout} />;
  return null;
}
