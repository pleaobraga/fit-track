import { ScrollView, StyleSheet } from 'react-native';

import type { MuscleGroup } from '@/db/repositories/muscleGroups';
import { spacing } from '@/theme/tokens';
import { Chip } from '@/ui/Chip';

type Props = {
  groups: MuscleGroup[];
  /** The chosen group, or `null` for "Todos". */
  selectedId: string | null;
  onSelect: (id: string | null) => void;
};

/** The horizontal row of muscle group chips, "Todos" first. */
export function GroupFilterStrip({ groups, selectedId, onSelect }: Props) {
  return (
    <ScrollView
      testID="group-filter"
      horizontal
      showsHorizontalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      style={styles.strip}
      contentContainerStyle={styles.content}
    >
      <Chip label="Todos" selected={selectedId === null} onPress={() => onSelect(null)} />
      {groups.map((group) => (
        <Chip
          key={group.id}
          label={group.name}
          selected={selectedId === group.id}
          onPress={() => onSelect(group.id)}
        />
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  // A horizontal ScrollView may shrink by default, which cut the chips; keep its content height.
  strip: {
    flexGrow: 0,
    flexShrink: 0,
    marginHorizontal: -spacing.xl,
    marginVertical: spacing.sm,
  },
  content: { gap: 6, paddingHorizontal: spacing.xl },
});
