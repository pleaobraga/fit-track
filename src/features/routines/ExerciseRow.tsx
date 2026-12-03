import { useRef, useState } from 'react';
import { Pressable, StyleSheet, View, type AccessibilityActionEvent } from 'react-native';
import ReanimatedSwipeable, {
  type SwipeableMethods,
} from 'react-native-gesture-handler/ReanimatedSwipeable';
import { useReorderableDrag } from 'react-native-reorderable-list';

import { describeSets } from '@/domain/routines/validate';
import type { RoutineExerciseDraft } from '@/domain/routines/types';
import { useColors, useThemedStyles } from '@/theme/ThemeProvider';
import { fontFamilies, spacing, type ColorPalette } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Icon } from '@/ui/Icon';
import { Tag } from '@/ui/Tag';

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
      <View testID={`exercise-row-${exercise.exerciseId}`} style={styles.row}>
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
              <AppText variant="caption" color={colors.textMuted}>
                {sets}
              </AppText>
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
      minHeight: 56,
      flexDirection: 'row',
      alignItems: 'center',
      borderBottomWidth: 1,
      borderBottomColor: colors.line1,
      backgroundColor: colors.background,
    },
    removeArea: {
      width: REMOVE_AREA_WIDTH,
      alignItems: 'center',
      justifyContent: 'center',
      gap: 3,
      backgroundColor: colors.dangerStrong,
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
