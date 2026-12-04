import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { useColors, useThemedStyles } from '@/theme/ThemeProvider';
import { radius, spacing, type ColorPalette } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Icon, type IconName } from '@/ui/Icon';

type Props = {
  label: string;
  icon: IconName;
  /** Optional colour for the icon (e.g. accent / warmup on recessed panels). */
  iconColor?: string;
  /** Draws the fact inside a recessed surface0 + line1 tactile block (mockups 80 and 83). */
  well?: boolean;
  /** Makes the fact tappable, with a pencil beside the label to say it can be changed. */
  onPress?: () => void;
  /** Cuts the value to this many lines, with an ellipsis. Default: it wraps as long as it needs. */
  numberOfLines?: number;
  children: ReactNode;
};

/** One fact about a workout, such as its day or its duration: a small label with an icon, and the value under it. */
export function Fact({
  label,
  icon,
  iconColor,
  well = false,
  onPress,
  numberOfLines,
  children,
}: Props) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  const content = (
    <>
      <View style={styles.label}>
        <AppText variant="caption" color={colors.textMuted}>
          {label}
        </AppText>
        {onPress ? <Icon name="edit" size={11} color={colors.textMuted} /> : null}
      </View>
      <View style={styles.valueRow}>
        <Icon name={icon} size={14} color={iconColor ?? colors.textMuted} />
        <AppText
          variant="number"
          numberOfLines={numberOfLines}
          style={[styles.valueText, well && styles.wellValue]}
        >
          {children}
        </AppText>
      </View>
    </>
  );
  if (!onPress) return <View style={[styles.fact, well && styles.well]}>{content}</View>;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [
        styles.fact,
        styles.touch,
        well && styles.well,
        pressed && styles.pressed,
      ]}
    >
      {content}
    </Pressable>
  );
}

const createStyles = (colors: ColorPalette) =>
  StyleSheet.create({
    fact: { gap: 4 },
    touch: { minHeight: 44, justifyContent: 'center' },
    well: {
      flex: 1,
      paddingHorizontal: 10,
      paddingVertical: 8,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.line1,
      backgroundColor: colors.surface0,
    },
    valueRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
    valueText: { flexShrink: 1 },
    wellValue: { fontSize: 16, lineHeight: 20 },
    label: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
    pressed: { opacity: 0.7 },
  });
