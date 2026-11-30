import { randomUUID as mockRandomUUID } from 'node:crypto';

// expo-crypto needs its native module, which does not exist under Jest (Node).
// Replace randomUUID with Node's implementation so ids can be generated in tests.
jest.mock('expo-crypto', () => ({
  randomUUID: () => mockRandomUUID(),
}));

// Under Jest the Expo config is empty. Serve the real one from app.json, so the app version
// has a single source of truth in tests too.
jest.mock('expo-constants', () => {
  const actual = jest.requireActual<{ default: object }>('expo-constants');
  return {
    __esModule: true,
    ...actual,
    default: { ...actual.default, expoConfig: jest.requireActual('./app.json').expo },
  };
});
