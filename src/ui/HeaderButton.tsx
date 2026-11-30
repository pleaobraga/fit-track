import { Pressable, StyleSheet } from 'react-native';

import { colors, fontFamilies, radius, spacing } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Icon, type IconName } from '@/ui/Icon';

type Props = { label: string; icon: IconName; onPress: () => void };

/** The small accent button at the top right of a screen: "Novo" on the list, "Salvar" on the form. */
export function HeaderButton({ label, icon, onPress }: Props) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.button, pressed && styles.pressed]}
    >
      <Icon name={icon} size={17} color={colors.background} />
      <AppText variant="label" color={colors.background} style={styles.label}>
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
    gap: 5,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.accent,
  },
  pressed: { opacity: 0.8 },
  label: { fontFamily: fontFamilies.semiBold },
});
