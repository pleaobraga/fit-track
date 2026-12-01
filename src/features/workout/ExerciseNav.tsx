import { Pressable, StyleSheet, View } from 'react-native';

import type { WorkoutExercise } from '@/domain/workouts/types';
import { colors, radius, spacing } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';

import { nextPosition, previousPosition } from './exerciseOrder';

type Props = {
  exercises: WorkoutExercise[];
  position: number;
  onGo: (position: number) => void;
};

/**
 * "‹ Anterior" and "Próximo ›", each with the name of the exercise it leads to. They walk only
 * over exercises that were not skipped, and a missing side leaves its place empty so the other
 * button stays where the thumb expects it.
 */
export function ExerciseNav({ exercises, position, onGo }: Props) {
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
      {next === null ? (
        <View style={styles.slot} />
      ) : (
        <NavButton
          label="Próximo ›"
          target={exercises[next]?.exerciseName ?? ''}
          onPress={() => onGo(next)}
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
  pressed: { backgroundColor: colors.surface2 },
});
