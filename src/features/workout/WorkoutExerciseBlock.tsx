import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { describeSets } from '@/domain/routines/validate';
import { isDone } from '@/domain/workouts/progress';
import type { WorkoutExercise } from '@/domain/workouts/types';
import { useColors, useThemedStyles } from '@/theme/ThemeProvider';
import { fontFamilies, radius, spacing, type ColorPalette } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Icon } from '@/ui/Icon';
import { Tag } from '@/ui/Tag';
import { slopTo48 } from '@/ui/touch';

import { MiniPlates } from './MiniPlates';
import { LoadsTable } from './LoadsTable';
import type { PlateBarItem } from './PlateBar';

type Props = {
  exercise: WorkoutExercise;
  /** The exercise in progress: its name is in the accent colour. */
  highlighted: boolean;
  /** Marks this plate as the current set. */
  currentSetId?: string | null;
  /** False where a skip cannot be undone: the skipped exercise then does not react to a touch. */
  undoableSkip?: boolean;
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
 * One exercise of a workout (mockups 80, 82, 83, 143 and 148): tactile surface1 card collapsed by
 * default, showing 77-style 19×12 lying-down dumbbells with the set count beside them and a
 * "Cargas ⌄" pill that expands the load/reps table in place. A done exercise has a green check
 * before its name; the exercise of the turn has an accent rail on its left edge. Tapping the card
 * opens the exercise (or undoes a skip).
 */
export function WorkoutExerciseBlock({
  exercise,
  highlighted,
  currentSetId = null,
  undoableSkip = true,
  onPress,
}: Props) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  const [expanded, setExpanded] = useState(false);
  const { skipped } = exercise;
  const inert = skipped && !undoableSkip;
  const swappedFrom =
    exercise.originalExerciseName === null
      ? null
      : `trocado, era ${exercise.originalExerciseName}.`;
  const nameColor = skipped ? colors.textMuted : highlighted ? colors.accent : colors.text;
  // Every set done: a green check before the name (mockup 148, D9).
  const done = !skipped && exercise.sets.length > 0 && exercise.sets.every(isDone);
  const currentIndex =
    highlighted && currentSetId !== null
      ? exercise.sets.findIndex((set) => set.id === currentSetId)
      : -1;

  return (
    <View style={[styles.card, highlighted && !skipped && styles.cardActive]}>
      {highlighted && !skipped ? <View testID="exercise-rail" style={styles.rail} /> : null}
      <Pressable
        testID={`workout-exercise-${exercise.exerciseName}`}
        accessibilityRole="button"
        accessibilityHint={
          inert ? undefined : skipped ? 'Desfaz o pulo do exercício' : 'Abre o exercício'
        }
        disabled={inert}
        onPress={onPress}
        style={({ pressed }) => [styles.body, pressed && styles.pressed]}
      >
        <View style={styles.head}>
          {done ? (
            <View testID="exercise-done-check" style={styles.check}>
              <Icon name="check" size={11} color={colors.up} />
            </View>
          ) : null}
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
            {swappedFrom === null ? null : (
              <AppText variant="caption" color={colors.textSecondary} style={styles.line}>
                {swappedFrom}
              </AppText>
            )}
            <View style={styles.summaryRow}>
              <View style={styles.summaryLeft}>
                <MiniPlates
                  kinds={exercise.sets.map((set) => set.kind)}
                  done={exercise.sets.map(isDone)}
                  currentIndex={currentIndex >= 0 ? currentIndex : undefined}
                />
                <AppText variant="caption" color={colors.textMuted}>
                  {describeSets(exercise.sets)}
                </AppText>
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={expanded ? 'Ocultar cargas' : 'Cargas'}
                accessibilityState={{ expanded }}
                // 32 dp drawn; the touch reaches 48 dp (validation point F).
                hitSlop={slopTo48(32)}
                onPress={() => setExpanded((open) => !open)}
                style={({ pressed }) => [
                  styles.toggle,
                  expanded && styles.toggleOpen,
                  pressed && styles.togglePressed,
                ]}
              >
                <AppText
                  variant="caption"
                  color={expanded ? colors.accent : colors.textSecondary}
                  style={styles.toggleText}
                >
                  {expanded ? 'Ocultar' : 'Cargas'}
                </AppText>
                <Icon
                  name={expanded ? 'chevron-up' : 'chevron-down'}
                  size={13}
                  color={expanded ? colors.accent : colors.textSecondary}
                />
              </Pressable>
            </View>
          </>
        )}
      </Pressable>
      {!skipped && expanded ? (
        <View style={styles.expanded}>
          {/* One table, the loads under each dumbbell (mockups 182 · C and 183). */}
          <LoadsTable
            testID={`plate-bar-${exercise.id}`}
            items={plateItems(exercise, highlighted ? currentSetId : null)}
          />
        </View>
      ) : null}
    </View>
  );
}

const createStyles = (colors: ColorPalette) =>
  StyleSheet.create({
    card: {
      marginTop: spacing.sm,
      borderRadius: radius.lg,
      borderWidth: 1,
      borderColor: colors.line1,
      backgroundColor: colors.surface1,
      overflow: 'hidden',
    },
    cardActive: { borderColor: colors.accentDim },
    // The exercise of the turn: a 3 dp accent rail on the left edge (mockup 148, D9).
    rail: {
      position: 'absolute',
      left: 0,
      top: 0,
      bottom: 0,
      width: 3,
      zIndex: 1,
      backgroundColor: colors.accent,
    },
    check: {
      width: 18,
      height: 18,
      borderRadius: 9,
      backgroundColor: colors.upSurface,
      alignItems: 'center',
      justifyContent: 'center',
    },
    body: {
      paddingHorizontal: spacing.md,
      paddingVertical: 12,
    },
    pressed: { backgroundColor: colors.surface2 },
    head: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
    name: { flex: 1 },
    struck: { textDecorationLine: 'line-through' },
    line: { marginTop: 3, fontFamily: fontFamilies.regular },
    summaryRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: spacing.sm,
      marginTop: spacing.sm,
    },
    summaryLeft: {
      flex: 1,
      flexDirection: 'row',
      flexWrap: 'wrap',
      alignItems: 'center',
      gap: spacing.sm,
    },
    toggle: {
      minHeight: 32,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      paddingHorizontal: 9,
      paddingVertical: 4,
      borderRadius: radius.sm,
      borderWidth: 1,
      borderColor: colors.line1,
      backgroundColor: colors.surface0,
    },
    toggleOpen: { borderColor: colors.accent, backgroundColor: colors.accentTile },
    togglePressed: { opacity: 0.75 },
    toggleText: { fontFamily: fontFamilies.semiBold },
    expanded: {
      borderTopWidth: 1,
      borderTopColor: colors.line1,
      backgroundColor: colors.surface0,
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.sm,
    },
    skipped: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginTop: spacing.xs },
    mark: {
      paddingHorizontal: spacing.sm,
      paddingVertical: 2,
      borderRadius: radius.sm,
      backgroundColor: colors.surface2,
    },
  });
