import { File } from 'expo-file-system';
import { isAvailableAsync, shareAsync } from 'expo-sharing';

import { createTestDb } from '@/db/testing/createTestDb';
import { listErrors } from '@/errors/errorLog';
import { registerErrorSink } from '@/errors/reportError';

import { shareCsv } from './shareCsv';

const mockCreate = jest.fn();
const mockWrite = jest.fn();
const mockDelete = jest.fn();
const mockList = jest.fn();
const mockFiles: { directory: unknown; name: string }[] = [];

jest.mock('expo-file-system', () => ({
  Paths: { cache: { uri: 'file:///cache/', list: () => mockList() as unknown } },
  File: jest.fn().mockImplementation((directory: unknown, name: string) => {
    mockFiles.push({ directory, name });
    return { uri: `file:///cache/${name}`, create: mockCreate, write: mockWrite };
  }),
}));
jest.mock('expo-sharing', () => ({
  isAvailableAsync: jest.fn(),
  shareAsync: jest.fn(),
}));

const mockedAvailable = jest.mocked(isAvailableAsync);
const mockedShare = jest.mocked(shareAsync);

beforeEach(() => {
  mockFiles.length = 0;
  mockCreate.mockReset();
  mockDelete.mockReset();
  mockList.mockReset().mockReturnValue([]);
  mockWrite.mockReset().mockResolvedValue(undefined);
  jest.mocked(File).mockClear();
  mockedAvailable.mockReset().mockResolvedValue(true);
  mockedShare.mockReset().mockResolvedValue(undefined);
});

/** What `Directory.list()` gives for a file of the cache: an instance of the library's `File`. */
function cached(name: string, extension: string) {
  return Object.assign(Object.create(File.prototype as object) as object, {
    name,
    extension,
    delete: mockDelete,
  });
}

describe('shareCsv', () => {
  it('writes the file in the cache and opens the share panel with the CSV type', async () => {
    await shareCsv('supino-reto-2026-12-01.csv', 'conteudo');

    expect(mockFiles).toEqual([
      {
        directory: expect.objectContaining({ uri: 'file:///cache/' }),
        name: 'supino-reto-2026-12-01.csv',
      },
    ]);
    expect(mockCreate).toHaveBeenCalledWith({ overwrite: true });
    expect(mockWrite).toHaveBeenCalledWith('conteudo');
    expect(mockedShare).toHaveBeenCalledWith('file:///cache/supino-reto-2026-12-01.csv', {
      mimeType: 'text/csv',
      dialogTitle: 'Exportar dados',
    });
  });

  it('throws when sharing is not available', async () => {
    mockedAvailable.mockResolvedValue(false);

    await expect(shareCsv('a.csv', 'x')).rejects.toThrow('Sharing is not available');
    expect(mockedShare).not.toHaveBeenCalled();
  });

  it('writes nothing, and deletes nothing, when sharing is not available', async () => {
    mockedAvailable.mockResolvedValue(false);
    mockList.mockReturnValue([cached('old.csv', '.csv')]);

    await expect(shareCsv('a.csv', 'x')).rejects.toThrow('Sharing is not available');

    expect(mockFiles).toEqual([]);
    expect(mockCreate).not.toHaveBeenCalled();
    expect(mockWrite).not.toHaveBeenCalled();
    expect(mockDelete).not.toHaveBeenCalled();
  });

  it('deletes the earlier csv files of the cache before writing the new export, and only those', async () => {
    const calls: string[] = [];
    mockDelete.mockImplementation(() => calls.push('delete'));
    mockWrite.mockImplementation(() => {
      calls.push('write');
      return Promise.resolve();
    });
    mockedShare.mockImplementation(() => {
      calls.push('share');
      return Promise.resolve();
    });
    const other = cached('photo.png', '.png');
    const otherDelete = jest.fn();
    other.delete = otherDelete;
    mockList.mockReturnValue([
      cached('supino-2026-11-30.csv', '.csv'),
      other,
      { name: 'folder.csv', extension: '.csv', delete: otherDelete },
      cached('prancha-2026-11-29.CSV', '.CSV'),
    ]);

    await shareCsv('a.csv', 'x');

    // Two stale exports go, before the new one is written, and nothing is deleted after sharing.
    expect(calls).toEqual(['delete', 'delete', 'write', 'share']);
    expect(otherDelete).not.toHaveBeenCalled();
  });

  it('reports a stale file that cannot be deleted and exports anyway', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => undefined);
    const db = createTestDb();
    const showError = jest.fn();
    const unregister = registerErrorSink({ db, showError });
    mockDelete.mockImplementation(() => {
      throw new Error('busy');
    });
    mockList.mockReturnValue([cached('old.csv', '.csv')]);

    try {
      await shareCsv('a.csv', 'x');

      // The failure went through `reportError`: recorded in the log and shown as the error toast.
      expect(listErrors(db)).toHaveLength(1);
      expect(listErrors(db)[0]).toMatchObject({
        screen: 'Evolução',
        action: 'exportar CSV',
        message: 'busy',
      });
      expect(showError).toHaveBeenCalledTimes(1);
    } finally {
      unregister();
    }
    expect(mockWrite).toHaveBeenCalledWith('x');
    expect(mockedShare).toHaveBeenCalledTimes(1);
  });

  it('does not open the share panel when the file cannot be written', async () => {
    mockWrite.mockRejectedValue(new Error('disk full'));

    await expect(shareCsv('a.csv', 'x')).rejects.toThrow('disk full');
    expect(mockedShare).not.toHaveBeenCalled();
  });
});
