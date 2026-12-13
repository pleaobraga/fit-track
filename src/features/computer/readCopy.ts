import { sql } from 'drizzle-orm';
import * as Device from 'expo-device';
import { File, Paths } from 'expo-file-system';

import { getDataIdentity } from '@/db/repositories/computer';
import type { Db } from '@/db/types';

import type { PhoneCopy } from './types';

/** The phone's own name (Configurações › Sobre o telefone), as the computer shows it (286). */
export function phoneName(): string {
  const name = (Device.deviceName ?? Device.modelName ?? '').trim();
  return (name || 'Celular').slice(0, 100);
}

/**
 * A copy of the whole database, made with `VACUUM INTO` a cache file, read and deleted. The
 * identity is made before the copy, so the copy carries it.
 */
export async function readCopy(db: Db): Promise<PhoneCopy> {
  const identity = getDataIdentity(db);
  const file = new File(Paths.cache, 'fit-track-copia.db');
  if (file.exists) file.delete();
  try {
    const path = decodeURI(file.uri.replace(/^file:\/\//, ''));
    db.run(sql.raw(`VACUUM INTO '${path.replace(/'/g, "''")}'`));
    const bytes = await file.bytes();
    return { identity, name: phoneName(), bytes };
  } finally {
    if (file.exists) file.delete();
  }
}
