import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { notDoneReasonText, notDoneTitle, type NotDoneExercise } from '@/domain/workouts/doneOnly';
import { useColors, useThemedStyles } from '@/theme/ThemeProvider';
import { fontFamilies, radius, spacing, type ColorPalette } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Icon } from '@/ui/Icon';
import { Tag } from '@/ui/Tag';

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
            <Pressable
              key={item.position}
              testID={`not-done-${item.exercise.exerciseName}`}
              accessibilityRole="button"
              onPress={() => onOpen(item.position)}
              style={[styles.row, index < items.length - 1 && styles.line]}
            >
              <AppText variant="body" color={colors.textMuted} style={styles.name}>
                {item.exercise.exerciseName}
              </AppText>
              <Tag label={item.exercise.groupName} raised />
              <AppText variant="caption" color={colors.textMuted} style={styles.reason}>
                {notDoneReasonText(item.reason)}
              </AppText>
            </Pressable>
          ))
        : null}
    </View>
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
    row: {
      minHeight: 48,
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      paddingVertical: 11,
    },
    line: { borderBottomWidth: 1, borderBottomColor: colors.line1 },
    name: { fontFamily: fontFamilies.semiBold, flexShrink: 1 },
    reason: { marginLeft: 'auto' },
  });
