import { useLayoutEffect } from 'react';

import { useDb } from '@/db/DbProvider';
import { useToast } from '@/ui/toast/useToast';

import { registerErrorSink } from './reportError';

/**
 * Connects `reportError` to the database and the toast while mounted. Renders nothing.
 * Place it inside `DbProvider` and `ToastProvider`, before the screens: a layout effect
 * registers the sink before the error boundary below it can report a first render error.
 */
export function ErrorSinkRegistration() {
  const db = useDb();
  const { showError } = useToast();
  useLayoutEffect(() => registerErrorSink({ db, showError }), [db, showError]);
  return null;
}
