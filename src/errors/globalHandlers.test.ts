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
  consoleError.mockRestore();
  globals.ErrorUtils = original.errorUtils;
  globals.HermesInternal = original.hermes;
});

describe('installGlobalErrorHandlers', () => {
  it('reports an uncaught error and chains the previous handler', () => {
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
