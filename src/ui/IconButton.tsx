import { Pressable, StyleSheet } from 'react-native';

import { useThemedStyles } from '@/theme/ThemeProvider';
import { radius, type ColorPalette } from '@/theme/tokens';

import { Icon, type IconName } from './Icon';
import { slopTo48 } from './touch';

type Props = {
  icon: IconName;
  onPress: () => void;
  accessibilityLabel: string;
};

/** A square header button, bordered like `TopBarIconButton` of the workout screens (mockup 159). */
export function IconButton({ icon, onPress, accessibilityLabel }: Props) {
  const styles = useThemedStyles(createStyles);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      // Drawn 44 dp; the touch reaches 48 dp (validation point F).
      hitSlop={slopTo48(44)}
      onPress={onPress}
      style={({ pressed }) => [styles.base, pressed && styles.pressed]}
    >
      <Icon name={icon} testID={`header-icon-${icon}`} />
    </Pressable>
  );
}

const createStyles = (colors: ColorPalette) =>
  StyleSheet.create({
    base: {
      width: 44,
      height: 44,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.line2,
      backgroundColor: colors.surface1,
      alignItems: 'center',
      justifyContent: 'center',
    },
    pressed: { backgroundColor: colors.surface2 },
  });
