import { randomUUID as mockRandomUUID } from 'node:crypto';

// expo-crypto needs its native module, which does not exist under Jest (Node).
// Replace randomUUID with Node's implementation so ids can be generated in tests.
jest.mock('expo-crypto', () => ({
  randomUUID: () => mockRandomUUID(),
}));
