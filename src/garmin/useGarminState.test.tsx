import { act, renderHook, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import { DbProvider } from '@/db/DbProvider';
import { createTestDb } from '@/db/testing/createTestDb';
import { clearSecureStore } from '@/testing/secureStore';

import { saveKey } from './keyStore';
import { resetGarminConnectedForTests, setGarminConnected, useGarminState } from './useGarminState';

const mockFetch = jest.fn();
jest.mock('expo/fetch', () => ({ fetch: (...args: unknown[]) => mockFetch(...args) }));

beforeEach(() => {
  clearSecureStore();
  resetGarminConnectedForTests();
  mockFetch.mockReset();
});

function wrapper(db = createTestDb()) {
  function Wrapper({ children }: { children: ReactNode }) {
    return <DbProvider db={db}>{children}</DbProvider>;
  }
  return Wrapper;
}

describe('useGarminState', () => {
  it('says not connected, and a sync makes no request, with no key', async () => {
    const { result } = await renderHook(() => useGarminState(), { wrapper: wrapper() });
    await waitFor(() => expect(result.current.connected).toBe(false));
    let reason: unknown;
    await act(async () => {
      reason = await result.current.syncNow();
    });
    expect(reason).toBeNull();
    expect(mockFetch).not.toHaveBeenCalled();
  });

  it('says connected with a key, and makes no request until asked', async () => {
    await saveKey('invented-key');
    const { result } = await renderHook(() => useGarminState(), { wrapper: wrapper() });
    await waitFor(() => expect(result.current.connected).toBe(true));
    expect(mockFetch).not.toHaveBeenCalled();
  });

  it('follows a key saved or deleted elsewhere', async () => {
    const { result } = await renderHook(() => useGarminState(), { wrapper: wrapper() });
    await waitFor(() => expect(result.current.connected).toBe(false));
    await act(async () => setGarminConnected(true));
    expect(result.current.connected).toBe(true);
  });
});
