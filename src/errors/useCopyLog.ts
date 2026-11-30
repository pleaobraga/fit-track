import * as Clipboard from 'expo-clipboard';
import { useCallback, useEffect, useState } from 'react';

import { formatErrorLog, type ErrorEntry } from './errorLog';
import { reportError } from './reportError';

/** How long the button says "Copiado" after the log is copied. */
const COPIED_MS = 2000;

/**
 * Copies the log of `entry` to the clipboard. `copied` is true for 2 seconds afterwards.
 * A failed copy goes through `reportError` like every other error.
 */
export function useCopyLog(entry: ErrorEntry): { copied: boolean; copy: () => void } {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return undefined;
    const timer = setTimeout(() => setCopied(false), COPIED_MS);
    return () => clearTimeout(timer);
  }, [copied]);

  const copy = useCallback(() => {
    Clipboard.setStringAsync(formatErrorLog([entry])).then(
      () => setCopied(true),
      (failure: unknown) => reportError(failure, { screen: 'app', action: 'copiar log' }),
    );
  }, [entry]);

  return { copied, copy };
}
