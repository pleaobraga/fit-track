import { Pressable, StyleSheet } from 'react-native';

import { useColors, useThemedStyles } from '@/theme/ThemeProvider';
import { fontFamilies, radius, spacing, type ColorPalette } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { slopTo48 } from './touch';
import { Icon, type IconName } from '@/ui/Icon';

type Props = { label: string; accessibilityLabel?: string; icon: IconName; onPress: () => void };

/** The small accent button at the top right of a screen: "Novo" on the list, "Salvar" on the form. */
export function HeaderButton({ label, accessibilityLabel, icon, onPress }: Props) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      // Drawn 44 dp high; the touch reaches 48 dp (validation point F).
      hitSlop={slopTo48(44)}
      onPress={onPress}
      style={({ pressed }) => [styles.button, pressed && styles.pressed]}
    >
      <Icon name={icon} size={17} color={colors.onAccent} />
      <AppText variant="label" color={colors.onAccent} style={styles.label}>
        {label}
      </AppText>
    </Pressable>
  );
}

const createStyles = (colors: ColorPalette) =>
  StyleSheet.create({
    button: {
      minHeight: 44,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      paddingHorizontal: spacing.md,
      borderRadius: radius.md,
      backgroundColor: colors.accentFill,
    },
    pressed: { opacity: 0.8 },
    label: { fontFamily: fontFamilies.semiBold },
  });
