import { StyleSheet, View } from 'react-native';

import { Tag } from '@/ui/Tag';

type Props = { groups: string[] };

/**
 * The muscle groups of a routine, as tags that wrap onto more lines when needed. The same tag as
 * the rest of the app (mockup 188, option 1).
 */
export function RoutineGroups({ groups }: Props) {
  return (
    <View style={styles.row}>
      {groups.map((group) => (
        <Tag key={group} label={group} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 10 },
});
