import { drizzle } from 'drizzle-orm/expo-sqlite';
import { migrate } from 'drizzle-orm/expo-sqlite/migrator';
import { openDatabaseSync } from 'expo-sqlite';
import { useEffect, useState } from 'react';

import migrations from '../../drizzle/migrations';

import { seedDatabase } from './seed';
import type { Db } from './types';

const DATABASE_NAME = 'fit-track.db';

let instance: ReturnType<typeof createExpoDb> | undefined;

function createExpoDb() {
  const sqlite = openDatabaseSync(DATABASE_NAME);
  sqlite.execSync('PRAGMA foreign_keys = ON;');
  return drizzle(sqlite);
}

function getExpoDb() {
  instance ??= createExpoDb();
  return instance;
}

/** The app's database, opened once. Only `app/_layout.tsx` may call this. */
export function getDb(): Db {
  return getExpoDb();
}

/** Applies pending migrations, then the initial data. */
export function useDatabaseReady(): { ready: boolean; error: Error | null } {
  const database = getExpoDb();
  const [state, setState] = useState<{ ready: boolean; error: Error | null }>({
    ready: false,
    error: null,
  });

  useEffect(() => {
    let cancelled = false;
    migrate(database, migrations)
      .then(() => {
        seedDatabase(database);
        if (!cancelled) setState({ ready: true, error: null });
      })
      .catch((caught: unknown) => {
        const error = caught instanceof Error ? caught : new Error(String(caught));
        if (!cancelled) setState({ ready: false, error });
      });
    return () => {
      cancelled = true;
    };
  }, [database]);

  return state;
}
