import { Pressable, StyleSheet, View } from 'react-native';

import type { WorkoutExercise } from '@/domain/workouts/types';
import { colors, radius, spacing } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Icon } from '@/ui/Icon';

import { nextPosition, previousPosition } from './exerciseOrder';

type Props = {
  exercises: WorkoutExercise[];
  position: number;
  onGo: (position: number) => void;
  /** Given, "Próximo ›" calls it with its target instead of `onGo`. "‹ Anterior" always calls `onGo`. */
  onNext?: (position: number) => void;
  /** Given, the right place holds "Encerrar treino" instead of "Próximo ›". */
  onFinish?: () => void;
};

/**
 * "‹ Anterior" and "Próximo ›", each with the name of the exercise it leads to. They walk only
 * over exercises that were not skipped, and a missing side leaves its place empty so the other
 * button stays where the thumb expects it. With `onFinish` the right place is "Encerrar treino",
 * whether or not there is a next exercise.
 */
export function ExerciseNav({ exercises, position, onGo, onNext, onFinish }: Props) {
  const previous = previousPosition(exercises, position);
  const next = nextPosition(exercises, position);
  return (
    <View style={styles.row}>
      {previous === null ? (
        <View style={styles.slot} />
      ) : (
        <NavButton
          label="‹ Anterior"
          target={exercises[previous]?.exerciseName ?? ''}
          onPress={() => onGo(previous)}
        />
      )}
      {onFinish ? (
        <EndButton onPress={onFinish} />
      ) : next === null ? (
        <View style={styles.slot} />
      ) : (
        <NavButton
          label="Próximo ›"
          target={exercises[next]?.exerciseName ?? ''}
          onPress={() => (onNext ?? onGo)(next)}
        />
      )}
    </View>
  );
}

function NavButton({
  label,
  target,
  onPress,
}: {
  label: string;
  target: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.button, pressed && styles.pressed]}
    >
      <AppText variant="heading">{label}</AppText>
      <AppText variant="caption" color={colors.textSecondary} numberOfLines={1}>
        {target}
      </AppText>
    </Pressable>
  );
}

function EndButton({ onPress }: { onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.button, styles.end, pressed && styles.pressed]}
    >
      <Icon name="finish" size={16} color={colors.accent} />
      <AppText variant="heading" color={colors.accent}>
        Encerrar treino
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: spacing.sm },
  slot: { flex: 1 },
  button: {
    flex: 1,
    minHeight: 52,
    paddingHorizontal: spacing.sm,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.line2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  end: { flexDirection: 'row', gap: spacing.xs, borderColor: colors.accent },
  pressed: { backgroundColor: colors.surface2 },
});
