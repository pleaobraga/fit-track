// Tests `app/_layout.tsx`. It lives here because no test file may sit inside `app/`, where Expo
// Router treats every file as a route.
import { render, screen, waitFor } from '@testing-library/react-native';
import Database from 'better-sqlite3';

import { resetDatabaseForTests } from '@/db/client';

import RootLayout from '../app/_layout';

const mockUseFonts = jest.fn<[boolean, Error | null], []>();
const mockOpenDatabaseSync = jest.fn<Database.Database, []>();

jest.mock('expo-font', () => ({ useFonts: () => mockUseFonts() }));

// The global handlers would replace Jest's own error handler for the rest of this file.
jest.mock('@/errors/globalHandlers', () => ({ installGlobalErrorHandlers: jest.fn() }));

// expo-sqlite has no native module under Jest: an in-memory better-sqlite3 database stands in.
jest.mock('expo-sqlite', () => ({ openDatabaseSync: () => mockOpenDatabaseSync() }));

jest.mock('drizzle-orm/expo-sqlite', () => {
  const actual = jest.requireActual<typeof import('drizzle-orm/better-sqlite3')>(
    'drizzle-orm/better-sqlite3',
  );
  return { drizzle: (client: Database.Database) => actual.drizzle({ client }) };
});

jest.mock('drizzle-orm/expo-sqlite/migrator', () => {
  const actual = jest.requireActual<typeof import('drizzle-orm/better-sqlite3/migrator')>(
    'drizzle-orm/better-sqlite3/migrator',
  );
  const nodePath = jest.requireActual<typeof import('node:path')>('node:path');
  return {
    migrate: async (db: Parameters<typeof actual.migrate>[0]) => {
      actual.migrate(db, { migrationsFolder: nodePath.resolve(process.cwd(), 'drizzle') });
    },
  };
});

let consoleError: jest.SpyInstance;

beforeEach(() => {
  mockUseFonts.mockReset();
  mockOpenDatabaseSync.mockReset();
  resetDatabaseForTests();
  consoleError = jest.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => {
  consoleError.mockRestore();
});

describe('RootLayout', () => {
  it('shows the startup error screen when the fonts fail to load', async () => {
    const failure = new Error('font file missing');
    mockUseFonts.mockReturnValue([false, failure]);
    mockOpenDatabaseSync.mockImplementation(() => new Database(':memory:'));

    await render(<RootLayout />);

    expect(await screen.findByText('Aconteceu um erro')).toBeOnTheScreen();
    expect(screen.getByText('Copiar log')).toBeOnTheScreen();
    await waitFor(() => expect(consoleError).toHaveBeenCalledWith(failure));
  });

  it('shows the startup error screen when the database cannot be opened', async () => {
    const failure = new Error('unable to open database file');
    mockUseFonts.mockReturnValue([true, null]);
    mockOpenDatabaseSync.mockImplementation(() => {
      throw failure;
    });

    await render(<RootLayout />);

    expect(await screen.findByText('Aconteceu um erro')).toBeOnTheScreen();
    expect(screen.getByText('Copiar log')).toBeOnTheScreen();
    await waitFor(() => expect(consoleError).toHaveBeenCalledWith(failure));
  });
});
