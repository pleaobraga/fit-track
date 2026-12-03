import { Pressable, StyleSheet, View } from 'react-native';

import { isDone } from '@/domain/workouts/progress';
import type { WorkoutExercise } from '@/domain/workouts/types';
import { useColors, useThemedStyles } from '@/theme/ThemeProvider';
import { fontFamilies, radius, spacing, type ColorPalette } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Tag } from '@/ui/Tag';

import { PlateBar, type PlateBarItem } from './PlateBar';
import { SetCountText } from './SetCountText';

type Props = {
  exercise: WorkoutExercise;
  /** The exercise in progress: its name is in the accent colour. */
  highlighted: boolean;
  /** Marks this plate as the current set. */
  currentSetId?: string | null;
  /** False where a skip cannot be undone: the skipped exercise then does not react to a touch. */
  undoableSkip?: boolean;
  /** False where the dumbbells say it already: the "N séries: ..." line is left out. */
  showSetCount?: boolean;
  onPress: () => void;
};

function plateItems(exercise: WorkoutExercise, currentSetId: string | null): PlateBarItem[] {
  return exercise.sets.map((set) => {
    const current = set.id === currentSetId;
    return {
      key: set.id,
      kind: set.kind,
      state: isDone(set) ? 'done' : 'pending',
      current,
      measure: set.measure,
      today: isDone(set)
        ? { loadType: set.loadType, loadGrams: set.loadGrams, reps: set.reps, seconds: set.seconds }
        : current
          ? 'now'
          : null,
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
  undoableSkip = true,
  showSetCount = true,
  onPress,
}: Props) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  const { skipped } = exercise;
  const inert = skipped && !undoableSkip;
  const swappedFrom =
    exercise.originalExerciseName === null
      ? null
      : `trocado, era ${exercise.originalExerciseName}.`;
  const nameColor = skipped ? colors.textMuted : highlighted ? colors.accent : colors.text;
  return (
    <Pressable
      testID={`workout-exercise-${exercise.exerciseName}`}
      accessibilityRole="button"
      accessibilityHint={
        inert ? undefined : skipped ? 'Desfaz o pulo do exercício' : 'Abre o exercício'
      }
      disabled={inert}
      onPress={onPress}
      style={({ pressed }) => [styles.block, pressed && styles.pressed]}
    >
      <View style={styles.head}>
        <AppText
          // A text that only has its style changed in place keeps its old look on Android: the
          // strike-through is not repainted when the skip is made or undone. A new key makes the
          // name a new text each time.
          key={skipped ? 'skipped' : 'active'}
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
          {undoableSkip ? (
            <AppText variant="caption" color={colors.textMuted}>
              toque para desfazer
            </AppText>
          ) : null}
        </View>
      ) : (
        <>
          {showSetCount ? (
            <SetCountText
              sets={exercise.sets}
              variant="caption"
              prefix={swappedFrom === null ? undefined : `${swappedFrom} `}
              style={styles.line}
            />
          ) : swappedFrom === null ? null : (
            <AppText variant="caption" color={colors.textSecondary} style={styles.line}>
              {swappedFrom}
            </AppText>
          )}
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

const createStyles = (colors: ColorPalette) =>
  StyleSheet.create({
    block: {
      // Room between one exercise and the next: asked for by the user, who found them too close.
      paddingVertical: spacing.xl,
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
