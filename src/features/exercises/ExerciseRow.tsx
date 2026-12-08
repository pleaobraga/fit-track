import { Pressable, StyleSheet, View } from 'react-native';

import type { ExerciseListItem } from '@/db/repositories/exercises';
import { formatDayMonth, parseIsoDate } from '@/domain/dates';
import { useColors, useThemedStyles } from '@/theme/ThemeProvider';
import { radius, spacing, type ColorPalette } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { useCutFullText } from '@/ui/fullText/useCutFullText';
import { Icon } from '@/ui/Icon';
import { NameWithTag } from '@/ui/NameWithTag';

import { HighlightedName } from './HighlightedName';

type Props = { item: ExerciseListItem; query: string; onPress: () => void };

/**
 * One exercise of the list (mockup 93 Option 1): tactile surface1 card without chevron,
 * group tag on the right, and calendar icon beside the last-done date when present.
 */
export function ExerciseRow({ item, query, onPress }: Props) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  // Held, a cut name is shown whole (mockup 223).
  const whole = useCutFullText({ kind: 'exercise', name: item.name, group: item.group.name });
  return (
    <Pressable
      testID={`exercise-row-${item.id}`}
      accessibilityRole="button"
      onPress={onPress}
      onLongPress={whole.open}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
    >
      <NameWithTag
        testID={`exercise-title-${item.id}`}
        tag={item.group.name}
        onCutChange={whole.onCutChange}
        renderName={(slot) => <HighlightedName name={item.name} query={query} {...slot} />}
      />
      {item.lastDoneOn ? (
        <View style={styles.meta}>
          <Icon name="calendar" size={13} color={colors.textMuted} />
          <AppText variant="caption" color={colors.textMuted}>
            {`última vez em ${formatDayMonth(parseIsoDate(item.lastDoneOn).getTime())}`}
          </AppText>
        </View>
      ) : null}
    </Pressable>
  );
}

const createStyles = (colors: ColorPalette) =>
  StyleSheet.create({
    card: {
      minHeight: 56,
      marginBottom: spacing.sm,
      paddingHorizontal: spacing.md,
      paddingVertical: 11,
      borderRadius: radius.lg,
      borderWidth: 1,
      borderColor: colors.line1,
      backgroundColor: colors.surface1,
      justifyContent: 'center',
      gap: 6,
    },
    pressed: { backgroundColor: colors.surface2 },
    meta: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  });
