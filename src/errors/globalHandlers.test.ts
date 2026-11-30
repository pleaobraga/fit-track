import { installGlobalErrorHandlers, resetGlobalErrorHandlersForTests } from './globalHandlers';
import { registerErrorSink } from './reportError';
import { createTestDb } from '@/db/testing/createTestDb';
import { listErrors } from './errorLog';

type Handler = (error: unknown, isFatal?: boolean) => void;
type RejectionOptions = {
  allRejections: boolean;
  onUnhandled: (id: number, error: unknown) => void;
};

const globals = globalThis as unknown as {
  ErrorUtils?: { getGlobalHandler: () => Handler; setGlobalHandler: (handler: Handler) => void };
  HermesInternal?: { enablePromiseRejectionTracker: (options: RejectionOptions) => void };
};

const original = { errorUtils: globals.ErrorUtils, hermes: globals.HermesInternal };

// `__DEV__` is a writable global in React Native and under Jest.
const runtimeFlags = globalThis as unknown as { __DEV__: boolean };
const originalDev = runtimeFlags.__DEV__;

let previousHandler: jest.Mock;
let installedHandler: Handler | undefined;
let rejectionOptions: RejectionOptions | undefined;
let consoleError: jest.SpyInstance;

beforeEach(() => {
  resetGlobalErrorHandlersForTests();
  consoleError = jest.spyOn(console, 'error').mockImplementation(() => {});
  previousHandler = jest.fn();
  installedHandler = undefined;
  rejectionOptions = undefined;
  globals.ErrorUtils = {
    getGlobalHandler: () => previousHandler,
    setGlobalHandler: (handler) => {
      installedHandler = handler;
    },
  };
  globals.HermesInternal = {
    enablePromiseRejectionTracker: (options) => {
      rejectionOptions = options;
    },
  };
});

afterEach(() => {
  runtimeFlags.__DEV__ = originalDev;
  consoleError.mockRestore();
  globals.ErrorUtils = original.errorUtils;
  globals.HermesInternal = original.hermes;
});

describe('installGlobalErrorHandlers', () => {
  it('reports an uncaught error and, in development, chains the previous handler', () => {
    runtimeFlags.__DEV__ = true;
    const db = createTestDb();
    const unregister = registerErrorSink({ db, showError: jest.fn() });
    installGlobalErrorHandlers();
    const error = new Error('explodiu');

    installedHandler?.(error, true);

    expect(listErrors(db)[0]).toMatchObject({
      screen: 'app',
      action: 'uncaught error',
      message: 'explodiu',
    });
    expect(previousHandler).toHaveBeenCalledWith(error, true);
    unregister();
  });

  it('in a release build, records the error and keeps the app running', () => {
    runtimeFlags.__DEV__ = false;
    const db = createTestDb();
    const showError = jest.fn();
    const unregister = registerErrorSink({ db, showError });
    installGlobalErrorHandlers();
    const error = new Error('explodiu');

    installedHandler?.(error, true);

    expect(listErrors(db)[0]).toMatchObject({ action: 'uncaught error', message: 'explodiu' });
    expect(showError).toHaveBeenCalledTimes(1);
    // The previous handler would close the app on a fatal error.
    expect(previousHandler).not.toHaveBeenCalled();
    unregister();
  });

  it('does not re-enter itself for an error raised while it handles another one', () => {
    runtimeFlags.__DEV__ = false;
    const db = createTestDb();
    const inner = new Error('again');
    const showError = jest.fn(() => installedHandler?.(inner, true));
    const unregister = registerErrorSink({ db, showError });
    installGlobalErrorHandlers();

    installedHandler?.(new Error('explodiu'), true);

    expect(listErrors(db).map((entry) => entry.message)).toEqual(['explodiu']);
    expect(showError).toHaveBeenCalledTimes(1);
    expect(consoleError).toHaveBeenCalledWith(inner);
    unregister();
  });

  it('handles the next error normally once the previous one is handled', () => {
    runtimeFlags.__DEV__ = false;
    const db = createTestDb();
    const unregister = registerErrorSink({ db, showError: jest.fn() });
    installGlobalErrorHandlers();

    installedHandler?.(new Error('first'), true);
    installedHandler?.(new Error('second'), false);

    expect(listErrors(db).map((entry) => entry.message)).toEqual(['second', 'first']);
    unregister();
  });

  it('reports an unhandled promise rejection', () => {
    const db = createTestDb();
    const unregister = registerErrorSink({ db, showError: jest.fn() });
    installGlobalErrorHandlers();

    expect(rejectionOptions?.allRejections).toBe(true);
    rejectionOptions?.onUnhandled(1, new Error('promessa quebrada'));

    expect(listErrors(db)[0]).toMatchObject({
      screen: 'app',
      action: 'unhandled promise',
      message: 'promessa quebrada',
    });
    unregister();
  });

  it('installs only once', () => {
    installGlobalErrorHandlers();
    const first = installedHandler;
    installGlobalErrorHandlers();
    expect(installedHandler).toBe(first);
  });
});
