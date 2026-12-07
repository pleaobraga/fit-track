import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';

import { useDb } from '@/db/DbProvider';
import {
  getTodayPlan,
  recordMissedDays,
  type AbsenceEntry,
  type PlannedEntry,
} from '@/db/repositories/planning';
import { closeStaleWorkout, type FinishOutcome } from '@/db/repositories/workoutLifecycle';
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
import { useToast } from '@/ui/toast/useToast';

import { positionInProgress } from '../workout/exerciseOrder';
import { notifyWorkoutsChanged, useReloadOnWorkoutsChanged } from '../workout/useWorkout';

export type TodayData = {
  active: Workout | null;
  incomplete: WorkoutListItem[];
  doneToday: WorkoutListItem[];
  options: StartOption[];
  /** What is planned for today; none on a rest day, and after a workout or an absence today. */
  planned: PlannedEntry | null;
  /** The absence registered for today, unless a workout of today overrides it. */
  absenceToday: AbsenceEntry | null;
  /** For each routine with a planned day in the next 60 days, the first one (`yyyy-mm-dd`). */
  nextDates: Record<string, string>;
};

const EMPTY: TodayData = {
  active: null,
  incomplete: [],
  doneToday: [],
  options: [],
  planned: null,
  absenceToday: null,
  nextDates: {},
};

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

function closedWorkoutWarning(outcome: FinishOutcome): string {
  return outcome === 'discarded'
    ? 'O treino que ficou aberto, sem séries feitas, foi descartado.'
    : 'O treino que ficou aberto foi encerrado.';
}

function readToday(db: Db): TodayData {
  const today = todayIsoDate();
  return {
    active: getActiveWorkout(db),
    incomplete: listIncompleteWorkouts(db),
    doneToday: listFinishedWorkoutsOn(db, today),
    options: listStartOptions(db),
    ...getTodayPlan(db, today),
  };
}

/**
 * What the Today screen shows. Every read first closes a workout forgotten open since an earlier day
 * and records the planned days that went by without a record.
 * Reads again on focus, on `notifyWorkoutsChanged` while focused and when the app comes back to
 * the front (focused or not: it closes a workout forgotten overnight). The
 * first time it reads after the app opens, a workout in progress is opened straight away.
 */
export function useToday(): TodayData {
  const db = useDb();
  const router = useRouter();
  const toast = useToast();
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
    let closed = false;
    try {
      const outcome = closeStaleWorkout(db);
      closed = outcome !== 'none';
      if (outcome !== 'none') toast.warn({ message: closedWorkoutWarning(outcome) });
      // Planning is newer than the rest of the screen: when it fails, the screen still reads
      // and shows its workouts, and a workout in progress is still resumed.
      try {
        recordMissedDays(db, todayIsoDate());
      } catch (error) {
        reportError(error, { screen: 'Treinos', action: 'registrar faltas' });
      }
      const next = readToday(db);
      setData(next);
      if (!launchResumeDone) {
        launchResumeDone = true;
        if (next.active) openWorkoutExercise(routerRef.current, next.active);
      }
    } catch (error) {
      reportError(error, { screen: 'Treinos', action: 'carregar treinos' });
    } finally {
      // Open workout screens read their own copy: tell them when a workout was closed under them,
      // whatever else failed, since the next read finds nothing to close and would not tell them.
      // That read does not loop for the same reason.
      if (closed) notifyWorkoutsChanged();
    }
  }, [db, toast]);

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
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') reload();
    });
    return () => subscription.remove();
  }, [reload]);

  return data;
}
