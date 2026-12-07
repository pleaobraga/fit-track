import { Pressable, StyleSheet, View } from 'react-native';

import { exerciseDoneLine, spokenExerciseDoneLine } from '@/domain/workouts/progress';
import type { WorkoutSet } from '@/domain/workouts/types';
import { useColors, useThemedStyles } from '@/theme/ThemeProvider';
import { fontFamilies, radius, spacing, type ColorPalette } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Icon } from '@/ui/Icon';

type Props = {
  sets: readonly WorkoutSet[];
  onAddSet: () => void;
};

/**
 * The card of an exercise with every set done (mockup 78 D2+): centered check badge,
 * coloured warm-up/work set tags, summary line and wide surface0 "Mais uma série" button with the accent plus icon (mockup 149 · Option 1).
 */
export function ExerciseDoneCard({ sets, onAddSet }: Props) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  const doneSets = sets.filter((set) => set.completedAt !== null);
  const warmupCount = doneSets.filter((set) => set.kind === 'warmup').length;
  const workCount = doneSets.filter((set) => set.kind === 'work').length;

  return (
    <View style={styles.card}>
      <View style={[styles.badge, { backgroundColor: colors.upSurface }]}>
        <Icon name="check" size={22} color={colors.up} />
      </View>
      <AppText variant="heading" color={colors.text} style={styles.title}>
        Séries deste exercício feitas
      </AppText>
      <AppText
        variant="caption"
        color={colors.textMuted}
        style={styles.line}
        accessibilityLabel={spokenExerciseDoneLine(sets)}
      >
        {exerciseDoneLine(sets)}
      </AppText>
      {warmupCount > 0 || workCount > 0 ? (
        <View style={styles.tags}>
          {warmupCount > 0 ? (
            <View style={[styles.pill, { backgroundColor: colors.warmupSetTile }]}>
              <AppText variant="caption" color={colors.warmupSet} style={styles.pillText}>
                {`${warmupCount} aquec.`}
              </AppText>
            </View>
          ) : null}
          {workCount > 0 ? (
            <View style={[styles.pill, { backgroundColor: colors.workSetTile }]}>
              <AppText variant="caption" color={colors.workSet} style={styles.pillText}>
                {`${workCount} trabalho`}
              </AppText>
            </View>
          ) : null}
        </View>
      ) : null}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Mais uma série"
        onPress={onAddSet}
        style={({ pressed }) => [styles.action, pressed && styles.actionPressed]}
      >
        <Icon name="plus" size={16} color={colors.accent} testID="add-set-plus" />
        <AppText variant="label" color={colors.text} style={styles.actionText}>
          Mais uma série
        </AppText>
      </Pressable>
    </View>
  );
}

const createStyles = (colors: ColorPalette) =>
  StyleSheet.create({
    card: {
      alignItems: 'center',
      padding: spacing.lg,
      paddingTop: 22,
      borderRadius: radius.xl,
      borderWidth: 1,
      borderColor: colors.line1,
      backgroundColor: colors.surface1,
    },
    badge: {
      width: 44,
      height: 44,
      borderRadius: radius.full,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: spacing.sm,
    },
    title: { fontFamily: fontFamilies.semiBold, textAlign: 'center' },
    line: { marginTop: 4, textAlign: 'center' },
    tags: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: spacing.sm,
      marginTop: spacing.md,
    },
    pill: {
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderRadius: radius.sm,
    },
    pillText: { fontFamily: fontFamilies.semiBold },
    action: {
      width: '100%',
      minHeight: 48,
      marginTop: spacing.lg,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.line1,
      backgroundColor: colors.surface0,
      flexDirection: 'row',
      gap: 6,
      alignItems: 'center',
      justifyContent: 'center',
    },
    actionPressed: { backgroundColor: colors.surface2 },
    actionText: { fontFamily: fontFamilies.semiBold },
  });
