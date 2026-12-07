import { Pressable, StyleSheet, View } from 'react-native';

import type { ExerciseListItem } from '@/db/repositories/exercises';
import { formatDayMonth, parseIsoDate } from '@/domain/dates';
import { useColors, useThemedStyles } from '@/theme/ThemeProvider';
import { radius, spacing, type ColorPalette } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Icon } from '@/ui/Icon';
import { Tag } from '@/ui/Tag';

import { HighlightedName } from './HighlightedName';

type Props = { item: ExerciseListItem; query: string; onPress: () => void };

/**
 * One exercise of the list (mockup 93 Option 1): tactile surface1 card without chevron,
 * group tag on the right, and calendar icon beside the last-done date when present.
 */
export function ExerciseRow({ item, query, onPress }: Props) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  return (
    <Pressable
      testID={`exercise-row-${item.id}`}
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
    >
      <View style={styles.top}>
        <View style={styles.name}>
          <HighlightedName name={item.name} query={query} />
        </View>
        <Tag label={item.group.name} />
      </View>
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
    top: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: spacing.sm,
    },
    name: { flex: 1 },
    meta: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  });
