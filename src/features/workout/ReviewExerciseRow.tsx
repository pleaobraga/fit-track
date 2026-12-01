import { Pressable, StyleSheet, View } from 'react-native';

import { describeSets } from '@/domain/routines/validate';
import { colors, fontFamilies, radius, spacing } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Icon } from '@/ui/Icon';
import { Tag } from '@/ui/Tag';

import { MiniPlates } from './MiniPlates';
import type { ReviewExercise } from './useReviewDraft';

type Props = {
  exercise: ReviewExercise;
  /** The workout is launched for a past day: the button does not say "de hoje". */
  launching?: boolean;
  onSwap: () => void;
  onRemove: () => void;
};

/** One exercise of the workout being reviewed: its sets, and the buttons to swap or drop it. */
export function ReviewExerciseRow({ exercise, launching = false, onSwap, onRemove }: Props) {
  return (
    <View testID={`review-row-${exercise.exerciseName}`} style={styles.row}>
      <View style={styles.text}>
        <View style={styles.title}>
          <AppText variant="body" style={styles.name}>
            {exercise.exerciseName}
          </AppText>
          <Tag label={exercise.groupName} />
        </View>
        <View style={styles.sets}>
          <MiniPlates kinds={exercise.sets.map((set) => set.kind)} />
          <AppText variant="caption" color={colors.textMuted}>
            {describeSets(exercise.sets)}
          </AppText>
        </View>
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Trocar ${exercise.exerciseName}`}
        onPress={onSwap}
        style={({ pressed }) => [styles.action, pressed && styles.pressed]}
      >
        <Icon name="swap" size={19} color={colors.textMuted} />
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Tirar ${exercise.exerciseName} ${launching ? 'deste treino' : 'do treino de hoje'}`}
        onPress={onRemove}
        style={({ pressed }) => [styles.action, pressed && styles.pressed]}
      >
        <Icon name="close" size={19} color={colors.textMuted} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: 68,
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.line1,
  },
  text: { flex: 1, gap: 6 },
  title: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.sm },
  name: { fontFamily: fontFamilies.semiBold },
  sets: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  action: {
    width: 44,
    height: 44,
    borderRadius: radius.lg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: { backgroundColor: colors.surface1 },
});
