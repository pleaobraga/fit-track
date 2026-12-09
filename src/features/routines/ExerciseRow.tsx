import { useRef, useState } from 'react';
import { Pressable, StyleSheet, View, type AccessibilityActionEvent } from 'react-native';
import ReanimatedSwipeable, {
  type SwipeableMethods,
} from 'react-native-gesture-handler/ReanimatedSwipeable';
import { useReorderableDrag } from 'react-native-reorderable-list';

import { describeSets } from '@/domain/routines/validate';
import type { RoutineExerciseDraft } from '@/domain/routines/types';
import { useColors, useThemedStyles } from '@/theme/ThemeProvider';
import { fontFamilies, radius, spacing, type ColorPalette } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Icon } from '@/ui/Icon';
import { Tag } from '@/ui/Tag';

import { MiniPlates } from '../workout/MiniPlates';
import { SetsLine, techniqueMarks } from '../workout/SetsLine';

/** Width of the red area that a swipe to the left uncovers (mockup 45). */
const REMOVE_AREA_WIDTH = 84;

const REMOVE_ACTION = 'remove';
const REMOVE_ACTIONS = [{ name: REMOVE_ACTION, label: 'Tirar da ficha' }];

type Props = {
  exercise: RoutineExerciseDraft;
  onPress: () => void;
  /** A drag of the row starts (the handle was held), so the list can close the row that is open. */
  onDragStart: () => void;
  /** Takes the exercise out of the variation: the red area, or the accessible action. */
  onRemove: () => void;
  /** The row is about to open, so the list can close the one that was open. */
  onWillOpen: (row: SwipeableMethods) => void;
  /** The row closed, or is about to leave the list: the list forgets it was open. */
  onClosed: (row: SwipeableMethods) => void;
  /** A member inside a group's frame: no gap below and smaller corners (mockup 230). */
  inner?: boolean;
};

/**
 * One exercise of the variation: drag handle, name, group, set summary and a chevron. Swiping it
 * to the left uncovers "Tirar" on the right; a screen reader, which cannot swipe, gets the same as
 * the action "Tirar da ficha".
 */
export function ExerciseRow({
  exercise,
  onPress,
  onDragStart,
  onRemove,
  onWillOpen,
  onClosed,
  inner = false,
}: Props) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  const drag = useReorderableDrag();
  const swipeable = useRef<SwipeableMethods>(null);
  // The red area is there to be seen once the row is open: a screen reader only reaches it then.
  const [open, setOpen] = useState(false);
  const remove = () => {
    if (swipeable.current) onClosed(swipeable.current);
    onRemove();
  };
  const sets = describeSets(exercise.sets);
  return (
    <ReanimatedSwipeable
      ref={swipeable}
      overshootRight={false}
      onSwipeableWillOpen={() => {
        setOpen(true);
        if (swipeable.current) onWillOpen(swipeable.current);
      }}
      onSwipeableClose={() => {
        setOpen(false);
        if (swipeable.current) onClosed(swipeable.current);
      }}
      renderRightActions={() => (
        <Pressable
          // Closed, the area is only paint: no label, no role, not a focus stop. Besides the two
          // hiding props, which a tool that lists the views Android calls unimportant (a
          // uiautomator dump without `--compressed`) does not honour, it has no name to list.
          accessible={open}
          focusable={open}
          accessibilityRole={open ? 'button' : undefined}
          accessibilityLabel={open ? 'Tirar' : undefined}
          accessibilityElementsHidden={!open}
          importantForAccessibility={open ? 'auto' : 'no-hide-descendants'}
          onPress={remove}
          style={styles.removeArea}
        >
          <Icon name="trash" size={18} color={colors.onDangerStrong} testID="remove-icon" />
          <AppText variant="label" color={colors.onDangerStrong}>
            Tirar
          </AppText>
        </Pressable>
      )}
    >
      <View
        testID={`exercise-row-${exercise.exerciseId}`}
        style={[styles.row, inner && styles.rowInner]}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Arrastar ${exercise.exerciseName}`}
          onLongPress={() => {
            onDragStart();
            drag();
          }}
          delayLongPress={200}
          style={styles.handle}
        >
          <Icon name="grip" size={17} color={colors.textFaint} />
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityActions={REMOVE_ACTIONS}
          onAccessibilityAction={(event: AccessibilityActionEvent) => {
            if (event.nativeEvent.actionName === REMOVE_ACTION) remove();
          }}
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
              <View style={styles.setsRow}>
                <MiniPlates
                  kinds={exercise.sets.map((set) => set.kind)}
                  marked={techniqueMarks(exercise.sets)}
                />
                <SetsLine sets={exercise.sets} />
              </View>
            ) : null}
          </View>
          <Icon name="chevron-right" size={17} color={colors.textMuted} />
        </Pressable>
      </View>
    </ReanimatedSwipeable>
  );
}

const createStyles = (colors: ColorPalette) =>
  StyleSheet.create({
    row: {
      minHeight: 62,
      marginBottom: spacing.sm,
      flexDirection: 'row',
      alignItems: 'center',
      borderRadius: radius.lg,
      borderWidth: 1,
      borderColor: colors.line1,
      backgroundColor: colors.surface1,
      paddingRight: spacing.sm,
    },
    rowInner: { marginBottom: 0, borderRadius: 13 },
    removeArea: {
      width: REMOVE_AREA_WIDTH,
      marginBottom: spacing.sm,
      borderRadius: radius.lg,
      alignItems: 'center',
      justifyContent: 'center',
      gap: 3,
      backgroundColor: colors.dangerStrong,
    },
    // 48 dp, the smallest touch: the card clips a slop at its edge and the row's body takes one
    // on the right, so the handle grows (validation point F).
    handle: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
    content: {
      flex: 1,
      minHeight: 60,
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      paddingVertical: spacing.sm,
    },
    pressed: { opacity: 0.8 },
    text: { flex: 1, gap: 6 },
    title: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.sm },
    name: { fontFamily: fontFamilies.semiBold },
    setsRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.sm },
  });
