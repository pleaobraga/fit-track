import { Pressable, StyleSheet, View } from 'react-native';

import { useColors, useThemedStyles } from '@/theme/ThemeProvider';
import { radius, spacing, type ColorPalette } from '@/theme/tokens';

import { AppText } from './AppText';
import { Icon, type IconName } from './Icon';

/** `dangerText`: red words with no edge, for a quiet destructive foot (mockup 257 Tela 5). */
type Variant = 'primary' | 'tonal' | 'outline' | 'ghost' | 'danger' | 'dangerText';

type Props = {
  label: string;
  onPress: () => void;
  variant: Variant;
  icon?: IconName;
  disabled?: boolean;
  testID?: string;
};

function textColorFor(variant: Variant, colors: ColorPalette): string {
  switch (variant) {
    case 'primary':
      return colors.onAccent;
    case 'tonal':
    case 'outline':
      return colors.text;
    case 'ghost':
      return colors.textSecondary;
    case 'danger':
    case 'dangerText':
      return colors.danger;
  }
}

export function Button({ label, onPress, variant, icon, disabled = false, testID }: Props) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  const textColor = textColorFor(variant, colors);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      testID={testID}
      style={({ pressed }) => [
        styles.base,
        styles[variant],
        pressed && styles.pressed,
        disabled && styles.disabled,
      ]}
    >
      <View style={styles.content}>
        {icon ? <Icon name={icon} size={18} color={textColor} /> : null}
        <AppText variant="heading" color={textColor}>
          {label}
        </AppText>
      </View>
    </Pressable>
  );
}

const createStyles = (colors: ColorPalette) =>
  StyleSheet.create({
    base: {
      minHeight: 50,
      paddingHorizontal: spacing.lg,
      borderRadius: radius.lg,
      alignItems: 'center',
      justifyContent: 'center',
    },
    primary: { backgroundColor: colors.accentFill },
    tonal: { backgroundColor: colors.surface2 },
    outline: { borderWidth: 1, borderColor: colors.line2 },
    ghost: {},
    danger: { borderWidth: 1, borderColor: colors.danger },
    dangerText: {},
    content: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
    pressed: { opacity: 0.8 },
    disabled: { opacity: 0.4 },
  });
