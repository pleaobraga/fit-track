import { reportError } from './reportError';

type GlobalErrorHandler = (error: unknown, isFatal?: boolean) => void;

type RejectionTrackerOptions = {
  allRejections: boolean;
  onUnhandled: (id: number, error: unknown) => void;
};

// React Native provides these as globals, without types for them.
type RuntimeGlobals = {
  ErrorUtils?: {
    getGlobalHandler: () => GlobalErrorHandler;
    setGlobalHandler: (handler: GlobalErrorHandler) => void;
  };
  HermesInternal?: {
    enablePromiseRejectionTracker?: (options: RejectionTrackerOptions) => void;
  };
};

let installed = false;

/**
 * Sends uncaught JavaScript errors and unhandled promise rejections through `reportError`.
 * Installs only once. The previous global error handler still runs after ours.
 */
export function installGlobalErrorHandlers(): void {
  if (installed) return;
  installed = true;
  const runtime = globalThis as unknown as RuntimeGlobals;

  const errorUtils = runtime.ErrorUtils;
  if (errorUtils) {
    const previous = errorUtils.getGlobalHandler();
    errorUtils.setGlobalHandler((error, isFatal) => {
      reportError(error, { screen: 'app', action: 'uncaught error' });
      previous(error, isFatal);
    });
  }

  // Replaces the tracker React Native only enables in development (it just warns).
  runtime.HermesInternal?.enablePromiseRejectionTracker?.({
    allRejections: true,
    onUnhandled: (_id, error) => reportError(error, { screen: 'app', action: 'unhandled promise' }),
  });
}

/** Lets tests install the handlers again. */
export function resetGlobalErrorHandlersForTests(): void {
  installed = false;
}
