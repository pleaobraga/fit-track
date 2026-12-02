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
  /** Given, the right arrow calls it with its target instead of `onGo`. The left arrow always calls `onGo`. */
  onNext?: (position: number) => void;
};

/**
 * The row at the top of the set screen, "‹ Exercício 2 de 3 ›": an arrow to each side that has an
 * exercise to go to. The arrows walk only over exercises that were not skipped, and a side with
 * none leaves an empty space of the arrow's size, so the text does not jump.
 */
export function ExerciseNav({ exercises, position, onGo, onNext }: Props) {
  const previous = previousPosition(exercises, position);
  const next = nextPosition(exercises, position);
  const previousName = previous === null ? '' : (exercises[previous]?.exerciseName ?? '');
  const nextName = next === null ? '' : (exercises[next]?.exerciseName ?? '');
  return (
    <View style={styles.row}>
      {previous === null ? (
        <View style={styles.box} />
      ) : (
        <Arrow
          icon="back"
          label={`Ir para o exercício anterior, ${previousName}`}
          onPress={() => onGo(previous)}
        />
      )}
      <AppText variant="label" color={colors.textSecondary}>
        {`Exercício ${position + 1} de ${exercises.length}`}
      </AppText>
      {next === null ? (
        <View style={styles.box} />
      ) : (
        <Arrow
          icon="chevron-right"
          label={`Ir para o próximo exercício, ${nextName}`}
          onPress={() => (onNext ?? onGo)(next)}
        />
      )}
    </View>
  );
}

function Arrow({
  icon,
  label,
  onPress,
}: {
  icon: 'back' | 'chevron-right';
  label: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={7}
      onPress={onPress}
      style={({ pressed }) => [styles.box, styles.arrow, pressed && styles.pressed]}
    >
      <Icon name={icon} size={16} color={colors.textSecondary} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  box: { width: 30, height: 30 },
  arrow: {
    borderWidth: 1,
    borderColor: colors.line2,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: { backgroundColor: colors.surface2 },
});
