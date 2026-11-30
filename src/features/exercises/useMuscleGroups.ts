import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';

import { useDb } from '@/db/DbProvider';
import { listMuscleGroups, type MuscleGroup } from '@/db/repositories/muscleGroups';
import { reportError } from '@/errors/reportError';

/** The muscle groups, read again whenever the screen regains focus (a form may add one). */
export function useMuscleGroups(): MuscleGroup[] {
  const db = useDb();
  const [groups, setGroups] = useState<MuscleGroup[]>(() => {
    try {
      return listMuscleGroups(db);
    } catch {
      // The read on focus, right after the first render, fails the same way and reports it.
      return [];
    }
  });

  const reload = useCallback(() => {
    try {
      setGroups(listMuscleGroups(db));
    } catch (error) {
      reportError(error, { screen: 'Exercícios', action: 'carregar grupos musculares' });
    }
  }, [db]);

  useFocusEffect(reload);
  return groups;
}
