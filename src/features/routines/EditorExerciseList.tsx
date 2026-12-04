import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, type ReactElement, type RefObject } from 'react';
import { Pressable, StyleSheet, type FlatList } from 'react-native';
import type { SwipeableMethods } from 'react-native-gesture-handler/ReanimatedSwipeable';
import ReorderableList, { type ReorderableListReorderEvent } from 'react-native-reorderable-list';

import type { RoutineExerciseDraft } from '@/domain/routines/types';
import { useColors, useThemedStyles } from '@/theme/ThemeProvider';
import { radius, spacing, type ColorPalette } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Icon } from '@/ui/Icon';

import { ExerciseRow } from './ExerciseRow';

type Props = {
  /** Optional header above the exercises (the variation bar and name when variations are on). */
  header?: ReactElement;
  /** The list, so the screen can scroll it back to the top. */
  listRef: RefObject<FlatList<RoutineExerciseDraft> | null>;
  exercises: RoutineExerciseDraft[];
  onOpen: (index: number) => void;
  onMove: (from: number, to: number) => void;
  /** Takes the exercise at this position out of the variation. */
  onRemove: (index: number) => void;
  onAdd: () => void;
};

/**
 * The exercises of the selected variation, which can be dragged into another order. The list is
 * also the scroller of the whole form: the fields are its header and "Adicionar exercício" its
 * footer, because a list may not sit inside a scroll view that scrolls the same way. A row swiped
 * open closes on the touches the list can tell apart (scrolling, another row, "Adicionar exercício",
 * the start of a drag, leaving the screen); the library closes it on a swipe back or a tap on it.
 */
export function EditorExerciseList({
  header,
  listRef,
  exercises,
  onOpen,
  onMove,
  onRemove,
  onAdd,
}: Props) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  // The row swiped open, if any: only one is open at a time.
  const openRow = useRef<SwipeableMethods | null>(null);
  const closeOpenRow = () => openRow.current?.close();
  // Leaving the screen (a row opens its planned sets) or the list going away leaves no row open.
  useFocusEffect(
    useCallback(
      () => () => {
        openRow.current?.close();
      },
      [],
    ),
  );
  return (
    <ReorderableList
      showsVerticalScrollIndicator={false}
      ref={listRef}
      testID="exercise-list"
      style={styles.list}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
      data={exercises}
      keyExtractor={(exercise) => exercise.exerciseId}
      onScrollBeginDrag={closeOpenRow}
      onReorder={({ from, to }: ReorderableListReorderEvent) => onMove(from, to)}
      renderItem={({ item, index }) => (
        <ExerciseRow
          exercise={item}
          onPress={() => {
            closeOpenRow();
            onOpen(index);
          }}
          onDragStart={closeOpenRow}
          onRemove={() => onRemove(index)}
          onWillOpen={(row) => {
            if (openRow.current !== null && openRow.current !== row) openRow.current.close();
            openRow.current = row;
          }}
          onClosed={(row) => {
            if (openRow.current === row) openRow.current = null;
          }}
        />
      )}
      ListHeaderComponent={header}
      ListFooterComponent={
        <Pressable
          accessibilityRole="button"
          onPress={() => {
            closeOpenRow();
            onAdd();
          }}
          style={({ pressed }) => [styles.add, pressed && styles.pressed]}
        >
          <Icon name="plus" size={17} color={colors.accent} />
          <AppText variant="label" color={colors.accent}>
            Adicionar exercício
          </AppText>
        </Pressable>
      }
    />
  );
}

const createStyles = (colors: ColorPalette) =>
  StyleSheet.create({
    list: { flex: 1 },
    content: { paddingBottom: spacing.xl },
    add: {
      minHeight: 46,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      marginTop: 10,
      borderWidth: 1,
      borderStyle: 'dashed',
      borderColor: colors.accent,
      borderRadius: radius.md,
      backgroundColor: colors.surface0,
    },
    pressed: { opacity: 0.8 },
  });
