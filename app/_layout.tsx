import { Stack } from 'expo-router';
import { View } from 'react-native';

import { useAppFonts } from '@/theme/fonts';
import { colors } from '@/theme/tokens';

export default function RootLayout() {
  const fontsLoaded = useAppFonts();

  if (!fontsLoaded) {
    return <View style={{ flex: 1, backgroundColor: colors.background }} />;
  }

  return (
    <Stack
      screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }}
    />
  );
}
