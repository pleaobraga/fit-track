import { createContext, useContext } from 'react';

import type { ErrorEntry } from '@/errors/errorLog';

export type ToastInput = {
  message: string;
  action?: { label: string; onPress: () => void };
};

export type WarningInput = { message: string };

export type ToastApi = {
  /** Shows a confirmation toast. It goes away by itself after 4 seconds. */
  show: (input: ToastInput) => void;
  /** Shows the aviso toast (blue, no button). It goes away by itself after 6 seconds. */
  warn: (input: WarningInput) => void;
  /**
   * Shows the error toast with "Copiar log" for `entry`. It stays until dismissed. `message`
   * takes the place of "Aconteceu um erro". Screens use `reportError` unless they say their own.
   */
  showError: (entry: ErrorEntry, message?: string) => void;
};

export const ToastContext = createContext<ToastApi | null>(null);

/** Shows toasts. Throws when used outside a `ToastProvider`. */
export function useToast(): ToastApi {
  const api = useContext(ToastContext);
  if (api === null) {
    throw new Error('useToast must be used inside a ToastProvider');
  }
  return api;
}
