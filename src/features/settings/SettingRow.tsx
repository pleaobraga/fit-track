import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { useColors, useThemedStyles } from '@/theme/ThemeProvider';
import { spacing, type ColorPalette } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';

type Props = {
  label: string;
  hint?: string;
  /** What shows at the right: a value, an icon. */
  right: ReactNode;
  /** Without it the row is plain information, not a button. */
  onPress?: () => void;
};

/** One line of the settings list: name and hint at the left, the value at the right. */
export function SettingRow({ label, hint, right, onPress }: Props) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  const content = (
    <>
      <View style={styles.text}>
        <AppText variant="heading">{label}</AppText>
        {hint ? (
          <AppText variant="caption" color={colors.textMuted}>
            {hint}
          </AppText>
        ) : null}
      </View>
      <View style={styles.right}>{right}</View>
    </>
  );

  if (!onPress) return <View style={styles.row}>{content}</View>;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
      {content}
    </Pressable>
  );
}

const createStyles = (colors: ColorPalette) =>
  StyleSheet.create({
    row: {
      minHeight: 64,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: spacing.md,
      paddingVertical: spacing.md,
      borderBottomWidth: 1,
      borderBottomColor: colors.line1,
    },
    text: { flex: 1 },
    right: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs + 2 },
    pressed: { backgroundColor: colors.surface0 },
  });
