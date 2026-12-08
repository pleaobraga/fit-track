import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useRef } from 'react';

import { useWorkout } from './useWorkout';
import WorkoutDetailScreen from './WorkoutDetailScreen';
import WorkoutSummaryScreen from './WorkoutSummaryScreen';

function firstParam(value: string | string[] | undefined): string {
  return (Array.isArray(value) ? value[0] : value) ?? '';
}

/**
 * The route `/workout/[id]`: picks the screen for the workout's state. One in progress shows its
 * summary, one that ended (completed or not) shows its detail, and reopening turns the second
 * into the first on the same route. A workout that does not exist goes back to Today. `offer=place`
 * marks a workout ended just now from a screen: its detail may offer to save its list for its place.
 */
export default function WorkoutScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ id?: string | string[]; offer?: string | string[] }>();
  const { workout } = useWorkout(firstParam(params.id));

  // Only a workout missing from the start sends the user to Today. One that was there and is gone
  // was just deleted or discarded by a screen that is already taking the user away.
  const missing = workout === null;
  const seen = useRef(false);
  useEffect(() => {
    if (!missing) seen.current = true;
    else if (!seen.current) router.dismissTo('/');
    // `router` may be a new object on every render; only the workout being missing matters.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [missing]);

  if (workout === null) return null;
  if (workout.status === 'in_progress') return <WorkoutSummaryScreen workout={workout} />;
  return (
    <WorkoutDetailScreen
      workout={workout}
      offerPlaceRoutine={firstParam(params.offer) === 'place'}
    />
  );
}
