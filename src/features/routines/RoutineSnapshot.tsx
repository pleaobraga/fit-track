import { StyleSheet, View } from 'react-native';

import { formatClockTime } from '@/domain/duration';
import { describeRecurrence, draftVariationLabels } from '@/domain/routines/recurrence';
import type { RoutineDraft } from '@/domain/routines/types';
import { describeSets } from '@/domain/routines/validate';
import { useColors, useThemedStyles } from '@/theme/ThemeProvider';
import { fontFamilies, radius, spacing, type ColorPalette } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Tag } from '@/ui/Tag';

type Props = { routine: RoutineDraft };

function Fact({ label, value }: { label: string; value: string }) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  return (
    <View style={styles.fact}>
      <AppText variant="caption" color={colors.textMuted}>
        {label}
      </AppText>
      <AppText variant="body">{value}</AppText>
    </View>
  );
}

/** A saved version of a routine as plain text: nothing here can be edited. */
export function RoutineSnapshot({ routine }: Props) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  const labels = draftVariationLabels(routine);
  return (
    <View style={styles.box}>
      <Fact label="Nome" value={routine.name} />
      <Fact
        label="Descanso entre séries"
        value={routine.restSeconds === null ? 'não definido' : formatClockTime(routine.restSeconds)}
      />
      <Fact label="Quando ela se repete" value={describeRecurrence(routine.recurrence)} />
      {routine.variations.map((variation, variationIndex) => (
        <View key={variationIndex} style={styles.variation}>
          <AppText variant="heading">{labels[variationIndex]}</AppText>
          {variation.exercises.map((exercise, exerciseIndex) => {
            const sets = describeSets(exercise.sets);
            return (
              <View key={exerciseIndex} style={styles.exercise}>
                <View style={styles.title}>
                  <AppText variant="body" style={styles.name}>
                    {exercise.exerciseName}
                  </AppText>
                  <Tag label={exercise.groupName} />
                </View>
                {sets ? (
                  <AppText variant="caption" color={colors.textMuted}>
                    {sets}
                  </AppText>
                ) : null}
              </View>
            );
          })}
        </View>
      ))}
    </View>
  );
}

const createStyles = (colors: ColorPalette) =>
  StyleSheet.create({
    // Recessed inside the version card it opens from.
    box: {
      gap: spacing.md,
      marginHorizontal: spacing.md,
      marginBottom: spacing.md,
      padding: spacing.md,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.line1,
      backgroundColor: colors.surface0,
    },
    fact: { gap: 2 },
    variation: { gap: spacing.sm },
    exercise: { gap: 3 },
    title: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.sm },
    name: { fontFamily: fontFamilies.semiBold },
  });
