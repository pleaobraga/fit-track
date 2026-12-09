import { Pressable, StyleSheet, View } from 'react-native';
import { useReorderableDrag } from 'react-native-reorderable-list';

import type { Technique } from '@/domain/techniques/types';
import type { SetKind } from '@/domain/workouts/types';
import { useColors, useThemedStyles } from '@/theme/ThemeProvider';
import { fontFamilies, radius, spacing, type ColorPalette } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Icon } from '@/ui/Icon';
import { Tag } from '@/ui/Tag';

import { MiniPlates } from './MiniPlates';
import { SetsLine, techniqueMarks } from './SetsLine';

type Props = {
  exercise: {
    exerciseName: string;
    groupName: string;
    sets: { kind: SetKind; done?: boolean; technique?: Technique | null }[];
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
  /** A member inside a group's frame: no gap below and smaller corners (mockup 232). */
  inner?: boolean;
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
  inner = false,
}: Props) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  const drag = useReorderableDrag();
  return (
    <View
      testID={`review-row-${exercise.exerciseName}`}
      style={[styles.row, inner && styles.rowInner]}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Arrastar ${exercise.exerciseName}`}
        onLongPress={drag}
        delayLongPress={200}
        // 38 dp wide; the touch reaches 48 dp into the row's padding and the text (validation point F).
        hitSlop={{ left: 4, right: 6 }}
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
            marked={techniqueMarks(exercise.sets)}
            done={exercise.sets.map((set) => set.done === true)}
          />
          {skipped ? (
            <AppText variant="caption" color={colors.textSecondary}>
              pulado
            </AppText>
          ) : null}
          <SetsLine sets={exercise.sets} />
        </View>
      </View>
      <View style={styles.actions}>
        {onSwap ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Trocar ${exercise.exerciseName}`}
            onPress={onSwap}
            hitSlop={4}
            style={({ pressed }) => [styles.action, pressed && styles.pressed]}
          >
            <Icon name="swap" size={17} color={colors.textSecondary} />
          </Pressable>
        ) : null}
        {onRemove ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Tirar ${exercise.exerciseName} ${launching ? 'deste treino' : 'do treino de hoje'}`}
            onPress={onRemove}
            hitSlop={4}
            style={({ pressed }) => [styles.action, pressed && styles.pressed]}
          >
            <Icon name="close" size={17} color={colors.textMuted} />
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

const createStyles = (colors: ColorPalette) =>
  StyleSheet.create({
    row: {
      // Mockup 142: 58 dp when the name and the group fit on one line.
      minHeight: 58,
      flexDirection: 'row',
      alignItems: 'center',
      marginBottom: spacing.sm,
      paddingVertical: spacing.sm,
      paddingLeft: spacing.xs,
      paddingRight: spacing.md,
      borderRadius: radius.lg,
      borderWidth: 1,
      borderColor: colors.line1,
      backgroundColor: colors.surface1,
    },
    rowInner: { marginBottom: 0, borderRadius: 13 },
    handle: { width: 38, height: 48, alignItems: 'center', justifyContent: 'center' },
    text: { flex: 1, gap: spacing.xs, paddingRight: spacing.xs },
    title: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      alignItems: 'center',
      rowGap: spacing.xs,
      columnGap: spacing.sm,
    },
    name: { fontFamily: fontFamilies.semiBold },
    sets: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      alignItems: 'center',
      rowGap: spacing.xs,
      columnGap: spacing.sm,
    },
    actions: { flexDirection: 'row', alignItems: 'center', gap: 6 },
    action: {
      width: 40,
      height: 40,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.line1,
      backgroundColor: colors.surface0,
      alignItems: 'center',
      justifyContent: 'center',
    },
    pressed: { backgroundColor: colors.surface2 },
  });
