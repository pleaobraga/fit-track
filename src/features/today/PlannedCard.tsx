import { Pressable, StyleSheet, View } from 'react-native';

import type { PlannedEntry } from '@/db/repositories/planning';
import { formatEstimate } from '@/domain/workouts/estimate';
import { useColors, useThemedStyles } from '@/theme/ThemeProvider';
import { fontFamilies, radius, spacing, type ColorPalette } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Button } from '@/ui/Button';
import { Icon } from '@/ui/Icon';
import { RoutineTitle } from '@/ui/RoutineTitle';

import { RoutineGroups } from '../routines/RoutineGroups';

type Props = {
  entry: PlannedEntry;
  onStart: () => void;
  /** Optional "Não fui hoje" footer action shown on TodayScreen (mockup 76 B2). */
  onAbsence?: () => void;
  /** Shows the "PROGRAMADA PARA HOJE" micro-header inside the card (mockup 76 B2). */
  headerLabel?: string;
};

function exerciseCountText(count: number): string {
  return count === 1 ? '1 exercício' : `${count} exercícios`;
}

/** The routine planned for today (mockup 76 B2): recessed stat blocks, groups, CTA and optional absence footer. */
export function PlannedCard({ entry, onStart, onAbsence, headerLabel }: Props) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  return (
    <View testID="planned-card" style={styles.card}>
      <View style={styles.body}>
        {headerLabel ? (
          <View style={styles.headerRow}>
            <View style={[styles.badgeIcon, { backgroundColor: colors.accentTile }]}>
              <Icon name="calendar" size={12} color={colors.accent} />
            </View>
            <AppText variant="caption" color={colors.accent} style={styles.headerLabel}>
              {headerLabel}
            </AppText>
          </View>
        ) : null}
        <RoutineTitle parts={entry.titleParts} />
        <RoutineGroups groups={entry.groups} />
        <View style={styles.stats}>
          <View style={styles.statBox}>
            <AppText variant="caption" color={colors.textMuted}>
              Exercícios
            </AppText>
            <View style={styles.statValueRow}>
              <View style={[styles.statIcon, { backgroundColor: colors.accentTile }]}>
                <Icon name="dumbbell" size={14} color={colors.accent} />
              </View>
              <AppText variant="label" color={colors.text} style={styles.statValue}>
                {exerciseCountText(entry.exerciseCount)}
              </AppText>
            </View>
          </View>
          <View style={styles.statBox}>
            <AppText variant="caption" color={colors.textMuted}>
              Estimativa
            </AppText>
            <View style={styles.statValueRow}>
              <View style={[styles.statIcon, { backgroundColor: colors.warmupTile }]}>
                <Icon name="clock" size={14} color={colors.warmup} />
              </View>
              <AppText variant="label" color={colors.text} style={styles.statValue}>
                {formatEstimate(entry.estimatedSeconds)}
              </AppText>
            </View>
          </View>
        </View>
        <View style={styles.action}>
          <Button label="Começar treino" icon="play" variant="primary" onPress={onStart} />
        </View>
      </View>
      {onAbsence ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Não fui hoje"
          onPress={onAbsence}
          style={({ pressed }) => [styles.footer, pressed && styles.footerPressed]}
        >
          <Icon name="close" size={15} color={colors.textMuted} />
          <AppText variant="label" color={colors.textSecondary}>
            Não fui hoje
          </AppText>
        </Pressable>
      ) : null}
    </View>
  );
}

const createStyles = (colors: ColorPalette) =>
  StyleSheet.create({
    card: {
      // 8 dp under the date in every state of the day (mockup 150, D11).
      marginTop: spacing.sm,
      borderRadius: radius.xl,
      borderWidth: 1,
      borderColor: colors.line1,
      backgroundColor: colors.surface1,
      overflow: 'hidden',
    },
    body: { padding: spacing.lg },
    headerRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      marginBottom: spacing.xs,
    },
    badgeIcon: {
      width: 22,
      height: 22,
      borderRadius: 6,
      alignItems: 'center',
      justifyContent: 'center',
    },
    headerLabel: {
      fontFamily: fontFamilies.semiBold,
      textTransform: 'uppercase',
      letterSpacing: 0.6,
    },
    stats: {
      flexDirection: 'row',
      gap: spacing.sm,
      marginTop: spacing.md,
    },
    statBox: {
      flex: 1,
      paddingHorizontal: 10,
      paddingVertical: 10,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.line1,
      backgroundColor: colors.surface0,
      gap: 6,
    },
    statValueRow: { flexDirection: 'row', alignItems: 'center', gap: 7 },
    statIcon: {
      width: 24,
      height: 24,
      borderRadius: 7,
      alignItems: 'center',
      justifyContent: 'center',
      flexShrink: 0,
    },
    statValue: { flex: 1, fontFamily: fontFamilies.semiBold },
    action: { marginTop: spacing.lg },
    footer: {
      minHeight: 48,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      borderTopWidth: 1,
      borderTopColor: colors.line1,
      backgroundColor: colors.surface0,
      paddingHorizontal: spacing.lg,
    },
    footerPressed: { backgroundColor: colors.surface2 },
  });
