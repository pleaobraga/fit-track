import { Pressable, StyleSheet, View } from 'react-native';

import { useColors, useThemedStyles } from '@/theme/ThemeProvider';
import { radius, spacing, type ColorPalette } from '@/theme/tokens';

import { AppText } from './AppText';
import { Icon } from './Icon';

type Props = {
  /** "Fichas arquivadas" or "Exercícios arquivados". */
  label: string;
  count: number;
  onPress: () => void;
};

/**
 * The row at the end of the Fichas and Exercícios lists that opens the archived ones (mockup 154):
 * the archive icon in a tile, the label, and the count in a pill beside the chevron.
 */
export function ArchivedLink({ label, count, onPress }: Props) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${label} (${count})`}
      onPress={onPress}
      style={({ pressed }) => [styles.link, pressed && styles.pressed]}
    >
      <View testID="archived-tile" style={styles.tile}>
        <Icon name="archive" size={16} color={colors.textMuted} />
      </View>
      <AppText variant="label" color={colors.textSecondary} numberOfLines={1} style={styles.label}>
        {label}
      </AppText>
      <View testID="archived-count" style={styles.count}>
        <AppText variant="caption" color={colors.textSecondary}>
          {String(count)}
        </AppText>
      </View>
      <Icon name="chevron-right" size={17} color={colors.textMuted} />
    </Pressable>
  );
}

const createStyles = (colors: ColorPalette) =>
  StyleSheet.create({
    link: {
      minHeight: 52,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      paddingVertical: 6,
      paddingLeft: spacing.sm,
      paddingRight: spacing.md,
      borderRadius: radius.lg,
      borderWidth: 1,
      borderColor: colors.line1,
      backgroundColor: colors.surface0,
    },
    pressed: { backgroundColor: colors.surface1 },
    tile: {
      width: 34,
      height: 34,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: radius.sm,
      borderWidth: 1,
      borderColor: colors.line1,
      backgroundColor: colors.surface1,
    },
    label: { flex: 1, flexShrink: 1 },
    count: {
      minWidth: 22,
      height: 22,
      paddingHorizontal: 6,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: 11,
      backgroundColor: colors.surface2,
    },
  });
