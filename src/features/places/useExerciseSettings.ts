import { useCallback, useEffect, useMemo, useState } from 'react';

import { useDb } from '@/db/DbProvider';
import {
  listExerciseSettings,
  type ExerciseSettingsByPlace,
} from '@/db/repositories/machineSettings';
import { reportError } from '@/errors/reportError';

const NOTHING: ExerciseSettingsByPlace = { defaults: [], places: [] };

type Read = { byPlace: ExerciseSettingsByPlace; error: unknown; failed: boolean };

/** listExerciseSettings, read on mount and by `reload`; a read that fails is reported (screen, 'ler os ajustes do aparelho'). */
export function useExerciseSettings(
  exerciseId: string,
  screen: string,
): { byPlace: ExerciseSettingsByPlace; reload: () => void } {
  const db = useDb();
  // Bumped to read again.
  const [version, setVersion] = useState(0);

  const read = useMemo<Read>(() => {
    void version;
    try {
      return { byPlace: listExerciseSettings(db, exerciseId), error: null, failed: false };
    } catch (error) {
      return { byPlace: NOTHING, error, failed: true };
    }
  }, [db, exerciseId, version]);

  useEffect(() => {
    if (read.failed) reportError(read.error, { screen, action: 'ler os ajustes do aparelho' });
  }, [read, screen]);

  const reload = useCallback(() => setVersion((current) => current + 1), []);
  return { byPlace: read.byPlace, reload };
}
