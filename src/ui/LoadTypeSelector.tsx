import type { ReactElement } from 'react';
import { Pressable, StyleSheet } from 'react-native';

import { useColors, useThemedStyles } from '@/theme/ThemeProvider';
import { radius, type ColorPalette } from '@/theme/tokens';

import { AppText } from './AppText';
import { Icon } from './Icon';

/** The selector is under the touch size: this much more is touchable on every side. */
const HIT_SLOP = 8;
/** The compact one is 29 dp high: 10 dp each side take its touch past 48 dp (validation point F). */
const COMPACT_HIT_SLOP = 10;

type Props = {
  /** What it says: "peso total" or "cada lado", in the words of the screen. */
  text: string;
  accessibilityLabel: string;
  onPress: () => void;
  /** The smaller one that sits in a column title (caption type on one line; mockup 139). */
  compact?: boolean;
};

/** The bordered "peso total ⌄" / "cada lado ⌄" that opens the choice of the load type. */
export function LoadTypeSelector({
  text,
  accessibilityLabel,
  onPress,
  compact = false,
}: Props): ReactElement {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      hitSlop={compact ? COMPACT_HIT_SLOP : HIT_SLOP}
      style={({ pressed }) => [
        styles.selector,
        compact && styles.selectorCompact,
        pressed && styles.pressed,
      ]}
    >
      <AppText
        variant={compact ? 'caption' : 'label'}
        color={colors.textSecondary}
        numberOfLines={compact ? 1 : undefined}
      >
        {text}
      </AppText>
      <Icon name="chevron-down" size={compact ? 12 : 14} color={colors.textSecondary} />
    </Pressable>
  );
}

const createStyles = (colors: ColorPalette) =>
  StyleSheet.create({
    // The drawing of the unit selector of the numbers, but with its own insets: the line is not
    // aligned with any column, so it does not take the inset of the unit text.
    selector: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 1,
      paddingVertical: 3,
      paddingLeft: 8,
      paddingRight: 4,
      borderWidth: 1,
      borderColor: colors.line3,
      borderRadius: radius.sm,
    },
    selectorCompact: { paddingVertical: 5, paddingLeft: 8, paddingRight: 3 },
    pressed: { backgroundColor: colors.surface2 },
  });
