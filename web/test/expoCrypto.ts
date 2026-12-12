/** The one function of `expo-crypto` the app's database code uses, for the site's tests. */
export function randomUUID(): string {
  return globalThis.crypto.randomUUID();
}
