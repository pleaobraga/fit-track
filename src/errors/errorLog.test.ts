import { createTestDb } from '@/db/testing/createTestDb';

import { formatErrorLog, listErrors, recordError, type ErrorEntry } from './errorLog';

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
      appVersion: '0.1.0',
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
