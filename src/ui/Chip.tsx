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
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={[styles.base, selected && styles.selected, dashed && !selected && styles.dashed]}
    >
      <AppText
        variant="label"
        color={selected ? colors.background : colors.textSecondary}
        style={selected && styles.textSelected}
      >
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
      borderColor: colors.surface3,
      backgroundColor: colors.surface1,
      alignItems: 'center',
      justifyContent: 'center',
    },
    selected: { backgroundColor: colors.text, borderColor: colors.text },
    textSelected: { fontFamily: fontFamilies.semiBold },
    dashed: { borderStyle: 'dashed', borderColor: colors.line3, backgroundColor: 'transparent' },
  });
