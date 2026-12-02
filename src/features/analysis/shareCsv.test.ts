import { File } from 'expo-file-system';
import { isAvailableAsync, shareAsync } from 'expo-sharing';

import { shareCsv } from './shareCsv';

const mockCreate = jest.fn();
const mockWrite = jest.fn();
const mockFiles: { directory: unknown; name: string }[] = [];

jest.mock('expo-file-system', () => ({
  Paths: { cache: { uri: 'file:///cache/' } },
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
  mockWrite.mockReset().mockResolvedValue(undefined);
  jest.mocked(File).mockClear();
  mockedAvailable.mockReset().mockResolvedValue(true);
  mockedShare.mockReset().mockResolvedValue(undefined);
});

describe('shareCsv', () => {
  it('writes the file in the cache and opens the share panel with the CSV type', async () => {
    await shareCsv('supino-reto-2026-12-01.csv', 'conteudo');

    expect(mockFiles).toEqual([
      { directory: { uri: 'file:///cache/' }, name: 'supino-reto-2026-12-01.csv' },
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

  it('does not open the share panel when the file cannot be written', async () => {
    mockWrite.mockRejectedValue(new Error('disk full'));

    await expect(shareCsv('a.csv', 'x')).rejects.toThrow('disk full');
    expect(mockedShare).not.toHaveBeenCalled();
  });
});
