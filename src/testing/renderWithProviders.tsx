import { render } from '@testing-library/react-native';
import type { ReactElement } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { DbProvider } from '@/db/DbProvider';
import { createTestDb } from '@/db/testing/createTestDb';
import type { Db } from '@/db/types';
import { ErrorSinkRegistration } from '@/errors/ErrorSinkRegistration';
import { ThemeProvider } from '@/theme/ThemeProvider';
import { ToastProvider } from '@/ui/toast/ToastProvider';

type Options = { db?: Db };

/**
 * Renders `ui` inside the app's providers: the database (a fresh in-memory one unless `db` is
 * given), the active colour theme, the toasts and the connection that sends `reportError` to both.
 * For tests only. The toasts are swiped away with a gesture, so everything sits inside a
 * `GestureHandlerRootView`.
 */
export async function renderWithProviders(ui: ReactElement, options: Options = {}) {
  const db = options.db ?? createTestDb();
  const result = await render(
    <GestureHandlerRootView>
      <DbProvider db={db}>
        <ThemeProvider>
          <ToastProvider>
            <ErrorSinkRegistration />
            {ui}
          </ToastProvider>
        </ThemeProvider>
      </DbProvider>
    </GestureHandlerRootView>,
  );
  return { ...result, db };
}
