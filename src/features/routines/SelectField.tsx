import { Pressable, StyleSheet, View } from 'react-native';

import { colors, radius, spacing } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Icon, type IconName } from '@/ui/Icon';

type Props = {
  label: string;
  value: string;
  onPress: () => void;
  icon?: IconName;
};

/** A field that looks like a text field but opens a chooser: the rest time and the start date. */
export function SelectField({ label, value, onPress, icon }: Props) {
  return (
    <View style={styles.field}>
      <AppText variant="caption" color={colors.textMuted}>
        {label}
      </AppText>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        onPress={onPress}
        style={({ pressed }) => [styles.input, pressed && styles.pressed]}
      >
        <AppText variant="body" numberOfLines={1} style={styles.value}>
          {value}
        </AppText>
        {icon ? <Icon name={icon} size={17} color={colors.textMuted} /> : null}
      </Pressable>
    </View>
  );
}

// Same box as `TextField`, so the name and the rest time line up.
const styles = StyleSheet.create({
  field: { gap: 5 },
  input: {
    height: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.surface3,
    backgroundColor: colors.surface1,
  },
  pressed: { backgroundColor: colors.surface0 },
  value: { flex: 1 },
});
