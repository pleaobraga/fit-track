/**
 * The one function of `expo-crypto` that the app's database code imports (to make ids when it
 * writes). The site only reads, but the module is imported all the same: here it is the browser's.
 */
export function randomUUID(): string {
  return globalThis.crypto.randomUUID();
}
