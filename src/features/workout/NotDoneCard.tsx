import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { notDoneReasonText, notDoneTitle, type NotDoneExercise } from '@/domain/workouts/doneOnly';
import { isDone } from '@/domain/workouts/progress';
import { useColors, useThemedStyles } from '@/theme/ThemeProvider';
import { fontFamilies, radius, spacing, type ColorPalette } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { useCutFullText } from '@/ui/fullText/useCutFullText';
import { Icon } from '@/ui/Icon';
import { NameWithTag } from '@/ui/NameWithTag';

import { MiniPlates } from './MiniPlates';
import { techniqueMarks } from './SetsLine';

type Props = {
  items: NotDoneExercise[];
  /** Receives the position of the exercise in the whole workout. */
  onOpen: (position: number) => void;
};

/**
 * The exercises of a workout that were not done, folded under one line that opens in place. Each
 * row opens its exercise, whatever the reason it was not done.
 */
export function NotDoneCard({ items, onOpen }: Props) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  const [expanded, setExpanded] = useState(false);
  if (items.length === 0) return null;
  return (
    <View testID="not-done-card" style={[styles.box, expanded && styles.boxOpen]}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded }}
        onPress={() => setExpanded((open) => !open)}
        style={[styles.top, expanded && styles.line]}
      >
        <AppText variant="label" color={colors.textSecondary}>
          {notDoneTitle(items.length)}
        </AppText>
        <Icon name={expanded ? 'chevron-up' : 'chevron-down'} size={16} color={colors.textMuted} />
      </Pressable>
      {expanded
        ? items.map((item, index) => (
            <NotDoneRow
              key={item.position}
              item={item}
              last={index === items.length - 1}
              onOpen={onOpen}
            />
          ))
        : null}
    </View>
  );
}

/** One exercise not done; held, a cut name is shown whole (mockup 223). */
function NotDoneRow({
  item,
  last,
  onOpen,
}: {
  item: NotDoneExercise;
  last: boolean;
  onOpen: (position: number) => void;
}) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  const whole = useCutFullText({
    kind: 'exercise',
    name: item.exercise.exerciseName,
    group: item.exercise.groupName,
  });
  return (
    <Pressable
      key={item.position}
      testID={`not-done-${item.exercise.exerciseName}`}
      accessibilityRole="button"
      onPress={() => onOpen(item.position)}
      onLongPress={whole.open}
      style={[styles.row, !last && styles.line]}
    >
      {/* The card of a done exercise, muted (mockup 193, option 1): the name with the tag on
          its right, then a dumbbell per planned set and the reason. */}
      <NameWithTag
        testID={`not-done-title-${item.exercise.exerciseName}`}
        tag={item.exercise.groupName}
        onCutChange={whole.onCutChange}
        renderName={(slot) => (
          <AppText variant="body" color={colors.textMuted} style={styles.name} {...slot}>
            {item.exercise.exerciseName}
          </AppText>
        )}
      />
      <View testID={`not-done-sets-${item.exercise.exerciseName}`} style={styles.sets}>
        <MiniPlates
          kinds={item.exercise.sets.map((set) => set.kind)}
          marked={techniqueMarks(item.exercise.sets)}
          done={item.exercise.sets.map(isDone)}
        />
        <AppText variant="caption" color={colors.textMuted}>
          {notDoneReasonText(item.reason)}
        </AppText>
      </View>
    </Pressable>
  );
}

const createStyles = (colors: ColorPalette) =>
  StyleSheet.create({
    box: {
      marginTop: spacing.md,
      paddingHorizontal: spacing.md,
      borderWidth: 1,
      borderColor: colors.line1,
      borderRadius: radius.lg,
      // Recessed, open or closed, under the raised cards of the done exercises (mockup 146, D7).
      backgroundColor: colors.surface0,
    },
    boxOpen: { backgroundColor: colors.surface0 },
    top: {
      // 48 dp, the smallest touch (validation point F: 44 dp strips grow 4 dp).
      minHeight: 48,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    row: { minHeight: 48, justifyContent: 'center', paddingTop: 10, paddingBottom: 11 },
    // The tag's 23 dp centred on the 21 dp first line of the name.
    line: { borderBottomWidth: 1, borderBottomColor: colors.line1 },
    name: { fontFamily: fontFamilies.semiBold },
    sets: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      alignItems: 'center',
      columnGap: spacing.sm,
      rowGap: spacing.xs,
      marginTop: 6,
    },
  });
