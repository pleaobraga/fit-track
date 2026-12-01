import { Pressable, StyleSheet, View } from 'react-native';

import { describeSetCount, isDone } from '@/domain/workouts/progress';
import type { WorkoutExercise } from '@/domain/workouts/types';
import { colors, fontFamilies, radius, spacing } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Tag } from '@/ui/Tag';

import { PlateBar, type PlateBarItem } from './PlateBar';

type Props = {
  exercise: WorkoutExercise;
  /** The exercise in progress: its name is in the accent colour. */
  highlighted: boolean;
  /** Marks this plate as the current set. */
  currentSetId?: string | null;
  onPress: () => void;
};

/** "trocado, era Leg press. " (when swapped) and "4 séries: 1 aquec. + 3 trab." in the kinds' colours. */
function SetLine({ exercise }: { exercise: WorkoutExercise }) {
  const [head = '', counts = ''] = describeSetCount(exercise.sets).split(': ');
  return (
    <AppText variant="caption" color={colors.textSecondary} style={styles.line}>
      {exercise.originalExerciseName === null
        ? ''
        : `trocado, era ${exercise.originalExerciseName}. `}
      {`${head}: `}
      {counts.split(' + ').map((part, index) => (
        <AppText
          key={part}
          variant="caption"
          color={part.endsWith('aquec.') ? colors.warmup : colors.accent}
        >
          {index > 0 ? ' + ' : ''}
          {part}
        </AppText>
      ))}
    </AppText>
  );
}

function plateItems(exercise: WorkoutExercise, currentSetId: string | null): PlateBarItem[] {
  return exercise.sets.map((set) => {
    const current = set.id === currentSetId;
    return {
      key: set.id,
      kind: set.kind,
      state: isDone(set) ? 'done' : 'pending',
      current,
      today: isDone(set) ? { loadGrams: set.loadGrams, reps: set.reps } : current ? 'now' : null,
    };
  });
}

/**
 * One exercise of a workout: its name and group, how many sets it has, and a small row of sets
 * with the load and reps under each one done. A skipped exercise is struck through and offers to
 * undo the skip. Pressing it is up to the screen.
 */
export function WorkoutExerciseBlock({
  exercise,
  highlighted,
  currentSetId = null,
  onPress,
}: Props) {
  const { skipped } = exercise;
  const nameColor = skipped ? colors.textMuted : highlighted ? colors.accent : colors.text;
  return (
    <Pressable
      testID={`workout-exercise-${exercise.exerciseName}`}
      accessibilityRole="button"
      accessibilityHint={skipped ? 'Desfaz o pulo do exercício' : 'Abre o exercício'}
      onPress={onPress}
      style={({ pressed }) => [styles.block, pressed && styles.pressed]}
    >
      <View style={styles.head}>
        <AppText
          variant="heading"
          color={nameColor}
          numberOfLines={2}
          style={[styles.name, skipped && styles.struck]}
        >
          {exercise.exerciseName}
        </AppText>
        <Tag label={exercise.groupName} />
      </View>
      {skipped ? (
        <View style={styles.skipped}>
          <View style={styles.mark}>
            <AppText variant="caption" color={colors.textSecondary}>
              pulado
            </AppText>
          </View>
          <AppText variant="caption" color={colors.textMuted}>
            toque para desfazer
          </AppText>
        </View>
      ) : (
        <>
          <SetLine exercise={exercise} />
          <View style={styles.bar}>
            <PlateBar
              testID={`plate-bar-${exercise.id}`}
              items={plateItems(exercise, highlighted ? currentSetId : null)}
              size="small"
            />
          </View>
        </>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  block: {
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.line1,
  },
  pressed: { backgroundColor: colors.surface0 },
  head: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  name: { flex: 1 },
  struck: { textDecorationLine: 'line-through' },
  line: { marginTop: 2, fontFamily: fontFamilies.regular },
  bar: { marginTop: spacing.sm },
  skipped: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginTop: spacing.xs },
  mark: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: radius.sm,
    backgroundColor: colors.surface2,
  },
});
