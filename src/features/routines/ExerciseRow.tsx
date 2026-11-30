import { Pressable, StyleSheet, View } from 'react-native';
import { useReorderableDrag } from 'react-native-reorderable-list';

import { describeSets } from '@/domain/routines/validate';
import type { RoutineExerciseDraft } from '@/domain/routines/types';
import { colors, fontFamilies, spacing } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Icon } from '@/ui/Icon';
import { Tag } from '@/ui/Tag';

type Props = { exercise: RoutineExerciseDraft; onPress: () => void };

/** One exercise of the variation: drag handle, name, group, set summary and a chevron. */
export function ExerciseRow({ exercise, onPress }: Props) {
  const drag = useReorderableDrag();
  const sets = describeSets(exercise.sets);
  return (
    <View testID={`exercise-row-${exercise.exerciseId}`} style={styles.row}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Arrastar ${exercise.exerciseName}`}
        onLongPress={drag}
        delayLongPress={200}
        style={styles.handle}
      >
        <Icon name="grip" size={17} color={colors.textFaint} />
      </Pressable>
      <Pressable
        accessibilityRole="button"
        onPress={onPress}
        style={({ pressed }) => [styles.content, pressed && styles.pressed]}
      >
        <View style={styles.text}>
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
        <Icon name="chevron-right" size={17} color={colors.textMuted} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: colors.line1,
    backgroundColor: colors.background,
  },
  handle: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  content: {
    flex: 1,
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.sm,
  },
  pressed: { backgroundColor: colors.surface0 },
  text: { flex: 1, gap: 4 },
  title: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.sm },
  name: { fontFamily: fontFamilies.semiBold },
});
