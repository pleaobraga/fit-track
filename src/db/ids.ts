import { randomUUID } from 'expo-crypto';

/** Generates a new UUID for a record, on the device. */
export function newId(): string {
  return randomUUID();
}
