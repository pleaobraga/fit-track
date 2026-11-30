import { StyleSheet, View } from 'react-native';

import { colors, spacing } from '@/theme/tokens';
import { AppText } from '@/ui/AppText';

type Props = { groups: string[] };

/** The muscle groups of a routine, as small tags that wrap onto more lines when needed. */
export function RoutineGroups({ groups }: Props) {
  return (
    <View style={styles.row}>
      {groups.map((group) => (
        <View key={group} style={styles.tag}>
          <AppText variant="caption" style={styles.text}>
            {group}
          </AppText>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 10 },
  // Mockup: 4 / 9 padding, 9 radius, 12 pt text in the main text colour (no token for 9).
  tag: {
    paddingHorizontal: 9,
    paddingVertical: spacing.xs,
    borderRadius: 9,
    backgroundColor: colors.surface2,
  },
  text: { color: colors.text },
});
