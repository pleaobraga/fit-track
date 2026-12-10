/** Empties the in-memory keystore that jest.setup.ts puts in place of expo-secure-store. */
export function clearSecureStore(): void {
  (jest.requireMock('expo-secure-store') as { mockStore: Map<string, string> }).mockStore.clear();
}
