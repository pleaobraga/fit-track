import { useEffect } from 'react';

/** Screens that show watch data read again when a sync stores something or the connection changes. */
const listeners = new Set<() => void>();

export function notifyGarminChanged(): void {
  listeners.forEach((listener) => listener());
}

/** Runs `reload` whenever `notifyGarminChanged` is called, while the caller is mounted. */
export function useReloadOnGarminChanged(reload: () => void): void {
  useEffect(() => {
    listeners.add(reload);
    return () => {
      listeners.delete(reload);
    };
  }, [reload]);
}
