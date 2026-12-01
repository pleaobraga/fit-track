import { StyleSheet, View } from 'react-native';

import { formatSeconds } from '@/domain/duration';
import { describeRecurrence, variationLabel } from '@/domain/routines/recurrence';
import type { RoutineDraft } from '@/domain/routines/types';
import { describeSets } from '@/domain/routines/validate';
import { colors, fontFamilies, radius, spacing } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Tag } from '@/ui/Tag';

type Props = { routine: RoutineDraft };

function Fact({ label, value }: { label: string; value: string }) {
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
  const total = routine.variations.length;
  return (
    <View style={styles.box}>
      <Fact label="Nome" value={routine.name} />
      <Fact
        label="Descanso entre séries"
        value={routine.restSeconds === null ? 'não definido' : formatSeconds(routine.restSeconds)}
      />
      <Fact label="Quando ela se repete" value={describeRecurrence(routine.recurrence)} />
      {routine.variations.map((variation, variationIndex) => (
        <View key={variationIndex} style={styles.variation}>
          <AppText variant="heading">
            {variationLabel(routine.name, variationIndex, total, variation.name ?? null)}
          </AppText>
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

const styles = StyleSheet.create({
  box: {
    gap: spacing.md,
    marginTop: spacing.md,
    padding: spacing.lg,
    borderRadius: radius.xl,
    backgroundColor: colors.surface1,
  },
  fact: { gap: 2 },
  variation: { gap: spacing.sm },
  exercise: { gap: 3 },
  title: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.sm },
  name: { fontFamily: fontFamilies.semiBold },
});
