import { Pressable, StyleSheet, View } from 'react-native';

import type { ExerciseListItem } from '@/db/repositories/exercises';
import { formatDayMonth, parseIsoDate } from '@/domain/dates';
import { useColors, useThemedStyles } from '@/theme/ThemeProvider';
import { spacing, type ColorPalette } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';
import { Icon } from '@/ui/Icon';
import { Tag } from '@/ui/Tag';

import { HighlightedName } from './HighlightedName';

type Props = { item: ExerciseListItem; query: string; onPress: () => void };

/**
 * One exercise of the list: its name (with the search matches marked), group tag, the day it was
 * last done (nothing when it never was) and a chevron.
 */
export function ExerciseRow({ item, query, onPress }: Props) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  return (
    <Pressable
      testID={`exercise-row-${item.id}`}
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
      <View style={styles.text}>
        <View style={styles.title}>
          <HighlightedName name={item.name} query={query} />
          <Tag label={item.group.name} />
        </View>
        {item.lastDoneOn ? (
          <AppText variant="caption" color={colors.textMuted}>
            {`última vez em ${formatDayMonth(parseIsoDate(item.lastDoneOn).getTime())}`}
          </AppText>
        ) : null}
      </View>
      <Icon name="chevron-right" size={17} color={colors.textMuted} />
    </Pressable>
  );
}

const createStyles = (colors: ColorPalette) =>
  StyleSheet.create({
    row: {
      minHeight: 56,
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
      paddingVertical: 10,
      borderBottomWidth: 1,
      borderBottomColor: colors.line1,
    },
    pressed: { backgroundColor: colors.surface0 },
    text: { flex: 1, gap: 4 },
    title: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.sm },
  });
