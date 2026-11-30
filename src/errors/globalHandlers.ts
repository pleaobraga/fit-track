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
 * Installs only once. In development the previous global error handler still runs after ours, so
 * the red screen appears. In a release build it does not: there it would close the app on a fatal
 * error, while the app should keep running and show the error toast.
 */
export function installGlobalErrorHandlers(): void {
  if (installed) return;
  installed = true;
  const runtime = globalThis as unknown as RuntimeGlobals;

  const errorUtils = runtime.ErrorUtils;
  if (errorUtils) {
    const previous = errorUtils.getGlobalHandler();
    let handling = false;
    errorUtils.setGlobalHandler((error, isFatal) => {
      if (handling) {
        // Raised while handling another error (for example by the toast): handling it again
        // could loop, so it only goes to the console.
        console.error(error);
        return;
      }
      handling = true;
      try {
        reportError(error, { screen: 'app', action: 'uncaught error' });
        if (__DEV__) previous(error, isFatal);
      } finally {
        handling = false;
      }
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
