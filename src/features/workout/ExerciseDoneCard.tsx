import { StyleSheet, View } from 'react-native';

import { exerciseDoneLine, spokenExerciseDoneLine } from '@/domain/workouts/progress';
import type { WorkoutSet } from '@/domain/workouts/types';
import { useColors, useThemedStyles } from '@/theme/ThemeProvider';
import { fontFamilies, radius, spacing, type ColorPalette } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Button } from '@/ui/Button';

type Props = {
  sets: readonly WorkoutSet[];
  onAddSet: () => void;
};

/**
 * The card of an exercise with every set done: it stops asking for numbers, says how many were
 * done, and offers one more set.
 */
export function ExerciseDoneCard({ sets, onAddSet }: Props) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  return (
    <View style={styles.card}>
      <AppText variant="body" color={colors.text} style={styles.title}>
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
      <View style={styles.action}>
        <Button label="+ Mais uma série" variant="outline" onPress={onAddSet} />
      </View>
    </View>
  );
}

const createStyles = (colors: ColorPalette) =>
  StyleSheet.create({
    card: {
      alignItems: 'center',
      padding: spacing.lg,
      paddingTop: 20,
      borderRadius: radius.xl,
      backgroundColor: colors.surface1,
    },
    title: { fontFamily: fontFamilies.semiBold },
    line: { marginTop: 6 },
    action: { marginTop: 14 },
  });
