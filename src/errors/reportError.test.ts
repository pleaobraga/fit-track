import { createTestDb } from '@/db/testing/createTestDb';
import type { Db } from '@/db/types';

import { listErrors, type ErrorEntry } from './errorLog';
import { logError, registerErrorSink, reportError } from './reportError';

const context = { screen: 'Editar ficha', action: 'salvar' };

let consoleError: jest.SpyInstance;

beforeEach(() => {
  consoleError = jest.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => {
  consoleError.mockRestore();
});

describe('reportError', () => {
  it('only logs to the console when nothing is registered', () => {
    const error = new Error('falhou');
    expect(() => reportError(error, context)).not.toThrow();
    expect(consoleError).toHaveBeenCalledWith(error);
  });

  it('records the error and shows the error toast', () => {
    const db = createTestDb();
    const showError = jest.fn();
    const unregister = registerErrorSink({ db, showError });
    const error = new Error('falhou');

    reportError(error, context);

    const [recorded] = listErrors(db);
    expect(recorded).toMatchObject({ screen: 'Editar ficha', action: 'salvar', message: 'falhou' });
    expect(showError).toHaveBeenCalledTimes(1);
    expect(showError).toHaveBeenCalledWith(recorded);
    expect(consoleError).toHaveBeenCalledWith(error);
    unregister();
  });

  it('still shows the toast, with an in-memory entry, when writing to the database fails', () => {
    const writeFailure = new Error('disk full');
    const brokenDb = {
      transaction: () => {
        throw writeFailure;
      },
    } as unknown as Db;
    const showError = jest.fn<void, [ErrorEntry]>();
    const unregister = registerErrorSink({ db: brokenDb, showError });

    expect(() => reportError(new Error('falhou'), context)).not.toThrow();

    expect(showError).toHaveBeenCalledTimes(1);
    expect(showError.mock.calls[0]?.[0]).toMatchObject({
      message: 'falhou',
      screen: 'Editar ficha',
    });
    expect(consoleError).toHaveBeenCalledWith(writeFailure);
    unregister();
  });

  it('does not throw when showing the toast fails', () => {
    const db = createTestDb();
    const unregister = registerErrorSink({
      db,
      showError: () => {
        throw new Error('no toast host');
      },
    });
    expect(() => reportError(new Error('falhou'), context)).not.toThrow();
    expect(listErrors(db)).toHaveLength(1);
    unregister();
  });

  it('does not throw for a value that cannot become a string', () => {
    const showError = jest.fn();
    const unregister = registerErrorSink({ db: createTestDb(), showError });
    expect(() => reportError(Object.create(null), context)).not.toThrow();
    expect(showError).toHaveBeenCalledTimes(1);
    unregister();
  });

  it('stops reporting to a sink after it is unregistered', () => {
    const showError = jest.fn();
    const unregister = registerErrorSink({ db: createTestDb(), showError });
    unregister();
    reportError(new Error('falhou'), context);
    expect(showError).not.toHaveBeenCalled();
  });

  it('keeps a newer sink when an older one is unregistered late', () => {
    const first = jest.fn();
    const second = jest.fn();
    const unregisterFirst = registerErrorSink({ db: createTestDb(), showError: first });
    const unregisterSecond = registerErrorSink({ db: createTestDb(), showError: second });
    unregisterFirst();
    reportError(new Error('falhou'), context);
    expect(second).toHaveBeenCalledTimes(1);
    unregisterSecond();
  });
});

describe('logError', () => {
  it('records the error and gives its entry, with no toast', () => {
    const db = createTestDb();
    const showError = jest.fn();
    const unregister = registerErrorSink({ db, showError });

    const entry = logError(new Error('falhou'), context);

    const [recorded] = listErrors(db);
    expect(entry).toEqual(recorded);
    expect(showError).not.toHaveBeenCalled();
    unregister();
  });

  it('still gives an entry when nothing is registered', () => {
    expect(logError(new Error('falhou'), context)).toMatchObject({ message: 'falhou' });
  });
});
