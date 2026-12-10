import * as SecureStore from 'expo-secure-store';

/**
 * The Garmin personal API key lives only in the Android keystore, never in the database, the
 * error log or a rendered text. One entry.
 */
const KEY_ENTRY = 'garmin.personal-api-key';

/** The bullets drawn before the last four characters, at most. */
const MAX_BULLETS = 30;
const VISIBLE_TAIL = 4;

/** The key as pasted, without any whitespace (a copy often brings a line break or a space). */
export function cleanKey(raw: string): string {
  return raw.replace(/\s+/g, '');
}

/** Bullets and the last four characters; a key of four characters or fewer is all bullets. */
export function maskKey(key: string): string {
  if (key.length <= VISIBLE_TAIL) return '•'.repeat(key.length);
  const hidden = Math.min(key.length - VISIBLE_TAIL, MAX_BULLETS);
  return '•'.repeat(hidden) + key.slice(-VISIBLE_TAIL);
}

export async function readKey(): Promise<string | null> {
  const value = await SecureStore.getItemAsync(KEY_ENTRY);
  return value === null || value === '' ? null : value;
}

/** Stores the cleaned key; false (and nothing stored) when nothing is left after cleaning. */
export async function saveKey(raw: string): Promise<boolean> {
  const key = cleanKey(raw);
  if (key === '') return false;
  await SecureStore.setItemAsync(KEY_ENTRY, key);
  return true;
}

export async function deleteKey(): Promise<void> {
  await SecureStore.deleteItemAsync(KEY_ENTRY);
}
