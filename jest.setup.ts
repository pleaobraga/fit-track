import 'react-native-gesture-handler/jestSetup';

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

// Reanimated and Worklets need their native runtime. Reanimated's Jest resolver (set in the Jest
// config in package.json) loads its JavaScript implementation, and the mock below gives Gesture
// Handler the UI runtime holder that Worklets only has on a device.
jest.mock('react-native-worklets', () => jest.requireActual('react-native-worklets/src/mock'));

// The date dialog is native. Tests make `open` do what they need.
jest.mock('@react-native-community/datetimepicker', () => ({
  DateTimePickerAndroid: { open: jest.fn(), dismiss: jest.fn() },
}));

// Keeping the screen awake is native. Tests only watch which calls the code makes.
jest.mock('expo-keep-awake', () => ({
  activateKeepAwakeAsync: jest.fn(() => Promise.resolve()),
  deactivateKeepAwake: jest.fn(() => Promise.resolve()),
}));

// Root window background colour is native.
jest.mock('expo-system-ui', () => ({
  setBackgroundColorAsync: jest.fn(() => Promise.resolve()),
}));
