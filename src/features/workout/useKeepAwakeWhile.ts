import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { useEffect } from 'react';

import { reportError } from '@/errors/reportError';

const TAG = 'stopwatch';
const CONTEXT = { screen: 'Registrar série', action: 'manter a tela acesa' };

/** Keeps the screen on while `active`; lets it go when it turns false and on unmount. */
export function useKeepAwakeWhile(active: boolean): void {
  useEffect(() => {
    if (!active) return undefined;
    activateKeepAwakeAsync(TAG).catch((error: unknown) => reportError(error, CONTEXT));
    return () => {
      deactivateKeepAwake(TAG).catch((error: unknown) => reportError(error, CONTEXT));
    };
  }, [active]);
}
