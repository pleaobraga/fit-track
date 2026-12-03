import { StyleSheet, View } from 'react-native';

import type { PlannedEntry } from '@/db/repositories/planning';
import { formatMinutes } from '@/domain/workouts/estimate';
import { useColors, useThemedStyles } from '@/theme/ThemeProvider';
import { radius, spacing, type ColorPalette } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Button } from '@/ui/Button';
import { Icon } from '@/ui/Icon';

import { RoutineGroups } from '../routines/RoutineGroups';

type Props = { entry: PlannedEntry; onStart: () => void };

function exerciseCountText(count: number): string {
  return count === 1 ? '1 exercício' : `${count} exercícios`;
}

/** The routine planned for today: title, size, estimate, muscle groups and "Começar treino". */
export function PlannedCard({ entry, onStart }: Props) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  return (
    <View testID="planned-card" style={styles.card}>
      <AppText variant="title" numberOfLines={2}>
        {entry.title}
      </AppText>
      <View style={styles.details}>
        <View style={styles.detail}>
          <Icon name="dumbbell" size={16} color={colors.textSecondary} />
          <AppText variant="label" color={colors.textSecondary}>
            {exerciseCountText(entry.exerciseCount)}
          </AppText>
        </View>
        <View style={styles.detail}>
          <Icon name="clock" size={16} color={colors.textSecondary} />
          <AppText variant="label" color={colors.textSecondary}>
            {`cerca de ${formatMinutes(entry.estimatedSeconds)}`}
          </AppText>
        </View>
      </View>
      <RoutineGroups groups={entry.groups} />
      <View style={styles.action}>
        <Button label="Começar treino" icon="play" variant="primary" onPress={onStart} />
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
      backgroundColor: colors.surface1,
    },
    details: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg, marginTop: spacing.xs },
    detail: { flexDirection: 'row', alignItems: 'center', gap: 6 },
    action: { marginTop: spacing.lg },
  });
