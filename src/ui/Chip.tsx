import { Pressable, StyleSheet } from 'react-native';

import { useColors, useThemedStyles } from '@/theme/ThemeProvider';
import { fontFamilies, radius, spacing, type ColorPalette } from '@/theme/tokens';

import { AppText } from './AppText';

type Props = {
  label: string;
  selected: boolean;
  onPress: () => void;
  dashed?: boolean;
};

export function Chip({ label, selected, onPress, dashed = false }: Props) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  const textColor = selected ? colors.accent : dashed ? colors.accent : colors.textSecondary;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={[styles.base, selected && styles.selected, dashed && !selected && styles.dashed]}
    >
      <AppText variant="label" color={textColor} style={selected && styles.textSelected}>
        {label}
      </AppText>
    </Pressable>
  );
}

const createStyles = (colors: ColorPalette) =>
  StyleSheet.create({
    base: {
      minHeight: 44,
      paddingHorizontal: spacing.lg,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.line1,
      backgroundColor: colors.surface0,
      alignItems: 'center',
      justifyContent: 'center',
    },
    // Global tinted filter pill standard (mockup 89): never competes with filled primary CTAs.
    selected: { backgroundColor: colors.accentTile, borderColor: colors.accent },
    textSelected: { fontFamily: fontFamilies.semiBold },
    dashed: { borderStyle: 'dashed', borderColor: colors.accent, backgroundColor: colors.surface0 },
  });
