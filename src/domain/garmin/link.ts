/*
 * Which watch activity was done during which app workout. A strength activity goes to the ended
 * workout (with known times) it overlaps most, when the overlap is at least half of the shorter
 * of the two. One activity, one workout: the largest overlaps are taken first.
 */

export const STRENGTH = 'strength_training';
/** "Esperando os dados do relógio" shows this long after a workout ends with no activity. */
export const WAITING_FOR_WATCH_MS = 24 * 3_600_000;

export type LinkWorkout = {
  id: string;
  status: 'in_progress' | 'completed' | 'incomplete';
  timesKnown: boolean;
  startedAt: number;
  endedAt: number | null;
};

export type LinkActivity = {
  id: string;
  typeKey: string | null;
  startedAt: number;
  endedAt: number;
};

function linkable(workout: LinkWorkout): workout is LinkWorkout & { endedAt: number } {
  return (
    workout.status !== 'in_progress' &&
    workout.timesKnown &&
    workout.endedAt !== null &&
    workout.endedAt > workout.startedAt
  );
}

/** Every activity with its workout id, or null when it has none. */
export function pairs(
  workouts: LinkWorkout[],
  activities: LinkActivity[],
): Map<string, string | null> {
  const result = new Map<string, string | null>(activities.map((activity) => [activity.id, null]));
  const candidates: { workoutId: string; activityId: string; overlap: number }[] = [];
  for (const workout of workouts.filter(linkable)) {
    for (const activity of activities) {
      if (activity.typeKey !== STRENGTH || activity.endedAt <= activity.startedAt) continue;
      const overlap =
        Math.min(workout.endedAt, activity.endedAt) -
        Math.max(workout.startedAt, activity.startedAt);
      if (overlap <= 0) continue;
      const shorter = Math.min(
        workout.endedAt - workout.startedAt,
        activity.endedAt - activity.startedAt,
      );
      if (overlap * 2 < shorter) continue;
      candidates.push({ workoutId: workout.id, activityId: activity.id, overlap });
    }
  }
  candidates.sort((a, b) => b.overlap - a.overlap);
  const takenWorkouts = new Set<string>();
  for (const candidate of candidates) {
    if (takenWorkouts.has(candidate.workoutId) || result.get(candidate.activityId) !== null)
      continue;
    result.set(candidate.activityId, candidate.workoutId);
    takenWorkouts.add(candidate.workoutId);
  }
  return result;
}

/**
 * Whether an ended workout with known times and no activity yet still waits for the watch: for
 * 24 hours after it ended. After that it is a workout done without the watch.
 */
export function waitingForWatch(workout: LinkWorkout, hasActivity: boolean, now: number): boolean {
  if (hasActivity || !linkable(workout)) return false;
  const since = now - workout.endedAt;
  return since >= 0 && since < WAITING_FOR_WATCH_MS;
}
