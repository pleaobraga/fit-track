import { Pressable, StyleSheet } from 'react-native';

import { colors, fontFamilies, radius, spacing } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Icon, type IconName } from '@/ui/Icon';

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
  color = colors.text,
  borderColor = color,
  fill = false,
  disabled = false,
}: Props) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        { borderColor },
        fill && styles.fill,
        pressed && styles.pressed,
        disabled && styles.disabled,
      ]}
    >
      <Icon name={icon} size={17} color={color} />
      <AppText variant="label" color={color} style={styles.label}>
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
