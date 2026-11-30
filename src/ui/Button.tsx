import { Pressable, StyleSheet, View, type ViewStyle } from 'react-native';

import { colors, radius, spacing } from '@/theme/tokens';

import { AppText } from './AppText';
import { Icon, type IconName } from './Icon';

type Variant = 'primary' | 'tonal' | 'outline' | 'ghost' | 'danger';

type Props = {
  label: string;
  onPress: () => void;
  variant: Variant;
  icon?: IconName;
  disabled?: boolean;
  testID?: string;
};

const containerStyles: Record<Variant, ViewStyle> = {
  primary: { backgroundColor: colors.accent },
  tonal: { backgroundColor: colors.surface2 },
  outline: { borderWidth: 1, borderColor: colors.line2 },
  ghost: {},
  danger: { borderWidth: 1, borderColor: colors.danger },
};

const textColors: Record<Variant, string> = {
  primary: colors.background,
  tonal: colors.text,
  outline: colors.text,
  ghost: colors.textSecondary,
  danger: colors.danger,
};

export function Button({ label, onPress, variant, icon, disabled = false, testID }: Props) {
  const textColor = textColors[variant];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      testID={testID}
      style={({ pressed }) => [
        styles.base,
        containerStyles[variant],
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

const styles = StyleSheet.create({
  base: {
    minHeight: 50,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.lg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  pressed: { opacity: 0.8 },
  disabled: { opacity: 0.4 },
});
