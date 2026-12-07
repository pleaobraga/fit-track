import { Pressable, StyleSheet } from 'react-native';

import { useColors } from '@/theme/ThemeProvider';
import { fontFamilies, radius, spacing } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Icon, type IconName } from '@/ui/Icon';
import { slopTo48 } from '@/ui/touch';

type Props = {
  label: string;
  icon: IconName;
  onPress: () => void;
  /** The colour of the label and the icon; the outline too unless `borderColor` says otherwise. */
  color?: string;
  borderColor?: string;
  /** Share the row's width equally with the other buttons of the row. */
  fill?: boolean;
  /** Dimmed and without action. */
  disabled?: boolean;
};

/** A 44 pt button with an outline, an icon and a label: the secondary actions of a screen. */
export function OutlinedAction({
  label,
  icon,
  onPress,
  color,
  borderColor,
  fill = false,
  disabled = false,
}: Props) {
  const colors = useColors();
  const ink = color ?? colors.text;
  const outline = borderColor ?? ink;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      // Drawn 44 dp high; the touch reaches 48 dp (validation point F).
      hitSlop={slopTo48(44)}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        { borderColor: outline },
        fill && styles.fill,
        pressed && styles.pressed,
        disabled && styles.disabled,
      ]}
    >
      <Icon name={icon} size={17} color={ink} />
      <AppText variant="label" color={ink} style={styles.label}>
        {label}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: spacing.md,
    borderWidth: 1,
    borderRadius: radius.md,
  },
  fill: { flex: 1 },
  pressed: { opacity: 0.8 },
  disabled: { opacity: 0.4 },
  label: { fontFamily: fontFamilies.medium },
});
