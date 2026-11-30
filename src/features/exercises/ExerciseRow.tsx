import { Pressable, StyleSheet, View } from 'react-native';

import type { ExerciseListItem } from '@/db/repositories/exercises';
import { colors, spacing } from '@/theme/tokens';
import { Icon } from '@/ui/Icon';
import { Tag } from '@/ui/Tag';

import { HighlightedName } from './HighlightedName';

type Props = { item: ExerciseListItem; query: string; onPress: () => void };

/** One exercise of the list: its name (with the search matches marked), group tag and a chevron. */
export function ExerciseRow({ item, query, onPress }: Props) {
  return (
    <Pressable
      testID={`exercise-row-${item.id}`}
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
      <View style={styles.text}>
        <HighlightedName name={item.name} query={query} />
        <Tag label={item.group.name} />
      </View>
      <Icon name="chevron-right" size={17} color={colors.textMuted} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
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
  text: { flex: 1, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.sm },
});
