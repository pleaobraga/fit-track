import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';

import { useDb } from '@/db/DbProvider';
import { closeStaleWorkout } from '@/db/repositories/workoutLifecycle';
import {
  listFinishedWorkoutsOn,
  listIncompleteWorkouts,
  listStartOptions,
  type StartOption,
  type WorkoutListItem,
} from '@/db/repositories/workoutQueries';
import { getActiveWorkout } from '@/db/repositories/workouts';
import type { Db } from '@/db/types';
import { todayIsoDate } from '@/domain/dates';
import type { Workout } from '@/domain/workouts/types';
import { reportError } from '@/errors/reportError';

import { positionInProgress } from '../workout/exerciseOrder';
import { notifyWorkoutsChanged, useReloadOnWorkoutsChanged } from '../workout/useWorkout';

export type TodayData = {
  active: Workout | null;
  incomplete: WorkoutListItem[];
  doneToday: WorkoutListItem[];
  options: StartOption[];
};

const EMPTY: TodayData = { active: null, incomplete: [], doneToday: [], options: [] };

// Module state, so it lasts as long as the app is open and not as long as the screen is mounted.
let launchResumeDone = false;

/** For tests only: the next appearance of the screen counts as the first one after launch. */
export function resetLaunchResumeForTests(): void {
  launchResumeDone = false;
}

type Pusher = { push: (href: string) => void };

/**
 * Opens the exercise the workout is on, passing through its summary so back leads there. When the
 * one it stopped on was skipped, it opens the first one not skipped; with all of them skipped, only
 * the summary opens.
 */
export function openWorkoutExercise(
  router: Pusher,
  workout: Pick<Workout, 'id' | 'currentPosition' | 'exercises'>,
): void {
  router.push(`/workout/${workout.id}`);
  const position = positionInProgress(workout.exercises, workout.currentPosition);
  if (position !== null) router.push(`/workout/${workout.id}/exercise/${position}`);
}

function readToday(db: Db): TodayData {
  return {
    active: getActiveWorkout(db),
    incomplete: listIncompleteWorkouts(db),
    doneToday: listFinishedWorkoutsOn(db, todayIsoDate()),
    options: listStartOptions(db),
  };
}

/**
 * What the Today screen shows. Every read first closes a workout forgotten open since an earlier day.
 * Reads again on focus, on `notifyWorkoutsChanged` and when the app comes back to the front. The
 * first time it reads after the app opens, a workout in progress is opened straight away.
 */
export function useToday(): TodayData {
  const db = useDb();
  const router = useRouter();
  // A ref, so a router object that changes between renders does not make `reload` change.
  const routerRef = useRef(router);
  useEffect(() => {
    routerRef.current = router;
  }, [router]);
  const [data, setData] = useState<TodayData>(() => {
    try {
      return readToday(db);
    } catch {
      // The read on focus, right after the first render, fails the same way and reports it.
      return EMPTY;
    }
  });

  const reload = useCallback(() => {
    try {
      // Open workout screens read their own copy: tell them when a workout was closed under them.
      // The read that follows finds nothing to close, so this does not loop.
      const closed = closeStaleWorkout(db) !== 'none';
      const next = readToday(db);
      setData(next);
      if (!launchResumeDone) {
        launchResumeDone = true;
        if (next.active) openWorkoutExercise(routerRef.current, next.active);
      }
      if (closed) notifyWorkoutsChanged();
    } catch (error) {
      reportError(error, { screen: 'Hoje', action: 'carregar treinos' });
    }
  }, [db]);

  useFocusEffect(reload);
  useReloadOnWorkoutsChanged(reload);
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') reload();
    });
    return () => subscription.remove();
  }, [reload]);

  return data;
}
