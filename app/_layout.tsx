import { Stack } from 'expo-router';
import { View } from 'react-native';

import { getDb, useDatabaseReady } from '@/db/client';
import { DbProvider } from '@/db/DbProvider';
import { ErrorBoundary } from '@/errors/ErrorBoundary';
import { ErrorSinkRegistration } from '@/errors/ErrorSinkRegistration';
import { installGlobalErrorHandlers } from '@/errors/globalHandlers';
import { StartupErrorScreen } from '@/errors/StartupErrorScreen';
import { useAppFonts } from '@/theme/fonts';
import { colors } from '@/theme/tokens';
import { ToastProvider } from '@/ui/toast/ToastProvider';

// Once, as soon as the app loads: later errors, even outside React, go through `reportError`.
installGlobalErrorHandlers();

export default function RootLayout() {
  const fontsLoaded = useAppFonts();
  const { ready, error } = useDatabaseReady();

  // The database is not available here, so the error cannot be recorded, only shown and copied.
  if (error) {
    return <StartupErrorScreen error={error} />;
  }

  if (!fontsLoaded || !ready) {
    return <View style={{ flex: 1, backgroundColor: colors.background }} />;
  }

  return (
    <DbProvider db={getDb()}>
      <ToastProvider>
        <ErrorSinkRegistration />
        <ErrorBoundary screen="app">
          <Stack
            screenOptions={{
              headerShown: false,
              contentStyle: { backgroundColor: colors.background },
            }}
          />
        </ErrorBoundary>
      </ToastProvider>
    </DbProvider>
  );
}
