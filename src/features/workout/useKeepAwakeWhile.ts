import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { useEffect } from 'react';

import { reportError } from '@/errors/reportError';

const CONTEXT = { screen: 'Registrar série', action: 'manter a tela acesa' };

/**
 * Keeps the screen on while `active`; lets it go when it turns false and on unmount. Each user of
 * it has its own `tag` (the stopwatch, the short pause), so one letting go never frees the other.
 */
export function useKeepAwakeWhile(active: boolean, tag = 'stopwatch'): void {
  useEffect(() => {
    if (!active) return undefined;
    activateKeepAwakeAsync(tag).catch((error: unknown) => reportError(error, CONTEXT));
    return () => {
      deactivateKeepAwake(tag).catch((error: unknown) => reportError(error, CONTEXT));
    };
  }, [active, tag]);
}
