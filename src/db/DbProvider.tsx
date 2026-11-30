import { createContext, useContext, type ReactNode } from 'react';

import type { Db } from './types';

const DbContext = createContext<Db | null>(null);

type Props = { db: Db; children: ReactNode };

export function DbProvider({ db, children }: Props) {
  return <DbContext.Provider value={db}>{children}</DbContext.Provider>;
}

/** The app's database. Throws when used outside a `DbProvider`. */
export function useDb(): Db {
  const db = useContext(DbContext);
  if (db === null) {
    throw new Error('useDb must be used inside a DbProvider');
  }
  return db;
}
