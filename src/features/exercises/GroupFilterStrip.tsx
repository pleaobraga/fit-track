import type { MuscleGroup } from '@/db/repositories/muscleGroups';
import { ChipStrip } from '@/ui/ChipStrip';

type Props = {
  groups: MuscleGroup[];
  /** The chosen group, or `null` for "Todos". */
  selectedId: string | null;
  onSelect: (id: string | null) => void;
};

/** The key of "Todos", which stands for `null`; a group's key is its id, a UUID. */
const ALL_KEY = 'all';

/** The horizontal row of muscle group chips, "Todos" first. */
export function GroupFilterStrip({ groups, selectedId, onSelect }: Props) {
  const choices = [
    { key: ALL_KEY, label: 'Todos' },
    ...groups.map((group) => ({ key: group.id, label: group.name })),
  ];
  return (
    <ChipStrip
      testID="group-filter"
      choices={choices}
      value={selectedId ?? ALL_KEY}
      onChange={(key) => onSelect(key === ALL_KEY ? null : key)}
    />
  );
}
