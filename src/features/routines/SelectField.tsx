import { Pressable, StyleSheet, View } from 'react-native';

import { useColors, useThemedStyles } from '@/theme/ThemeProvider';
import { radius, spacing, type ColorPalette } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Icon, type IconName } from '@/ui/Icon';

type Props = {
  label: string;
  value: string;
  onPress: () => void;
  /** After the value: the calendar of "Começa em". */
  icon?: IconName;
  /** Before the value: the clock of the rest. */
  leadingIcon?: IconName;
  /** The value is a placeholder, not a choice yet. */
  empty?: boolean;
  /** Its chooser is open: the border and the leading icon turn to the accent. */
  active?: boolean;
};

/** A field that looks like a text field but opens a chooser: the rest time and the start date. */
export function SelectField({ label, value, onPress, icon, leadingIcon, empty, active }: Props) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  return (
    <View style={styles.field}>
      <AppText variant="caption" color={colors.textMuted}>
        {label}
      </AppText>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        onPress={onPress}
        style={({ pressed }) => [styles.input, active && styles.active, pressed && styles.pressed]}
      >
        {leadingIcon ? (
          <Icon
            name={leadingIcon}
            size={17}
            color={active ? colors.accent : colors.textMuted}
            testID={`leading-icon-${leadingIcon}`}
          />
        ) : null}
        <AppText
          variant="body"
          numberOfLines={1}
          color={empty ? colors.textMuted : undefined}
          style={[styles.value, empty && styles.placeholder]}
        >
          {value}
        </AppText>
        {icon ? <Icon name={icon} size={17} color={colors.textMuted} /> : null}
      </Pressable>
    </View>
  );
}

// Same box as `TextField`, so the name and the rest time line up.
const createStyles = (colors: ColorPalette) =>
  StyleSheet.create({
    field: { gap: 5 },
    input: {
      height: 48,
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      paddingHorizontal: spacing.md,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.line1,
      backgroundColor: colors.surface0,
    },
    active: { borderColor: colors.accent },
    placeholder: { letterSpacing: 2 },
    // Lights up under the finger like the other rows (H4).
    pressed: { backgroundColor: colors.surface2 },
    value: { flex: 1 },
  });
