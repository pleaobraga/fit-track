import { Pressable, StyleSheet } from 'react-native';

import { useColors, useThemedStyles } from '@/theme/ThemeProvider';
import { fontFamilies, radius, type ColorPalette } from '@/theme/tokens';

import { AppText } from './AppText';
import { Icon, type IconName } from './Icon';

type Props = {
  label: string;
  selected: boolean;
  onPress: () => void;
  dashed?: boolean;
  /** Before the label, in the colour of the label: the plus of "+ Outro" (mockup 156). */
  icon?: IconName;
};

export function Chip({ label, selected, onPress, dashed = false, icon }: Props) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  const textColor = selected ? colors.accent : dashed ? colors.accent : colors.textSecondary;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      hitSlop={CHIP_HIT_SLOP}
      onPress={onPress}
      style={[styles.base, selected && styles.selected, dashed && !selected && styles.dashed]}
    >
      {icon ? <Icon name={icon} size={14} color={textColor} testID={`chip-icon-${icon}`} /> : null}
      <AppText variant="label" color={textColor} style={selected && styles.textSelected}>
        {label}
      </AppText>
    </Pressable>
  );
}

// Visual pill stays compact (32 dp) per mockups 89/93/94/96 while keeping a 48 dp touch target.
const CHIP_HIT_SLOP = { top: 8, bottom: 8 } as const;

const createStyles = (colors: ColorPalette) =>
  StyleSheet.create({
    base: {
      minHeight: 32,
      paddingVertical: 6,
      paddingHorizontal: 13,
      borderRadius: radius.full,
      borderWidth: 1,
      borderColor: colors.line1,
      backgroundColor: colors.surface0,
      flexDirection: 'row',
      gap: 5,
      alignItems: 'center',
      justifyContent: 'center',
    },
    // Global tinted filter pill standard (mockup 89): never competes with filled primary CTAs.
    selected: { backgroundColor: colors.accentTile, borderColor: colors.accent },
    textSelected: { fontFamily: fontFamilies.semiBold },
    dashed: { borderStyle: 'dashed', borderColor: colors.accent, backgroundColor: colors.surface0 },
  });
