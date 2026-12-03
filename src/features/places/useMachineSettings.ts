import { useEffect, useMemo, useState } from 'react';

import { useDb } from '@/db/DbProvider';
import { getMachineSettings, saveMachineSettings } from '@/db/repositories/machineSettings';
import type { MachineSetting, ShownSettings } from '@/domain/machineSettings';
import { reportError } from '@/errors/reportError';
import { useAttempt } from '@/errors/useAttempt';

const NOTHING: ShownSettings = { settings: [], fromDefault: false, leftEmpty: false };

type Read = { shown: ShownSettings; error: unknown; failed: boolean };

/**
 * The settings of an exercise at a place (null: without place), read on mount and whenever the exercise or the
 * place changes; a read that fails is reported once (screen, 'ler os ajustes do aparelho') and shows nothing.
 * `save` writes through useAttempt(screen) and reads again; it says whether it went through.
 */
export function useMachineSettings(
  exerciseId: string | null,
  placeId: string | null,
  screen: string,
): {
  shown: ShownSettings;
  save(settings: readonly MachineSetting[]): boolean;
} {
  const db = useDb();
  const attempt = useAttempt(screen);
  // Bumped to read again.
  const [version, setVersion] = useState(0);

  const read = useMemo<Read>(() => {
    void version;
    if (exerciseId === null) return { shown: NOTHING, error: null, failed: false };
    try {
      return { shown: getMachineSettings(db, exerciseId, placeId), error: null, failed: false };
    } catch (error) {
      return { shown: NOTHING, error, failed: true };
    }
  }, [db, exerciseId, placeId, version]);

  useEffect(() => {
    if (read.failed) reportError(read.error, { screen, action: 'ler os ajustes do aparelho' });
  }, [read, screen]);

  // Not memoised: `attempt` is a new function every render, so `save` would change with it anyway.
  const save = (settings: readonly MachineSetting[]): boolean => {
    if (exerciseId === null) return false;
    const done = attempt('gravar os ajustes do aparelho', () =>
      saveMachineSettings(db, { exerciseId, placeId, settings }),
    );
    if (done) setVersion((current) => current + 1);
    return done;
  };

  return { shown: read.shown, save };
}
