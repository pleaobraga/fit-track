import type { Database, SqlJsStatic } from 'sql.js';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';

import type { Db } from '@/db/types';

import { openCopy } from '../data/openCopy';
import { Store, type UserSummary } from '../data/store';

export type Data = {
  /** Every phone kept on this computer, oldest first. */
  users: UserSummary[];
  /** The phone on the screen; null when none is kept (the first page shows). */
  current: UserSummary | null;
  /** The copy of the phone on the screen, opened. */
  db: Db | null;
  store: Store;
  sqlJs: SqlJsStatic;
  /** Reads the users again, after a copy is kept, renamed or wiped. */
  reload: (choose?: string) => Promise<void>;
  choose: (id: string) => Promise<void>;
  rename: (id: string, name: string) => Promise<void>;
  remove: (id: string) => Promise<void>;
};

const DataContext = createContext<Data | null>(null);

export function useData(): Data {
  const data = useContext(DataContext);
  if (!data) throw new Error('useData outside DataProvider');
  return data;
}

type Loaded = {
  users: UserSummary[];
  shown: UserSummary | null;
  db: Db | null;
  client: Database | null;
};

/**
 * The copies kept in this browser and the one on the screen, opened with sql.js. Nothing leaves
 * the browser: the copies arrive straight from the phone and are only read here.
 */
export function DataProvider({
  store,
  sqlJs,
  children,
  fallback,
}: {
  store: Store;
  sqlJs: SqlJsStatic;
  children: ReactNode;
  fallback?: ReactNode;
}) {
  const [loaded, setLoaded] = useState<Loaded | null>(null);

  const read = useCallback(async (): Promise<Loaded> => {
    const users = await store.listUsers();
    const current = (await store.currentUser()) ?? null;
    const row = current ? await store.getUser(current.id) : undefined;
    const copy = row ? openCopy(sqlJs, row.bytes) : null;
    if (copy && !copy.ok) return { users, shown: current, db: null, client: null };
    return { users, shown: current, db: copy?.db ?? null, client: copy?.client ?? null };
  }, [store, sqlJs]);
  const load = useCallback(async () => setLoaded(await read()), [read]);

  useEffect(() => {
    let live = true;
    void read().then((next) => {
      if (live) setLoaded(next);
      else next.client?.close();
    });
    return () => {
      live = false;
    };
  }, [read]);
  // The copy on the screen is closed once another one takes its place.
  useEffect(() => () => loaded?.client?.close(), [loaded]);

  const value = useMemo<Data | null>(() => {
    if (!loaded) return null;
    return {
      users: loaded.users,
      current: loaded.shown,
      db: loaded.db,
      store,
      sqlJs,
      reload: async (choose) => {
        if (choose) await store.chooseUser(choose);
        await load();
      },
      choose: async (id) => {
        await store.chooseUser(id);
        await load();
      },
      rename: async (id, name) => {
        await store.renameUser(id, name);
        await load();
      },
      remove: async (id) => {
        await store.removeUser(id);
        await load();
      },
    };
  }, [loaded, store, sqlJs, load]);

  if (!value) return <>{fallback}</>;
  return <DataContext.Provider value={value}>{children}</DataContext.Provider>;
}
