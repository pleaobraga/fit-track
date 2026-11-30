import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';

import { useDb } from '@/db/DbProvider';
import { listExercises, type ExerciseListItem } from '@/db/repositories/exercises';
import { reportError } from '@/errors/reportError';

const listeners = new Set<() => void>();

/**
 * Tells every mounted exercise list to read again. For changes made while the list is still on
 * screen, such as undoing an archive from a toast: regaining focus covers every other case.
 */
export function notifyExercisesChanged(): void {
  listeners.forEach((listener) => listener());
}

/** The exercises, active or only the archived ones, read again whenever the screen regains focus. */
export function useExercises(opts?: { archived?: boolean }): {
  items: ExerciseListItem[];
  reload: () => void;
} {
  const db = useDb();
  const archived = opts?.archived ?? false;
  const [items, setItems] = useState<ExerciseListItem[]>(() => {
    try {
      return listExercises(db, { archived });
    } catch {
      // The read on focus, right after the first render, fails the same way and reports it.
      return [];
    }
  });

  const reload = useCallback(() => {
    try {
      setItems(listExercises(db, { archived }));
    } catch (error) {
      reportError(error, { screen: 'Exercícios', action: 'carregar exercícios' });
    }
  }, [db, archived]);

  useFocusEffect(reload);
  useEffect(() => {
    listeners.add(reload);
    return () => {
      listeners.delete(reload);
    };
  }, [reload]);

  return { items, reload };
}
