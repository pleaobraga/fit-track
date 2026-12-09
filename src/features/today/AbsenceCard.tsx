import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import type { AbsenceEntry } from '@/db/repositories/planning';
import { useColors, useThemedStyles } from '@/theme/ThemeProvider';
import { fontFamilies, radius, spacing, type ColorPalette } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Icon } from '@/ui/Icon';
import { TapRoutineTitle } from '@/ui/fullText/TapToReadWhole';

type Props = {
  entry: AbsenceEntry;
  onUndo: () => void;
  /** The absence is of today: the pill says "Não fui hoje"; on another day, "Não fui" (D33). */
  today?: boolean;
  style?: StyleProp<ViewStyle>;
};

/**
 * A day after "Não fui hoje" (mockup 124 option 1): mirrors the Treinos card family with
 * RoutineTitle + red "✕ Não fui hoje" pill, recessed "Passou para o próximo dia" strip,
 * and a full-width "↺ Desfazer falta" footer in surface0. The Calendário Dia shows the same card
 * (mockup 167), with "✕ Não fui" on a day that is not today.
 */
export function AbsenceCard({ entry, onUndo, today = true, style }: Props) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  return (
    <View testID="absence-card" style={[styles.card, style]}>
      <View style={styles.body}>
        <View style={styles.titleRow}>
          <TapRoutineTitle
            testID="absence-title"
            parts={entry.titleParts}
            numberOfLines={2}
            boxStyle={styles.title}
          />
          <View style={styles.pill}>
            <Icon name="close" size={12} color={colors.danger} />
            <AppText variant="caption" color={colors.danger} style={styles.pillText}>
              {today ? 'Não fui hoje' : 'Não fui'}
            </AppText>
          </View>
        </View>
        <View style={styles.detailWell}>
          <Icon name="calendar" size={15} color={colors.textMuted} />
          <AppText variant="label" color={colors.textSecondary} style={styles.detailText}>
            Passou para o próximo dia
          </AppText>
        </View>
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Desfazer falta"
        onPress={onUndo}
        style={({ pressed }) => [styles.footer, pressed && styles.footerPressed]}
      >
        <Icon name="undo" size={15} color={colors.textMuted} />
        <AppText variant="label" color={colors.textSecondary}>
          Desfazer falta
        </AppText>
      </Pressable>
    </View>
  );
}

const createStyles = (colors: ColorPalette) =>
  StyleSheet.create({
    card: {
      marginTop: spacing.sm,
      borderRadius: radius.xl,
      borderWidth: 1,
      borderColor: colors.line1,
      backgroundColor: colors.surface1,
      overflow: 'hidden',
    },
    body: { padding: spacing.lg },
    titleRow: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
    title: { flex: 1 },
    pill: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: radius.sm,
      borderWidth: 1,
      borderColor: colors.dangerLine,
      backgroundColor: colors.dangerSurface,
      marginTop: 4,
    },
    pillText: { fontFamily: fontFamilies.semiBold },
    detailWell: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      marginTop: spacing.md,
      paddingHorizontal: 11,
      paddingVertical: 9,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.line1,
      backgroundColor: colors.surface0,
    },
    detailText: { flex: 1 },
    footer: {
      minHeight: 48,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 7,
      borderTopWidth: 1,
      borderTopColor: colors.line1,
      backgroundColor: colors.surface0,
      paddingHorizontal: spacing.lg,
    },
    footerPressed: { backgroundColor: colors.surface2 },
  });
