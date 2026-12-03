import { StyleSheet, Text, View } from 'react-native';

import { useColors, useThemedStyles } from '@/theme/ThemeProvider';
import { fontFamilies, radius, spacing, type ColorPalette } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';

import { describeUsage, type Usage } from './usedIn';

type Props = {
  usages: Usage[];
  /** Workouts with at least one done set of the exercise. */
  workoutCount: number;
};

/**
 * "Usado em Ficha A (variações A1 e A2)", one line per routine that has the exercise, then
 * "Feito em 14 treinos." once it was done, even when no routine has it any more.
 */
export function UsedInNote({ usages, workoutCount }: Props) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  if (usages.length === 0 && workoutCount === 0) return null;
  return (
    <View style={styles.note}>
      {usages.map((usage) => {
        const { routineName, detail } = describeUsage(usage);
        return (
          <AppText
            key={`${routineName}:${usage.variationLabels.join()}`}
            variant="label"
            color={colors.textSecondary}
            style={styles.line}
          >
            {'Usado em '}
            <Text style={styles.routine}>{routineName}</Text>
            {detail}
          </AppText>
        );
      })}
      {workoutCount > 0 ? (
        <AppText variant="label" color={colors.textSecondary} style={styles.line}>
          {workoutCount === 1 ? 'Feito em 1 treino.' : `Feito em ${workoutCount} treinos.`}
        </AppText>
      ) : null}
    </View>
  );
}

const createStyles = (colors: ColorPalette) =>
  StyleSheet.create({
    note: {
      marginTop: spacing.lg,
      padding: spacing.md,
      borderRadius: radius.md,
      backgroundColor: colors.surface1,
    },
    line: { lineHeight: 20 },
    routine: { fontFamily: fontFamilies.semiBold, color: colors.text },
  });
