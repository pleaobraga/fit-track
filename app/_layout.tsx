import { Stack } from 'expo-router';
import { View } from 'react-native';

import { getDb, useDatabaseReady } from '@/db/client';
import { DbProvider } from '@/db/DbProvider';
import { useAppFonts } from '@/theme/fonts';
import { colors, spacing } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';

export default function RootLayout() {
  const fontsLoaded = useAppFonts();
  const { ready, error } = useDatabaseReady();

  // Placeholder: the shared error path arrives with the error-handling task.
  if (error) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.background, padding: spacing.xl }}>
        <AppText variant="body">Aconteceu um erro</AppText>
      </View>
    );
  }

  if (!fontsLoaded || !ready) {
    return <View style={{ flex: 1, backgroundColor: colors.background }} />;
  }

  return (
    <DbProvider db={getDb()}>
      <Stack
        screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }}
      />
    </DbProvider>
  );
}
