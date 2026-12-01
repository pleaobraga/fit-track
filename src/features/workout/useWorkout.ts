import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';

import { useDb } from '@/db/DbProvider';
import { getWorkout } from '@/db/repositories/workouts';
import type { Workout } from '@/domain/workouts/types';
import { reportError } from '@/errors/reportError';

const listeners = new Set<() => void>();

/**
 * Tells every mounted workout reader to read again. For changes made while a screen is still on
 * the screen, such as recording a set: regaining focus covers every other case.
 */
export function notifyWorkoutsChanged(): void {
  listeners.forEach((listener) => listener());
}

/** Runs `reload` whenever `notifyWorkoutsChanged` is called, while the caller is mounted. */
export function useReloadOnWorkoutsChanged(reload: () => void): void {
  useEffect(() => {
    listeners.add(reload);
    return () => {
      listeners.delete(reload);
    };
  }, [reload]);
}

/** One workout, read again whenever the screen regains focus; `null` for an unknown id. */
export function useWorkout(id: string): { workout: Workout | null; reload: () => void } {
  const db = useDb();
  const [workout, setWorkout] = useState<Workout | null>(() => {
    try {
      return getWorkout(db, id);
    } catch {
      // The read on focus, right after the first render, fails the same way and reports it.
      return null;
    }
  });

  const reload = useCallback(() => {
    try {
      setWorkout(getWorkout(db, id));
    } catch (error) {
      reportError(error, { screen: 'Treino', action: 'carregar treino' });
    }
  }, [db, id]);

  useFocusEffect(reload);
  useReloadOnWorkoutsChanged(reload);

  return { workout, reload };
}
