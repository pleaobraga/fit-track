import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { isDone } from '@/domain/workouts/progress';
import type { WorkoutExercise } from '@/domain/workouts/types';
import { useColors, useThemedStyles } from '@/theme/ThemeProvider';
import { fontFamilies, radius, spacing, type ColorPalette } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { useCutFullText } from '@/ui/fullText/useCutFullText';
import { Icon } from '@/ui/Icon';
import { NameWithTag } from '@/ui/NameWithTag';
import { slopTo48 } from '@/ui/touch';

import { MiniPlates } from './MiniPlates';
import { LoadsTable } from './LoadsTable';
import type { PlateBarItem } from './PlateBar';
import { SetsLine, techniqueMarks } from './SetsLine';

/** The drawn height of the "Cargas ⌄" button (mockup 186 · option 2). */
const TOGGLE_HEIGHT = 26;

type Props = {
  exercise: WorkoutExercise;
  /** The exercise in progress: its name is in the accent colour. */
  highlighted: boolean;
  /** Marks this plate as the current set. */
  currentSetId?: string | null;
  /** False where a skip cannot be undone: the skipped exercise then does not react to a touch. */
  undoableSkip?: boolean;
  onPress: () => void;
  /**
   * "Atualizar as séries/cargas da ficha" at the foot of the open loads (mockup 212 · Tela 2), for an
   * exercise whose sets or loads differ from the routine. Absent: no foot.
   */
  saveSets?: { label: string; onPress: () => void };
  /** A member inside a group's frame: no gap above and smaller corners (mockup 233). */
  inner?: boolean;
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
      technique: set.technique ?? null,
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
 * "Cargas ⌄" pill that expands the load/reps table in place (lowered in mockup 186 · option 2).
 * The exercise of the turn has an accent rail on its left edge; a done exercise has no check
 * before its name (removed on 07/12/2026). Tapping the card opens the exercise (or undoes a skip).
 */
export function WorkoutExerciseBlock({
  exercise,
  highlighted,
  currentSetId = null,
  undoableSkip = true,
  onPress,
  saveSets,
  inner = false,
}: Props) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  const [expanded, setExpanded] = useState(false);
  // Held, a cut name is shown whole (mockup 223).
  const whole = useCutFullText({
    kind: 'exercise',
    name: exercise.exerciseName,
    group: exercise.groupName,
  });
  const { skipped } = exercise;
  const inert = skipped && !undoableSkip;
  const swappedFrom =
    exercise.originalExerciseName === null
      ? null
      : `trocado, era ${exercise.originalExerciseName}.`;
  const nameColor = skipped ? colors.textMuted : highlighted ? colors.accent : colors.text;
  const currentIndex =
    highlighted && currentSetId !== null
      ? exercise.sets.findIndex((set) => set.id === currentSetId)
      : -1;

  return (
    <View
      style={[styles.card, inner && styles.cardInner, highlighted && !skipped && styles.cardActive]}
    >
      {highlighted && !skipped ? <View testID="exercise-rail" style={styles.rail} /> : null}
      <Pressable
        testID={`workout-exercise-${exercise.exerciseName}`}
        accessibilityRole="button"
        accessibilityHint={
          inert ? undefined : skipped ? 'Desfaz o pulo do exercício' : 'Abre o exercício'
        }
        // A skip that cannot be undone opens nothing, but a cut name is still shown whole.
        disabled={inert && whole.open === undefined}
        onPress={inert ? undefined : onPress}
        onLongPress={whole.open}
        style={({ pressed }) => [styles.body, pressed && styles.pressed]}
      >
        {/* The group tag drops below a name that does not leave room for it (mockup 217). */}
        <NameWithTag
          testID={`exercise-block-title-${exercise.exerciseName}`}
          gap={spacing.md}
          tag={exercise.groupName}
          onCutChange={whole.onCutChange}
          renderName={(slot) => (
            <AppText
              // A text that only has its style changed in place keeps its old look on Android: the
              // strike-through is not repainted when the skip is made or undone. A new key makes
              // the name a new text each time.
              key={skipped ? 'skipped' : 'active'}
              variant="heading"
              color={nameColor}
              style={skipped && styles.struck}
              {...slot}
            >
              {exercise.exerciseName}
            </AppText>
          )}
        />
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
            <View testID="exercise-summary-row" style={styles.summaryRow}>
              <View style={styles.summaryLeft}>
                <MiniPlates
                  kinds={exercise.sets.map((set) => set.kind)}
                  marked={techniqueMarks(exercise.sets)}
                  done={exercise.sets.map(isDone)}
                  currentIndex={currentIndex >= 0 ? currentIndex : undefined}
                />
                <SetsLine sets={exercise.sets} />
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={expanded ? 'Ocultar cargas' : 'Cargas'}
                accessibilityState={{ expanded }}
                // 26 dp drawn (mockup 186 · option 2); the touch reaches 48 dp inside the card.
                hitSlop={slopTo48(TOGGLE_HEIGHT)}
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
      {!skipped && expanded && saveSets !== undefined ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={saveSets.label}
          onPress={saveSets.onPress}
          style={({ pressed }) => [styles.saveFoot, pressed && styles.pressed]}
        >
          <Icon name="clipboard-check" size={17} color={colors.accent} />
          <AppText variant="label" color={colors.accent} style={styles.saveText}>
            {saveSets.label}
          </AppText>
        </Pressable>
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
    cardInner: { marginTop: 0, borderRadius: 13 },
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
    // 8 dp above; 11 dp below, so the 48 dp touch of "Cargas" stays inside the card (mockup 186).
    body: {
      paddingHorizontal: spacing.md,
      paddingTop: spacing.sm,
      paddingBottom: slopTo48(TOGGLE_HEIGHT),
    },
    pressed: { backgroundColor: colors.surface2 },
    struck: { textDecorationLine: 'line-through' },
    line: { marginTop: 3, fontFamily: fontFamilies.regular },
    summaryRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: spacing.sm,
      marginTop: 6,
    },
    summaryLeft: {
      flex: 1,
      flexDirection: 'row',
      flexWrap: 'wrap',
      alignItems: 'center',
      gap: spacing.sm,
    },
    toggle: {
      minHeight: TOGGLE_HEIGHT,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      paddingHorizontal: 9,
      paddingVertical: 0,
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
    saveFoot: {
      minHeight: 48,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: spacing.sm,
      borderTopWidth: 1,
      borderTopColor: colors.line1,
      backgroundColor: colors.surface1,
    },
    saveText: { fontFamily: fontFamilies.semiBold },
    skipped: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginTop: spacing.xs },
    mark: {
      paddingHorizontal: spacing.sm,
      paddingVertical: 2,
      borderRadius: radius.sm,
      backgroundColor: colors.surface2,
    },
  });
