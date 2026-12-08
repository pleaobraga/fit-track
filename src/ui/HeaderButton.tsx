import { Pressable, StyleSheet } from 'react-native';

import { useColors, useThemedStyles } from '@/theme/ThemeProvider';
import { fontFamilies, radius, spacing, type ColorPalette } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { slopTo48 } from './touch';
import { Icon, type IconName } from '@/ui/Icon';

type Props = {
  label: string;
  accessibilityLabel?: string;
  icon: IconName;
  onPress: () => void;
  /**
   * 'accent' (default): the filled button. 'dark': the tactile one beside it, on surface1 with the
   * turquoise icon ("Locais", mockup 201 · 2), so it does not compete with the filled one.
   */
  variant?: 'accent' | 'dark';
};

/** The small accent button at the top right of a screen: "Novo" on the list, "Salvar" on the form. */
export function HeaderButton({
  label,
  accessibilityLabel,
  icon,
  onPress,
  variant = 'accent',
}: Props) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  const dark = variant === 'dark';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      // Drawn 44 dp high; the touch reaches 48 dp (validation point F).
      hitSlop={slopTo48(44)}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        dark && styles.dark,
        pressed && (dark ? styles.darkPressed : styles.pressed),
      ]}
    >
      <Icon name={icon} size={17} color={dark ? colors.warmup : colors.onAccent} />
      <AppText variant="label" color={dark ? colors.text : colors.onAccent} style={styles.label}>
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
    dark: { borderWidth: 1, borderColor: colors.line1, backgroundColor: colors.surface1 },
    darkPressed: { backgroundColor: colors.surface2 },
    label: { fontFamily: fontFamilies.semiBold },
  });
