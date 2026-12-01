import { APP_VERSION } from '@/appInfo';
import { exercises } from '@/db/schema';
import { createTestDb } from '@/db/testing/createTestDb';

import {
  createErrorEntry,
  formatErrorLog,
  listErrors,
  recordError,
  type ErrorEntry,
} from './errorLog';

const context = { screen: 'Editar ficha', action: 'salvar' };

// Local components, never an ISO/UTC string, so the test passes in any timezone.
const at = (hour: number, minute: number) => new Date(2026, 10, 30, hour, minute).getTime();

describe('error log', () => {
  it('keeps only the 50 most recent errors', () => {
    const db = createTestDb();
    for (let i = 0; i < 55; i += 1) {
      recordError(db, new Error(`failure ${i}`), context, at(10, 0) + i * 1000);
    }
    const entries = listErrors(db);
    expect(entries).toHaveLength(50);
    expect(entries[0]?.message).toBe('failure 54');
    expect(entries[49]?.message).toBe('failure 5');
  });

  it('lists entries recorded in the same millisecond newest first', () => {
    const db = createTestDb();
    for (let i = 0; i < 3; i += 1) {
      recordError(db, new Error(`failure ${i}`), context, at(10, 0));
    }
    expect(listErrors(db).map((entry) => entry.message)).toEqual([
      'failure 2',
      'failure 1',
      'failure 0',
    ]);
  });

  it('records the context, the message, the stack and the app version', () => {
    const db = createTestDb();
    const error = new Error('falhou');
    const entry = recordError(db, error, context, at(18, 42));
    expect(entry).toEqual({
      id: expect.any(String),
      occurredAt: at(18, 42),
      screen: 'Editar ficha',
      action: 'salvar',
      message: 'falhou',
      stack: error.stack ?? null,
      appVersion: APP_VERSION,
    });
    expect(listErrors(db)).toEqual([entry]);
  });

  it('accepts a non-Error value', () => {
    const db = createTestDb();
    const entry = recordError(db, 'falhou', context);
    expect(entry.message).toBe('falhou');
    expect(entry.stack).toBeNull();
    expect(listErrors(db)[0]?.stack).toBeNull();
  });

  it('keeps the SQLite reason of a failed query, without the query parameters', () => {
    const db = createTestDb();
    let failure: unknown;
    try {
      db.insert(exercises)
        .values({
          id: 'orphan',
          name: 'Supino secreto',
          nameNormalized: 'supino secreto',
          muscleGroupId: 'missing-group',
          createdAt: 1,
          updatedAt: 1,
        })
        .run();
    } catch (caught) {
      failure = caught;
    }
    expect(failure).toBeInstanceOf(Error);

    const entry = recordError(db, failure, context);

    expect(entry.message).toMatch(
      /^Failed query: insert into .*\(cause: FOREIGN KEY constraint failed\)$/,
    );
    expect(entry.message).not.toContain('Supino secreto');
    expect(listErrors(db)[0]?.message).toBe(entry.message);
  });

  it('appends up to three levels of causes, including non-Error causes', () => {
    const deepest = new Error('level 4');
    const third = new Error('level 3', { cause: deepest });
    const second = new Error('level 2', { cause: third });
    const error = new Error('top', { cause: second });
    expect(createErrorEntry(error, context).message).toBe(
      'top (cause: level 2) (cause: level 3) (cause: level 4)',
    );
    const withText = new Error('top', { cause: new Error('middle', { cause: 'disk I/O error' }) });
    expect(createErrorEntry(withText, context).message).toBe(
      'top (cause: middle) (cause: disk I/O error)',
    );
    // A native driver's error can come from another realm and fail `instanceof Error`.
    const foreign = { name: 'SqliteError', message: 'FOREIGN KEY constraint failed' };
    expect(createErrorEntry(new Error('Failed query', { cause: foreign }), context).message).toBe(
      'Failed query (cause: FOREIGN KEY constraint failed)',
    );
    const tooDeep = new Error('0', {
      cause: new Error('1', { cause: new Error('2', { cause: new Error('3', { cause: '4' }) }) }),
    });
    expect(createErrorEntry(tooDeep, context).message).toBe('0 (cause: 1) (cause: 2) (cause: 3)');
  });

  it('stops at a cause chain that loops', () => {
    const first = new Error('first');
    const second = new Error('second', { cause: first });
    (first as Error & { cause: unknown }).cause = second;
    expect(createErrorEntry(first, context).message).toBe('first (cause: second)');
    const self = new Error('self');
    (self as Error & { cause: unknown }).cause = self;
    expect(createErrorEntry(self, context).message).toBe('self');
  });

  it('formats an entry with date, screen, action, message, stack and app version', () => {
    const entry: ErrorEntry = {
      id: 'e1',
      occurredAt: at(18, 42),
      screen: 'Editar ficha',
      action: 'salvar',
      message: 'falhou',
      stack: 'Error: falhou\n    at salvar (ficha.ts:10)',
      appVersion: '0.1.0',
    };
    expect(formatErrorLog([entry])).toBe(
      [
        '30/11/2026 18:42',
        'Tela: Editar ficha',
        'Ação: salvar',
        'falhou',
        'Error: falhou\n    at salvar (ficha.ts:10)',
        'Versão: 0.1.0',
      ].join('\n'),
    );
  });

  it('pads day, month and time with zeros', () => {
    const entry: ErrorEntry = {
      id: 'e1',
      occurredAt: new Date(2026, 0, 5, 7, 3).getTime(),
      screen: 'app',
      action: 'render',
      message: 'falhou',
      stack: null,
      appVersion: '0.1.0',
    };
    expect(formatErrorLog([entry]).split('\n')[0]).toBe('05/01/2026 07:03');
  });

  it('leaves the stack line out when there is no stack', () => {
    const entry: ErrorEntry = {
      id: 'e1',
      occurredAt: at(18, 42),
      screen: 'app',
      action: 'render',
      message: 'falhou',
      stack: null,
      appVersion: '0.1.0',
    };
    expect(formatErrorLog([entry]).split('\n')).toEqual([
      '30/11/2026 18:42',
      'Tela: app',
      'Ação: render',
      'falhou',
      'Versão: 0.1.0',
    ]);
  });

  it('separates entries with a blank line, in the order given', () => {
    const first: ErrorEntry = {
      id: 'e1',
      occurredAt: at(19, 0),
      screen: 'a',
      action: 'x',
      message: 'segundo',
      stack: null,
      appVersion: '0.1.0',
    };
    const second: ErrorEntry = { ...first, id: 'e2', occurredAt: at(18, 0), message: 'primeiro' };
    const blocks = formatErrorLog([first, second]).split('\n\n');
    expect(blocks).toHaveLength(2);
    expect(blocks[0]).toContain('segundo');
    expect(blocks[1]).toContain('primeiro');
  });

  it('says so when there are no errors', () => {
    expect(formatErrorLog([])).toBe('Nenhum erro registrado.');
  });
});
