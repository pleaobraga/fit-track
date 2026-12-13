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

// The Android keystore is native. Tests get an in-memory store; `clearSecureStore` (src/testing)
// empties it.
jest.mock('expo-secure-store', () => {
  const store = new Map<string, string>();
  return {
    __esModule: true,
    mockStore: store,
    getItemAsync: jest.fn((key: string) => Promise.resolve(store.get(key) ?? null)),
    setItemAsync: jest.fn((key: string, value: string) => {
      store.set(key, value);
      return Promise.resolve();
    }),
    deleteItemAsync: jest.fn((key: string) => {
      store.delete(key);
      return Promise.resolve();
    }),
  };
});

// A list (FlatList, SectionList) puts off rendering more rows by 50 ms. Under Jest that timer fires
// between a test's awaits, outside act(), and React warns. Here the list renders them at once,
// inside the act() of the render or event that asked for them.
{
  const VirtualizedList = jest.requireActual<{
    default: { prototype: { _scheduleCellsToRenderUpdate: () => void } };
  }>('@react-native/virtualized-lists/Lists/VirtualizedList').default;
  VirtualizedList.prototype._scheduleCellsToRenderUpdate = function update(this: {
    _updateCellsToRender: () => void;
  }) {
    this._updateCellsToRender();
  };
}
