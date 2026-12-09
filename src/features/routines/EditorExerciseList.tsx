import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, type ReactElement, type RefObject } from 'react';
import { Pressable, StyleSheet, View, type FlatList } from 'react-native';
import type { SwipeableMethods } from 'react-native-gesture-handler/ReanimatedSwipeable';
import ReorderableList, { type ReorderableListReorderEvent } from 'react-native-reorderable-list';

import type { RoutineExerciseDraft } from '@/domain/routines/types';
import {
  DraggableGroupFrame,
  listRowsOf,
  rowMove,
  useGroupSheets,
  type ExerciseListRow,
  type GroupActions,
} from '@/features/groups/groupRows';
import { useColors, useThemedStyles } from '@/theme/ThemeProvider';
import { radius, spacing, type ColorPalette } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Icon } from '@/ui/Icon';

import { ExerciseRow } from './ExerciseRow';

export type { ExerciseListRow, GroupActions };

type Props = {
  /** Optional header above the exercises (the variation bar and name when variations are on). */
  header?: ReactElement;
  /** The label above the exercises: "EXERCÍCIOS DA VARIAÇÃO A1", or "EXERCÍCIOS" with no variations. */
  title: string;
  /** The list, so the screen can scroll it back to the top. */
  listRef: RefObject<FlatList<ExerciseListRow> | null>;
  exercises: RoutineExerciseDraft[];
  onOpen: (index: number) => void;
  onMove: (from: number, to: number) => void;
  /** Takes the exercise at this position out of the variation. */
  onRemove: (index: number) => void;
  onAdd: () => void;
  groups: GroupActions;
};

/**
 * The exercises of the selected variation, which can be dragged into another order. The list is
 * also the scroller of the tab: the variation bar and the label with its "+ Adicionar" shortcut
 * are its header, because a list may not sit inside a scroll view that scrolls the same way.
 * "Adicionar exercício" stays fixed below the list, always in view (mockup 152 · Option 2). A row
 * swiped open closes on the touches the list can tell apart (scrolling, another row, either add
 * button, the start of a drag, leaving the screen); the library closes it on a swipe back or a
 * tap on it.
 */
export function EditorExerciseList({
  header,
  title,
  listRef,
  exercises,
  onOpen,
  onMove,
  onRemove,
  onAdd,
  groups,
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
  const add = () => {
    closeOpenRow();
    onAdd();
  };
  const rows = listRowsOf(exercises, (exercise) => exercise.exerciseId);
  const sheets = useGroupSheets(exercises, (exercise) => exercise.exerciseName, groups);
  const moveRow = (from: number, to: number) => {
    const move = rowMove(rows, from, to);
    if (move === null) return;
    if ('group' in move) groups.moveGroup(move.group, move.toIndex);
    else onMove(move.from, move.to);
  };
  const renderExercise = (item: RoutineExerciseDraft, index: number, inner: boolean) => (
    <ExerciseRow
      key={item.exerciseId}
      exercise={item}
      inner={inner}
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
  );
  return (
    <>
      <ReorderableList
        showsVerticalScrollIndicator={false}
        ref={listRef}
        testID="exercise-list"
        style={styles.list}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        data={rows}
        keyExtractor={(row) => row.id}
        onScrollBeginDrag={closeOpenRow}
        onReorder={({ from, to }: ReorderableListReorderEvent) => moveRow(from, to)}
        renderItem={({ item: row }) =>
          row.key === null ? (
            renderExercise(exercises[row.start]!, row.start, false)
          ) : (
            <DraggableGroupFrame
              kind={exercises[row.start]?.group?.kind ?? 'bi_set'}
              count={row.count}
              onPress={() => {
                closeOpenRow();
                sheets.openGroup(row.key!);
              }}
              onDragStart={closeOpenRow}
            >
              {exercises
                .slice(row.start, row.start + row.count)
                .map((item, offset) => renderExercise(item, row.start + offset, true))}
            </DraggableGroupFrame>
          )
        }
        ListHeaderComponent={
          <>
            {header}
            <View style={styles.listHead}>
              <AppText variant="label" color={colors.textMuted} style={styles.listLabel}>
                {title}
              </AppText>
              {sheets.canJoin ? (
                <Pressable
                  accessibilityRole="button"
                  onPress={() => {
                    closeOpenRow();
                    sheets.openJoin();
                  }}
                  style={({ pressed }) => [styles.listAdd, pressed && styles.listAddPressed]}
                >
                  <Icon name="link" size={15} color={colors.accent} />
                  <AppText variant="label" color={colors.accent}>
                    Juntar
                  </AppText>
                </Pressable>
              ) : null}
              <Pressable
                accessibilityRole="button"
                onPress={add}
                style={({ pressed }) => [styles.listAdd, pressed && styles.listAddPressed]}
              >
                <Icon name="plus" size={15} color={colors.accent} testID="list-add-plus" />
                <AppText variant="label" color={colors.accent}>
                  Adicionar
                </AppText>
              </Pressable>
            </View>
          </>
        }
      />
      {sheets.sheets}
      <View testID="exercise-add-footer" style={styles.footer}>
        <Pressable
          accessibilityRole="button"
          onPress={add}
          style={({ pressed }) => [styles.add, pressed && styles.pressed]}
        >
          <Icon name="plus" size={17} color={colors.accent} />
          <AppText variant="label" color={colors.accent}>
            Adicionar exercício
          </AppText>
        </Pressable>
      </View>
    </>
  );
}

const createStyles = (colors: ColorPalette) =>
  StyleSheet.create({
    list: { flex: 1 },
    content: { paddingBottom: spacing.md },
    listHead: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingLeft: spacing.xs,
    },
    listLabel: { flexShrink: 1, fontSize: 12, lineHeight: 17, letterSpacing: 0.6 },
    // 48 dp to touch, drawn as a text link at the right of the label.
    listAdd: {
      minHeight: 48,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      paddingHorizontal: spacing.xs,
      borderRadius: radius.md,
    },
    listAddPressed: { backgroundColor: colors.surface1 },
    // Edge to edge, so the hairline crosses the whole screen like a pinned foot.
    footer: {
      marginHorizontal: -spacing.xl,
      marginBottom: -spacing.sm,
      paddingHorizontal: spacing.xl,
      paddingTop: spacing.md,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: colors.line1,
    },
    add: {
      minHeight: 48,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      borderWidth: 1,
      borderStyle: 'dashed',
      borderColor: colors.accent,
      borderRadius: radius.md,
      backgroundColor: colors.surface0,
    },
    pressed: { opacity: 0.8 },
  });
