import { Stack } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { getDb, useDatabaseReady } from '@/db/client';
import { DbProvider } from '@/db/DbProvider';
import { ErrorBoundary } from '@/errors/ErrorBoundary';
import { ErrorSinkRegistration } from '@/errors/ErrorSinkRegistration';
import { installGlobalErrorHandlers } from '@/errors/globalHandlers';
import { StartupErrorScreen } from '@/errors/StartupErrorScreen';
import { useAppFonts } from '@/theme/fonts';
import { ThemeProvider, useColors } from '@/theme/ThemeProvider';
import { colors as defaultColors } from '@/theme/tokens';
import { FullTextProvider } from '@/ui/fullText/FullTextProvider';
import { ToastProvider } from '@/ui/toast/ToastProvider';

// Once, as soon as the app loads: later errors, even outside React, go through `reportError`.
installGlobalErrorHandlers();

function AppStack() {
  const colors = useColors();
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: colors.background },
      }}
    />
  );
}

export default function RootLayout() {
  const fonts = useAppFonts();
  const database = useDatabaseReady();

  // Opening the database or loading the fonts failed. These happen before the error boundary and
  // the error log exist, so the error cannot be recorded, only shown and copied.
  const startupError = database.error ?? fonts.error;
  if (startupError) {
    return <StartupErrorScreen error={startupError} />;
  }

  if (!fonts.loaded || !database.ready) {
    return <View style={{ flex: 1, backgroundColor: defaultColors.background }} />;
  }

  return (
    // Gesture Handler needs this view around everything it can recognize gestures in, such as the
    // reorderable list of the routine editor.
    <GestureHandlerRootView style={styles.root}>
      <DbProvider db={getDb()}>
        <ThemeProvider>
          <ToastProvider>
            <ErrorSinkRegistration />
            <ErrorBoundary screen="app">
              <FullTextProvider>
                <AppStack />
              </FullTextProvider>
            </ErrorBoundary>
          </ToastProvider>
        </ThemeProvider>
      </DbProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({ root: { flex: 1 } });
