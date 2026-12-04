import { Pressable, StyleSheet, View } from 'react-native';

import type { AbsenceEntry } from '@/db/repositories/planning';
import { useColors, useThemedStyles } from '@/theme/ThemeProvider';
import { radius, spacing, type ColorPalette } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Icon } from '@/ui/Icon';

type Props = { entry: AbsenceEntry; onUndo: () => void };

/** Today after "Não fui hoje": the routine that was planned, marked in the danger colour, and "Desfazer". */
export function AbsenceCard({ entry, onUndo }: Props) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  return (
    <View testID="absence-card" style={styles.card}>
      <View style={styles.titleRow}>
        <View style={styles.mark}>
          <AppText variant="caption" color={colors.danger} style={styles.letter}>
            {entry.letter}
          </AppText>
        </View>
        <View style={styles.title}>
          <AppText variant="title" numberOfLines={2}>
            {entry.title}
          </AppText>
        </View>
      </View>
      <View style={styles.footer}>
        <AppText variant="label" color={colors.danger}>
          não fui hoje
        </AppText>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Desfazer"
          onPress={onUndo}
          style={({ pressed }) => [styles.undo, pressed && styles.pressed]}
        >
          <Icon name="undo" size={16} color={colors.text} />
          <AppText variant="label">Desfazer</AppText>
        </Pressable>
      </View>
    </View>
  );
}

const createStyles = (colors: ColorPalette) =>
  StyleSheet.create({
    card: {
      marginTop: spacing.sm,
      padding: spacing.lg,
      borderRadius: radius.xl,
      borderWidth: 1,
      borderColor: colors.line1,
      backgroundColor: colors.surface1,
    },
    titleRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
    title: { flex: 1 },
    // The calendar's mark for an absence: the routine letter in an outline of the danger colour.
    mark: {
      width: 24,
      height: 24,
      borderRadius: radius.sm,
      borderWidth: 1,
      borderColor: colors.danger,
      alignItems: 'center',
      justifyContent: 'center',
    },
    letter: { lineHeight: 14 },
    footer: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: spacing.md,
      marginTop: spacing.sm,
    },
    undo: {
      minHeight: 44,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      paddingHorizontal: spacing.md,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.line2,
    },
    pressed: { backgroundColor: colors.surface2 },
  });
