import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { useColors, useThemedStyles } from '@/theme/ThemeProvider';
import { radius, spacing, type ColorPalette } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Icon, type IconName } from '@/ui/Icon';

type Props = {
  label: string;
  hint?: string;
  /** The hint's colour; muted by default. */
  hintColor?: string;
  /** Optional leading icon tile inside the grouped settings card (mockup 95 Option 1). */
  icon?: IconName;
  iconColor?: string;
  iconBg?: string;
  /** Omits the bottom hairline divider on the last row of a card. */
  last?: boolean;
  /** What shows at the right: a value, an icon. */
  right: ReactNode;
  /** Without it the row is plain information, not a button. */
  onPress?: () => void;
};

/** One line of a grouped settings card (mockup 95 Option 1): icon tile, name/hint, and right value. */
export function SettingRow({
  label,
  hint,
  hintColor,
  icon,
  iconColor,
  iconBg,
  last = false,
  right,
  onPress,
}: Props) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  const content = (
    <>
      {icon ? (
        <View style={[styles.tile, { backgroundColor: iconBg ?? colors.surface0 }]}>
          <Icon
            name={icon}
            size={17}
            color={iconColor ?? colors.textMuted}
            testID={`setting-icon-${icon}`}
          />
        </View>
      ) : null}
      <View style={styles.text}>
        <AppText variant="heading">{label}</AppText>
        {hint ? (
          <AppText variant="caption" color={hintColor ?? colors.textMuted} numberOfLines={1}>
            {hint}
          </AppText>
        ) : null}
      </View>
      <View style={styles.right}>{right}</View>
    </>
  );

  if (!onPress) return <View style={[styles.row, !last && styles.divider]}>{content}</View>;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.row, !last && styles.divider, pressed && styles.pressed]}
    >
      {content}
    </Pressable>
  );
}

const createStyles = (colors: ColorPalette) =>
  StyleSheet.create({
    row: {
      minHeight: 62,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: spacing.md,
      paddingHorizontal: spacing.md,
      paddingVertical: 12,
    },
    divider: {
      borderBottomWidth: 1,
      borderBottomColor: colors.line1,
    },
    tile: {
      width: 34,
      height: 34,
      borderRadius: radius.sm,
      alignItems: 'center',
      justifyContent: 'center',
    },
    text: { flex: 1 },
    right: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs + 2 },
    pressed: { backgroundColor: colors.surface2 },
  });
