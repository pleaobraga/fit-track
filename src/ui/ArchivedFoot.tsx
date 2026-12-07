import { Pressable, StyleSheet, View } from 'react-native';

import { useColors, useThemedStyles } from '@/theme/ThemeProvider';
import { radius, spacing, type ColorPalette } from '@/theme/tokens';

import { AppText } from './AppText';
import { Icon } from './Icon';

type Props = {
  /** "Arquivada em 30/11/2026" or "Arquivado em 30/11/2026". */
  label: string;
  onRestore: () => void;
};

/**
 * The foot of an archived card (mockups 171 and 176): a recessed strip with the archive day on
 * the left and "Reativar" in the accent on the right, 48 dp tall to touch.
 */
export function ArchivedFoot({ label, onRestore }: Props) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  return (
    <View testID="archived-foot" style={styles.foot}>
      <View style={styles.when}>
        <Icon name="archive" size={15} color={colors.textMuted} />
        <AppText
          variant="caption"
          color={colors.textSecondary}
          numberOfLines={1}
          style={styles.text}
        >
          {label}
        </AppText>
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Reativar"
        onPress={onRestore}
        style={({ pressed }) => [styles.restore, pressed && styles.pressed]}
      >
        <Icon name="upload" size={15} color={colors.accent} />
        <AppText variant="label" color={colors.accent}>
          Reativar
        </AppText>
      </Pressable>
    </View>
  );
}

const createStyles = (colors: ColorPalette) =>
  StyleSheet.create({
    foot: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: spacing.sm,
      paddingLeft: spacing.md,
      paddingRight: spacing.xs,
      borderTopWidth: 1,
      borderTopColor: colors.line1,
      backgroundColor: colors.surface0,
    },
    when: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 7 },
    text: { flexShrink: 1 },
    restore: {
      minHeight: 48,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      paddingHorizontal: spacing.sm,
      borderRadius: radius.md,
    },
    pressed: { backgroundColor: colors.surface2 },
  });
