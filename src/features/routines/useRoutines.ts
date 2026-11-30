import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';

import { useDb } from '@/db/DbProvider';
import { listRoutines, type RoutineListItem } from '@/db/repositories/routines';
import { reportError } from '@/errors/reportError';

const listeners = new Set<() => void>();

/**
 * Tells every mounted routine list to read again. For changes made while a list is still on
 * screen, such as undoing an archive from a toast: regaining focus covers every other case.
 */
export function notifyRoutinesChanged(): void {
  listeners.forEach((listener) => listener());
}

/** The routines, active or only the archived ones, read again whenever the screen regains focus. */
export function useRoutines(opts?: { archived?: boolean }): {
  items: RoutineListItem[];
  reload: () => void;
} {
  const db = useDb();
  const archived = opts?.archived ?? false;
  const [items, setItems] = useState<RoutineListItem[]>(() => {
    try {
      return listRoutines(db, { archived });
    } catch {
      // The read on focus, right after the first render, fails the same way and reports it.
      return [];
    }
  });

  const reload = useCallback(() => {
    try {
      setItems(listRoutines(db, { archived }));
    } catch (error) {
      reportError(error, { screen: 'Fichas', action: 'carregar fichas' });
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
