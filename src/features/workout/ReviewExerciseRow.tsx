import { Pressable, StyleSheet, View } from 'react-native';
import { useReorderableDrag } from 'react-native-reorderable-list';

import { describeSets } from '@/domain/routines/validate';
import type { SetKind } from '@/domain/workouts/types';
import { useColors, useThemedStyles } from '@/theme/ThemeProvider';
import { fontFamilies, radius, spacing, type ColorPalette } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Icon } from '@/ui/Icon';
import { Tag } from '@/ui/Tag';

import { MiniPlates } from './MiniPlates';

type Props = {
  exercise: {
    exerciseName: string;
    groupName: string;
    sets: { kind: SetKind; done?: boolean }[];
  };
  /** The workout is launched for a past day: the button does not say "de hoje". */
  launching?: boolean;
  /** The name in the accent colour: the exercise in progress. */
  highlighted?: boolean;
  /** Says "pulado" before the set summary. */
  skipped?: boolean;
  /** Without it there is no swap button. */
  onSwap?: () => void;
  /** Without it there is no remove button. */
  onRemove?: () => void;
};

/**
 * One exercise of a workout in a list that can be dragged: the handle, the sets, and the buttons
 * to swap or drop it. It must be rendered inside a `ReorderableList`.
 */
export function ReviewExerciseRow({
  exercise,
  launching = false,
  highlighted = false,
  skipped = false,
  onSwap,
  onRemove,
}: Props) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  const drag = useReorderableDrag();
  return (
    <View testID={`review-row-${exercise.exerciseName}`} style={styles.row}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Arrastar ${exercise.exerciseName}`}
        onLongPress={drag}
        delayLongPress={200}
        style={styles.handle}
      >
        <Icon name="grip" size={17} color={colors.textFaint} />
      </Pressable>
      <View style={styles.text}>
        <View style={styles.title}>
          <AppText
            variant="body"
            style={styles.name}
            color={highlighted ? colors.accent : undefined}
          >
            {exercise.exerciseName}
          </AppText>
          <Tag label={exercise.groupName} />
        </View>
        <View style={styles.sets}>
          <MiniPlates
            kinds={exercise.sets.map((set) => set.kind)}
            done={exercise.sets.map((set) => set.done === true)}
          />
          {skipped ? (
            <AppText variant="caption" color={colors.textSecondary}>
              pulado
            </AppText>
          ) : null}
          <AppText variant="caption" color={colors.textMuted}>
            {describeSets(exercise.sets)}
          </AppText>
        </View>
      </View>
      {onSwap ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Trocar ${exercise.exerciseName}`}
          onPress={onSwap}
          style={({ pressed }) => [styles.action, pressed && styles.pressed]}
        >
          <Icon name="swap" size={19} color={colors.textMuted} />
        </Pressable>
      ) : null}
      {onRemove ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Tirar ${exercise.exerciseName} ${launching ? 'deste treino' : 'do treino de hoje'}`}
          onPress={onRemove}
          style={({ pressed }) => [styles.action, pressed && styles.pressed]}
        >
          <Icon name="close" size={19} color={colors.textMuted} />
        </Pressable>
      ) : null}
    </View>
  );
}

const createStyles = (colors: ColorPalette) =>
  StyleSheet.create({
    row: {
      minHeight: 68,
      flexDirection: 'row',
      alignItems: 'center',
      paddingVertical: spacing.sm,
      borderBottomWidth: 1,
      borderBottomColor: colors.line1,
      backgroundColor: colors.background,
    },
    handle: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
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
