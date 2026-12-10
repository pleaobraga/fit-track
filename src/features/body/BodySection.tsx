import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { useColors, useThemedStyles } from '@/theme/ThemeProvider';
import { fontFamilies, type ColorPalette } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';

/** A section of the Saúde tab: its title in capitals, then its content. */
export function BodySection({
  title,
  first = false,
  children,
}: {
  title: string;
  first?: boolean;
  children: ReactNode;
}) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  return (
    <View style={first ? styles.first : styles.section}>
      <AppText variant="caption" color={colors.textMuted} style={styles.title}>
        {title.toUpperCase()}
      </AppText>
      {children}
    </View>
  );
}

/** The card a section draws its numbers in. */
export function BodyCard({
  children,
  testID,
  onPress,
}: {
  children: ReactNode;
  testID?: string;
  /** A tap on the card opens its history. */
  onPress?: () => void;
}) {
  const styles = useThemedStyles(createStyles);
  if (onPress === undefined) {
    return (
      <View style={styles.card} testID={testID}>
        {children}
      </View>
    );
  }
  return (
    <Pressable
      testID={testID}
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
    >
      {children}
    </Pressable>
  );
}

const createStyles = (colors: ColorPalette) =>
  StyleSheet.create({
    first: { marginTop: 4 },
    pressed: { opacity: 0.8 },
    section: { marginTop: 16 },
    title: {
      fontFamily: fontFamilies.semiBold,
      fontSize: 12.5,
      lineHeight: 16,
      letterSpacing: 0.6,
      marginLeft: 2,
      marginBottom: 6,
    },
    card: {
      borderRadius: 18,
      borderWidth: 1,
      borderColor: colors.line1,
      backgroundColor: colors.surface1,
      padding: 14,
    },
  });
